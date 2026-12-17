# API 文件（API Documentation）

## 外部 HTTP 介面（頁面與路由）

服務只監聽 `http://127.0.0.1:3000`（主機與埠寫死於 `src/server.ts:21-22`）。沒有登入或權限；所有回應都是伺服器端渲染的 HTML 或靜態檔，沒有 JSON API。

| 方法與路徑 | 用途 | 回應 | 位置 |
|---|---|---|---|
| `GET /` | 漏洞列表頁 | 200 HTML | `src/web/routes/list.tsx:78` |
| `POST /sync` | 同步 GitHub | 303 重導回 `/?notice=...` | `src/web/routes/sync.ts:32` |
| `GET /style.css` | 樣式表 | 200 CSS（`serveStatic`，根目錄 `public/`） | `src/app.ts:52` |
| 其他路徑 | — | Hono 預設 404（純文字，英文）；`GET /sync`、`GET /systems`（尚未實作，Issue #15）、`GET /vulns/<id>` 皆為 404 | — |

`serveStatic` 以 `app.get("*")` 排在所有路由之後（`src/app.ts:52`），新路由必須在它之前註冊。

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
| `VulnRegistry`（`registry.ts`） | `create`、`list`、`isEmpty`、`existsBySourceKey` | 漏洞資料表唯一讀寫入口；`list(filters, page, today)` 目前忽略三個參數、回全部列（`src/registry/vulnRegistry.ts:109-122`）；沒有任何彙總方法。介面新增方法時，實作 `createVulnRegistry` 與測試的 `wrapRegistry`（以 `...registry` 展開）需同步 |
| `GitHubSync`（`sync.ts`） | `run(today)` | 回 `SyncSummary { added, fixed, securityAgentAccountUnset }` |
| `TriageRules`（`triage.ts`） | `computePriority`、`computeDueDate` | 純函式 |
| `SourceCatalog`（`sources.ts`） | `listSources`、`getSource`、`listManualSources`、`missingTriageFields` | 來源名稱唯一來源 |
| `AppSettings`／`Clock`（`settings.ts`） | `github()`、`securityAgentAccount()`、`securityAgentReview()`／`today()` | `github()` 只回 repo，不回 token |
| `Logger`（`logger.ts`） | `info`、`error` | 事件型別 `started`、`seeded`、`synced`、`sync_failed`、`app_error` |
| `Result`（`result.ts`） | `ok`、`fail` | 預期失敗的回傳形狀與各元件原因代碼 |

## 資料模型

單一資料表 `vulnerabilities`（`src/db/schema/vulnerabilities.ts`）：`id`、`title`、`affected_system`、`severity`（critical／high／medium／low，可空）、`exposure`、`exploit_available`（unknown／yes／no）、`discovered_on`、`assignee`、`source`（manual／dependabot／aws_security_agent）、`source_url`、`source_key`、`status`（new／in_progress／fixed／closed／risk_accepted）、`priority`（P1～P4，可空＝待分級）、`due_date`、`issue_number`、`issue_url`、`created_at`。`(source, source_key)` 唯一索引用於去重；另有 priority、due_date、status、source 索引，`affected_system` 沒有索引（`src/db/schema/vulnerabilities.ts:35-42`）。`affected_system` 為 `trim()` 後的自由文字，不做正規化；`create` 時狀態只能是 `new`（種子可為 `in_progress`，`src/registry/vulnRegistry.ts:30-37`）。`StatusChange` 型別已宣告，資料表尚未建立。
