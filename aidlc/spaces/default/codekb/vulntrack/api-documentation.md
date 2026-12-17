# API 文件（API Documentation）

## HTTP 端點

所有回應都經 `secureHeaders`（CSP、`X-Frame-Options: DENY`、`nosniff`、`no-referrer`）；沒有驗證與授權（本機單人使用，`vision.md` §3）；沒有速率限制；跨站請求偽造為已接受風險（`src/app.ts` 註解）。註冊順序：list → sync → systems → soc → scans → detail → `/vulns/:id/*` → `serveStatic` → `notFound`。

| 方法 | 路徑 | 模組 | 請求 | 回應 |
|---|---|---|---|---|
| GET | `/` | `src/web/routes/list.tsx` | 查詢參數 `notice`（`sync`／`no_token`／`sync_error`）、`added`、`fixed`、`reason`、`sa_unset`；不合法時個別忽略 | 200 HTML 漏洞列表 |
| POST | `/sync` | `src/web/routes/sync.ts` | 無內容 | 303 → `/?notice=…`；預期失敗不回 500 |
| GET | `/systems` | `src/web/routes/systems.tsx` | — | 200 各受影響系統未關閉漏洞彙總；無資料時空狀態 |
| GET | `/soc` | `src/web/routes/soc.tsx` | — | 200 上傳表單與最近 20 份通報 |
| POST | `/soc` | `src/web/routes/soc.tsx` | multipart 檔案 | 303 `./soc/<id>`（重複：`?notice=duplicate`）；格式錯 400、太大 413 重畫表單 |
| GET | `/soc/:id` | `src/web/routes/soc.tsx` | — | 200 以當下漏洞重新盤點；不存在 404 |
| GET | `/scans` | `src/securityAgent/web/routes.tsx` | — | 200 上傳表單（沒有系統時空狀態）與掃描紀錄（新到舊） |
| POST | `/scans/upload` | `src/securityAgent/web/routes.tsx` | multipart `system`（須在清單中）、`report`（JSON ≤ 1 MB）；`bodyLimit` 1 MB + 64 KB | 303 `./<scanId>?notice=upload_done`；表單／檔案錯 400、寫入失敗 500，都重畫表單 |
| GET | `/scans/:id` | `src/securityAgent/web/routes.tsx` | `notice=upload_done` 時顯示成功訊息；id 須符合 `^[A-Za-z0-9-]{1,64}$` | 200 單次紀錄（完成／進行中／失敗三種畫面）；不存在 404 |
| GET | `/vulns/:id` | `src/web/routes/detail.tsx` | id 須為 1～16 位正整數 | 200 詳細頁；不合法或不存在 404「找不到這筆漏洞」 |
| 任何 | `/vulns/:id/*` | `src/web/routes/vulnNotFound.tsx` | — | 404（不論 id 是否存在） |
| GET | `*` | `src/app.ts`（`serveStatic`） | — | `public/` 下的檔案 |
| 任何 | 未知路徑 | `app.notFound` | — | 404 全站繁中「找不到頁面」 |
| 任何 | 程式錯誤 | `app.onError` | — | 500 繁中「發生錯誤，請稍後再試」頁，log `app_error` |

- `GET /sync`、`POST /scans`（自動掃描）沒有定義。

## 內部 port 介面（`src/contracts/`）

| 介面 | 方法 | 實作 |
|---|---|---|
| `GitHubClient` | `listOpenDependabotAlerts`、`listPullRequestReviewComments`、`getIssueClosure`、`createIssue` | `src/github/demoGitHubClient.ts`；測試 `test/fakes/fakeGitHubClient.ts` |
| `VulnRegistry` | `create(input, today, origin?)`、`list(filters, page, today)`（目前忽略參數，回全部，依 `priority IS NULL`、`priority`、`dueDate`、`id` 排序）、`isEmpty()`、`existsBySourceKey(source, key)`、`summarizeOpenBySystem()`、`getById(id)` | `src/registry/vulnRegistry.ts` |
| `GitHubSync` | `run(today)` | `src/sync/skeletonSync.ts` |
| `AppSettings` | `github()`、`securityAgentAccount()`、`securityAgentReview()`（永遠停用） | `src/settings.ts` |
| `Clock` | `today(): IsoDate` | `systemClock`、`fixedClock(date)` |
| `Logger` | `info(event)`、`error(event)`；`LogEvent` 為 `started`／`seeded`／`synced`／`sync_failed`／`app_error`／`soc_uploaded`／`soc_duplicate`／`soc_rejected`／`scan_finished`／`scans_interrupted` | `src/logger.ts`；測試 `test/fakes/fakeLogger.ts` |
| `SocReportStore` | `save`、`findById`、`listRecent(limit)` | `src/soc/socReportStore.ts` |
| `StatusWorkflow` | `checkTransition`、`listAllowedTargets` | `src/status/` |
| `SourceCatalog`、`TriageRules` | 見 `component-inventory.md` | `src/sources/`、`src/triage/` |

