# API Documentation — VulnTrack

所有 HTTP 端點都是伺服器端渲染的 HTML（沒有 JSON API）。沒有驗證或授權：服務只監聽 `127.0.0.1:3000`。所有回應套用 `app.ts` 的安全標頭（CSP、`X-Frame-Options: DENY`、`X-Content-Type-Options: nosniff`、`Referrer-Policy: no-referrer`）。沒有 CSRF 防護（已接受的風險）。

## HTTP 端點（註冊順序即比對順序）

| # | 方法與路徑 | 檔案 | 請求 | 回應 |
|---|---|---|---|---|
| 1 | `GET /` | `src/web/routes/list.tsx` | 查詢：`notice`（`sync`／`no_token`／`sync_error`）、`added`、`fixed`（非負整數）、`reason`（`401`／`403`／`404`／`timeout`／`other`）、`sa_unset=1`；不合法者忽略 | 200 列表頁 |
| 2 | `POST /sync` | `src/web/routes/sync.ts` | 無欄位 | 303 → `/?notice=sync&added=&fixed=[&sa_unset=1]`、`/?notice=no_token`、`/?notice=sync_error&reason=…`；`sync_busy` → `/` |
| 3 | `GET /scans` | `src/securityAgent/web/routes.tsx` | — | 200 上傳表單與掃描紀錄列表 |
| 4 | `POST /scans/upload` | 同上 | multipart：`system`（必須是現有受影響系統之一）、`report`（檔案，≤ 1 MB；body 上限 1 MB + 64 KB） | 303 → `./<scanId>?notice=upload_done&added=n`；表單錯誤 400 重畫；寫入失敗 500 重畫 |
| 5 | `GET /scans/:id` | 同上 | `:id` 須符合 `^[A-Za-z0-9-]{1,64}$` | 200 單次紀錄與建立的漏洞；找不到 404 |
| 6 | `GET /vulns/:id` | `src/web/routes/detail.tsx` | `:id` 經 `parseVulnId` | 200 詳細頁；不合法或不存在 404「找不到這筆漏洞」 |
| 7 | `ALL /vulns/:id/*` | `src/web/routes/vulnNotFound.tsx` | 任何方法、任何子路徑（也比對 `/vulns/:id` 本身，例如 `POST /vulns/1`） | 404「找不到這筆漏洞」 |
| 8 | `GET *` | `serveStatic({ root: public/ })` | — | 靜態檔（`/style.css`） |
| — | 錯誤處理 | `app.onError` | 未預期例外 | 500「發生錯誤，請稍後再試」；log 只記 `errorName` 與路由樣式 |

### 本工作預定新增（尚不存在）

| 方法與路徑 | 必須註冊的位置 |
|---|---|
| `GET /vulns/new` | `registerDetail` 之前（否則被 `/vulns/:id` 接走並回 404） |
| `POST /vulns` | 無衝突；任何位置在 `serveStatic` 之前 |
| `GET /vulns/:id/edit` | `registerVulnNotFound` 之前 |
| `POST /vulns/:id` | `registerVulnNotFound` 之前 |

表單欄位對應 `NewVulnerabilityInput`：`title`、`affectedSystem`、`severity`（`critical`／`high`／`medium`／`low` 或空）、`exposure`、`exploitAvailable`（`unknown`／`yes`／`no`）、`discoveredOn`（YYYY-MM-DD，不可晚於今天）、`assignee`（可空）、`source`（新增時只能是 `listManualSources()`：`manual`、`aws_security_agent`）、`sourceUrl`（可空；顯示時只有 `http(s)://` 才成連結）。

## 內部介面（`src/contracts/`）

### VulnRegistry（C7）

| 方法 | 說明 |
|---|---|
| `create(input: NewVulnerabilityInput, today, origin = "user")` | 驗證：`title`／`affectedSystem` trim 後必填（`required`，`fields`）、`discoveredOn` 合法（`invalid_format`）且不晚於今天（`discovered_after_today`）、來源存在（`invalid_source`）、初始狀態只能 `new`（seed 可 `in_progress`）；重算 `priority`、`dueDate` 後 INSERT，回 `Result<Vulnerability, CreateVulnerabilityReason>` |
| `list(filters, page, today)` | 全部漏洞，P1→P4、待分級最後、期限、id；目前忽略 filters／page |
| `isEmpty()` | 是否沒有任何漏洞 |
| `existsBySourceKey(source, sourceKey)` | 去重 |
| `getById(id)` | `Result<{ vuln, changes: [] }, "not_found">` |

