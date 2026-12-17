# API 文件（API Documentation）

## HTTP 端點

所有回應都經 `secureHeaders`（CSP、`X-Frame-Options: DENY`、`nosniff`、`no-referrer`）；沒有驗證與授權（本機單人使用，`vision.md` §3）；沒有速率限制；跨站請求偽造為已接受風險（`src/app.ts:21`）。

| 方法 | 路徑 | 模組 | 請求 | 回應 |
|---|---|---|---|---|
| GET | `/` | `src/web/routes/list.tsx` | 查詢參數 `notice`（`sync`／`no_token`／`sync_error`）、`added`、`fixed`（非負整數）、`reason`（`401`／`403`／`404`／`timeout`／`other`）、`sa_unset`（`1`）；各欄位不合法時個別忽略 | 200 HTML 漏洞列表；訊息區依代碼顯示固定繁中訊息 |
| POST | `/sync` | `src/web/routes/sync.ts` | 無內容 | 303 → `/?notice=sync&added=N&fixed=N[&sa_unset=1]`、`/?notice=no_token`、`/?notice=sync_error&reason=…`；預期失敗不回 500 |
| GET | `*` | `src/app.ts`（`serveStatic`） | — | `public/` 下的檔案（`/style.css`）；找不到時為 Hono 預設 404 |
| 任何 | 程式錯誤 | `app.onError` | — | 500 繁中「發生錯誤，請稍後再試」頁 |

- `GET /sync` 沒有定義，回 404（有測試）。
- 列表標題連到 `vulns/<id>`，但該路由尚未實作。
- 目前沒有任何 multipart 表單端點或 `c.req.parseBody()` 使用。

## 內部 port 介面（`src/contracts/`）

| 介面 | 方法 | 實作 |
|---|---|---|
| `GitHubClient` | `listOpenDependabotAlerts`、`listPullRequestReviewComments`、`getIssueClosure`、`createIssue`，皆回 `Promise<Result<…, GitHubErrorKind>>` | `src/github/demoGitHubClient.ts`；測試 `test/fakes/fakeGitHubClient.ts` |
| `VulnRegistry` | `create(input, today, origin?)`、`list(filters, page, today)`、`isEmpty()`、`existsBySourceKey(source, key)` | `src/registry/vulnRegistry.ts` |
| `GitHubSync` | `run(today): Promise<Result<SyncSummary, SyncFailureReason>>` | `src/sync/skeletonSync.ts` |
| `AppSettings` | `github()`、`securityAgentAccount()`、`securityAgentReview()` | `src/settings.ts` |
| `Clock` | `today(): IsoDate` | `systemClock`、`fixedClock(date)` |
| `Logger` | `info(event)`、`error(event)`，`LogEvent` 為 `started`／`seeded`／`synced`／`sync_failed`／`app_error` | `src/logger.ts`；測試 `test/fakes/fakeLogger.ts` |
| `SourceCatalog` | `listSources`、`getSource`、`listManualSources`、`missingTriageFields` | `src/sources/sourceCatalog.ts` |
| `TriageRules` | `computePriority`、`computeDueDate` | `src/triage/triageRules.ts` |

`AppDeps`（`src/contracts/app.ts`）= `{ db, clock, settings, githubClient, sync, registry, sources, logger }`。

## AWS Security Agent 模組介面（`src/securityAgent/`）

| 介面／函式 | 說明 |
|---|---|
| `RepoCloner.clone(target, destDir, signal)` | 淺層 clone，回 commit |
| `ScanRunner.run(repoDir, codeReviewId, signal)` | 執行審查，回報告文字與 AWS 編號 |
| `ScanWorkspace.create/remove/removeAll` | `data/scans/<scanId>/` 工作目錄 |
| `ScanImportStore` | `createRunning`、`findExistingDedupKeys`、`finish`（單一交易）、`markInterrupted`、`list` |
| `CodeReviewRegistry` | `get`、`set`、`remove`、`clearForAgentSpace` |
| `ScanService.start(url)`／`upload(url, text)`／`recover()` | 自動掃描、上傳報告、啟動時收尾 |
| `parseReport(text)`、`readReportUpload(value)` | 報告驗證：1 MB 上限 → `JSON.parse` → zod；表單 Blob 先依 size 判斷再讀 |

## 報告 JSON 契約（AWS Security Agent）

`{ findingsSummaries: Finding[≤5000], codeReviewId?: "cr-…", codeReviewJobId?: "cj-…", detailsFailed?: boolean }`；Finding：`findingId?`、`name`（必填）、`status`、`riskLevel?`、`riskType?`、`confidence?`、`createdAt`、`filePath?`、`startLine?`、`endLine?`、`remediation?`（`src/securityAgent/report.ts:21-42`）。選擇性欄位型別不符時視為沒有。