`AppDeps`（`src/contracts/app.ts`）= `{ db, clock, settings, githubClient, sync, registry, sources, logger, socReports, scans }`。

`Vulnerability`（`src/contracts/domain.ts`）欄位：`id`、`title`、`affectedSystem`、`severity`（`critical|high|medium|low|null`）、`exposure`、`exploitAvailable`（`unknown|yes|no`）、`discoveredOn`、`assignee`、`source`、`sourceUrl`、`sourceKey`、`status`（`new|in_progress|fixed|closed|risk_accepted`）、`priority`（`P1..P4|null`）、`dueDate`、`issueNumber`、`issueUrl`、`createdAt`。未關閉 = `openVulnStatuses`（`new`、`in_progress`、`fixed`）。

## AWS Security Agent 模組介面（`src/securityAgent/`）

| 介面／函式 | 說明 |
|---|---|
| `RepoCloner.clone(target, destDir, signal)` | 淺層 clone，回 commit |
| `ScanRunner.run(repoDir, codeReviewId, signal)` | 執行審查，回報告文字與 AWS 編號；失敗丟 `ScanStepError(kind, message, reported)` |
| `ScanWorkspace.create/remove/removeAll` | `data/scans/<scanId>/` 工作目錄 |
| `ScanImportStore` | `createRunning`、`findExistingDedupKeys`、`finish`（單一交易）、`markInterrupted`、`list` |
| `ScanQueries` | `list()`、`get(scanId)`、`createdVulnerabilities(scanId)`（`DrizzleScanStore`） |
| `ScanWebDeps` | `uploadForSystem(system, text)`、`systems()`、`queries` |
| `CodeReviewRegistry` | `get`、`set`、`remove`、`clearForAgentSpace` |
| `ScanService` | `start(url)`、`isRunning()`、`upload(url, text)`、`uploadForSystem(system, text)`、`recover()` |
| `parseReport(text)`、`readReportUpload(value)` | 1 MB 上限 → `JSON.parse` → zod；表單 Blob 先依 size 判斷再讀 |
| `scrubbedEnv(base?)` | 子程序環境去掉 `GITHUB_TOKEN`、`GH_TOKEN`（已匯出） |

## 報告 JSON 契約（AWS Security Agent）

`{ findingsSummaries: Finding[≤5000], codeReviewId?: "cr-…", codeReviewJobId?: "cj-…", detailsFailed?: boolean }`；Finding：`findingId?`、`name`（必填）、`status`、`riskLevel?`、`riskType?`、`confidence?`、`createdAt`、`filePath?`、`startLine?`、`endLine?`、`remediation?`（`src/securityAgent/report.ts`）。選擇性欄位型別不符時視為沒有。

## Claude Code 呼叫契約（`ClaudeCodeRunner`）

`execFile("claude", ["-p", REVIEW_PROMPT, "--output-format", "json", "--plugin-dir", <dir>, "--setting-sources", "user", "--strict-mcp-config", "--allowedTools", ...ALLOWED_TOOLS], { cwd: repoDir, signal, env: { ...scrubbedEnv(), AWS_REGION }, maxBuffer: 10 MB, windowsHide: true })`。輸出外層為 `{ result: string, is_error?: boolean }`；`is_error: true` 視為失敗；ENOENT 為 `runner_missing`。提示詞放在參數，不經 stdin。
