# API 文件（API Documentation）

## 外部 HTTP 介面（頁面與路由）

服務只監聽 `http://127.0.0.1:3000`（主機與埠寫死於 `src/server.ts:21-22`）。沒有登入或權限；所有回應都是伺服器端渲染的 HTML 或靜態檔，沒有 JSON API。

| 方法與路徑 | 用途 | 回應 | 位置 |
|---|---|---|---|
| `GET /` | 漏洞列表頁 | 200 HTML | `src/web/routes/list.tsx:78` |
| `POST /sync` | 同步 GitHub | 303 重導回 `/?notice=...` | `src/web/routes/sync.ts:32` |
| `GET /style.css` | 樣式表 | 200 CSS（`serveStatic`，根目錄 `public/`） | `src/app.ts:52` |
| 其他路徑 | — | Hono 預設 404（純文字，英文）；`GET /sync` 亦為 404 | — |

`GET /trends`（Issue #19）尚未存在；新增路由的位置與順序見 `architecture.md`「擴充點」。

### GET / 查詢參數

以 zod 逐欄驗證，單一欄位不合法只忽略該欄位，不回錯誤（`src/web/listQuery.ts`）。

| 參數 | 允許值 | 意義 |
|---|---|---|
| `notice` | `sync`、`no_token`、`sync_error` | 訊息代碼 |
| `added`、`fixed` | 非負整數 | 同步新增筆數、自動改成已修復筆數 |
| `reason` | `401`、`403`、`404`、`timeout`、`other` | 同步失敗原因 |
| `sa_unset` | `1` | AWS Security Agent 帳號名稱尚未設定 |

頁面內容：頁首「VulnTrack」、導覽「漏洞列表」、標題「漏洞列表」與「同步 GitHub」按鈕、訊息區、漏洞表格（欄位：優先級、標題、受影響系統、嚴重度、狀態、修補期限、來源、處理人）或空狀態「目前沒有漏洞」。標題超過 80 字截斷加「…」，並連到 `vulns/<id>`（該路由尚未實作）。

### POST /sync 結果

| 情況 | 重導網址 | 畫面訊息（訊息區種類） |
|---|---|---|
| 成功 | `/?notice=sync&added=N&fixed=0[&sa_unset=1]` | 「同步完成：本次新增 N 筆、自動改成已修復 0 筆」（成功）；帳號未設定時多一行「尚未設定 AWS Security Agent 帳號名稱，這次沒有匯入 AWS Security Agent 的審查意見」 |
| 未設定 token 或 repo | `/?notice=no_token` | 「尚未設定 GitHub token 或 repo」（需要注意） |
| GitHub 錯誤 | `/?notice=sync_error&reason=…` | 「GitHub 同步失敗：請確認 token」（錯誤，`role="alert"`） |

訊息文字定義於 `src/contracts/notices.ts:66-73`，種類對照於 `src/web/routes/list.tsx:31-41`。

### 全域行為

- 安全標頭（每個回應，含重導與錯誤頁）：CSP `default-src 'self'; script-src 'none'; style-src 'self'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'`，`X-Frame-Options: DENY`，`X-Content-Type-Options: nosniff`，`Referrer-Policy: no-referrer`，不送 HSTS（`src/app.ts:22-40`）。
- 程式錯誤：500，繁中錯誤頁「發生錯誤，請稍後再試」與「回到漏洞列表」連結（`src/app.ts:43-47`、`src/web/layout.tsx:102-111`）。

## 內部介面（`src/contracts/`）

| 介面 | 方法 | 說明 |
|---|---|---|
| `GitHubClient`（`github.ts`） | `listOpenDependabotAlerts`、`listPullRequestReviewComments`、`getIssueClosure`、`createIssue` | 全部回 `Result<…, GitHubErrorKind>`；錯誤種類 `unauthorized`／`forbidden`／`repo_not_found`／`timeout`／`other` |
| `VulnRegistry`（`registry.ts`） | `create`、`list`、`isEmpty`、`existsBySourceKey` | 漏洞資料表唯一讀寫入口；`list(filters, page, today)` 目前忽略三個參數，回傳全部 `Vulnerability` 與 `total`，依優先級（待分級最後）、期限、id 排序（`src/registry/vulnRegistry.ts:109-122`） |
| `GitHubSync`（`sync.ts`） | `run(today)` | 回 `SyncSummary { added, fixed, securityAgentAccountUnset }` |
| `TriageRules`（`triage.ts`） | `computePriority`、`computeDueDate` | 純函式 |
| `SourceCatalog`（`sources.ts`） | `listSources`、`getSource`、`listManualSources`、`missingTriageFields` | 來源名稱唯一來源 |
| `AppSettings`／`Clock`（`settings.ts`） | `github()`、`securityAgentAccount()`、`securityAgentReview()`／`today()` | `github()` 只回 repo，不回 token |
| `Logger`（`logger.ts`） | `info`、`error` | 事件型別 `started`、`seeded`、`synced`、`sync_failed`、`app_error` |
| `Result`（`result.ts`） | `ok`、`fail` | 預期失敗的回傳形狀與各元件原因代碼 |

## 資料模型

單一資料表 `vulnerabilities`（`src/db/schema/vulnerabilities.ts`）：`id`、`title`、`affected_system`、`severity`（critical／high／medium／low，可空）、`exposure`、`exploit_available`（unknown／yes／no）、`discovered_on`、`assignee`、`source`（manual／dependabot／aws_security_agent）、`source_url`、`source_key`、`status`（new／in_progress／fixed／closed／risk_accepted）、`priority`（P1～P4，可空＝待分級）、`due_date`、`issue_number`、`issue_url`、`created_at`。`(source, source_key)` 唯一索引用於去重；另有 priority、due_date、status、source 索引。`StatusChange` 型別已宣告，資料表尚未建立。

### 統計用欄位（2026-12-17 focused scan）

`Vulnerability`（`src/contracts/domain.ts:52-76`）中可供統計的欄位與顯示對照：

| 欄位 | 型別 | 顯示對照 |
|---|---|---|
| `discoveredOn` | `IsoDate`（`YYYY-MM-DD`，新增時保證合法且不晚於今天，`vulnRegistry.ts:59-64`） | 原樣 |
| `severity` | `critical｜high｜medium｜low｜null` | `severityLabels`（Critical／High／Medium／Low）；列表頁把 null 顯示為「—」 |
| `source` | `manual｜dependabot｜aws_security_agent` | `SourceCatalog.getSource(code).label`（手動／Dependabot／AWS Security Agent） |
| `status` | `new｜in_progress｜fixed｜closed｜risk_accepted` | `vulnStatusLabels`（新發現／處理中／已修復／已關閉／接受風險） |
| `createdAt` | ISO 8601 時間 | 寫入時間，不是發現日 |

沒有關閉日或狀態變更歷史，任何「某時點是否仍未關閉」只能以目前 `status` 推算。日期運算可用 `src/dates.ts` 的 `isIsoDate`、`addDays`、`compareDates`（UTC 日曆日），沒有取星期幾或週起始日的函式。