沒有 `update`、狀態變更或刪除方法。`VulnRegistryReason` 已預留 `source_not_editable`。

### TriageRules（C5）

`computePriority(PriorityInput)`、`missingTriageFields(PriorityInput)`、`computeDueDate({ discoveredOn, priority })` → `Result<IsoDate | null, "invalid_date">`、`isOverdue({ dueDate, status, today })`（不合法日期丟 `RangeError`）。另匯出 `dueDays`、`notOverdueStatuses`。

### StatusWorkflow（C6）

`checkTransition(TransitionInput)` → `Result<void, StatusWorkflowReason>`（`reasons` 收集全部違反、`fields` 標出欄位）；`listAllowedTargets({ current, priority })`。`checkEdit`（#9，代碼 `accepted_risk_edit_would_be_p1`、`cannot_revert_to_unknown`）尚未實作。

### 其他

| 介面 | 方法 |
|---|---|
| `SourceCatalog`（C8） | `listSources()`、`getSource(code)`、`listManualSources()`、`missingTriageFields(code)` |
| `GitHubClient`（C4） | `listOpenDependabotAlerts()`、`listPullRequestReviewComments()`、`getIssueClosure(n)`、`createIssue(input)`；錯誤種類 `unauthorized`／`forbidden`／`repo_not_found`／`timeout`／`other` |
| `GitHubSync`（C10） | `run(today)` → `Result<SyncSummary, SyncFailureReason>` |
| `AppSettings`（C14） | `github()`（只回 repo）、`securityAgentAccount()`、`securityAgentReview()`（一律停用） |
| `Clock` | `today()` |
| `Logger` | `info(event)`、`error(event)`；`LogEvent` 是固定欄位的 union，沒有自由文字 |
| `notices.ts` | `buildNoticeUrl(redirect, path = "/")`、`noticeMessages(query)`、`noticeTexts`；代碼只有 `sync`、`no_token`、`sync_error` |
| `AppDeps` | `db`、`clock`、`settings`、`githubClient`、`sync`、`registry`、`sources`、`logger`、`scans` |

### 掃描模組

| 介面 | 方法 |
|---|---|
| `ScanWebDeps` | `uploadForSystem(system, text)`、`systems()`、`queries`（`list()`、`get(id)`、`createdVulnerabilities(id)`） |
| `ScanService` | `start(url)`、`upload(url, text)`、`uploadForSystem(system, text)`、`recover()`、`isRunning()` |
| `ScanImportStore` | `createRunning`、`findExistingDedupKeys`、`finish`、`markInterrupted`、`list` |
| Ports | `RepoCloner.clone`、`ScanRunner.run`、`ScanWorkspace.create／remove／removeAll`、`CodeReviewRegistry.get／set／remove／clearForAgentSpace` |

## 資料表

### `vulnerabilities`（`src/db/schema/vulnerabilities.ts`）

`id` INTEGER PK AUTOINCREMENT、`title` NOT NULL、`affected_system` NOT NULL、`severity`（可空）、`exposure` NOT NULL DEFAULT `unknown`、`exploit_available` NOT NULL DEFAULT `unknown`、`discovered_on` NOT NULL、`assignee`、`source` NOT NULL、`source_url`、`source_key`、`status` NOT NULL DEFAULT `new`、`priority`、`due_date`、`issue_number`、`issue_url`、`created_at` NOT NULL。索引：`(source, source_key)` UNIQUE、`priority`、`due_date`、`status`、`source`。沒有 `updated_at` 或說明欄位。

### `scans`、`scan_vulnerabilities`（`src/securityAgent/drizzle/schema.ts`）

`scans`：`scan_id` PK、方法、目標、commit、時間、狀態、失敗類別、AWS 編號、各嚴重度計數與匯入計數。`scan_vulnerabilities`：`scan_id` → `scans`、`vulnerability_id` → `vulnerabilities`（UNIQUE）、`description`。

## 外部呼叫

- `git clone`、`claude -p …`（`src/securityAgent/adapters.ts`，execFile 參數陣列、移除 `GITHUB_TOKEN`／`GH_TOKEN`）；目前 `createScanWeb` 以停用狀態建立 `ScanService`，網頁不會觸發。
- 沒有真正的 GitHub API 呼叫（示範 client 不連網）。
