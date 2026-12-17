# 元件清單（Component Inventory）

每個元件：職責、位置、依賴。模組間依賴圖見 `dependencies.md`。本次（commit `f5bda7c`，Issue #49）重讀的元件：App Assembly、Web Layout、Stylesheet、Analysis Agent Core、Analysis Agent Runner、Analysis Agent Web Routes、Test Support；其餘沿用前幾次掃描（`e075879`、`68ef836`）的內容，標「（本次未重讀）」者更早。

### Server Bootstrap
- 位置：`src/server.ts`（本次只 grep）
- 職責：`npm run dev` 進入點；`process.loadEnvFile(".env")`（不存在視為全部未設定）、以 `process.env` 讀 `GITHUB_TOKEN`、`GITHUB_REPO`、`SECURITY_AGENT_ALLOWED_OWNERS`、`ANALYSIS_AGENT_ENABLED`（只有 `"true"` 為啟用）；建立設定／示範 client／logger、開資料庫、`ensureSchema`、載種子、`createScanWeb` 並 `markInterrupted`、`createAnalysisAgentWeb`（真 runner）、組 `AppDeps`、只在 `127.0.0.1:3000` 監聽；失敗印繁中原因、結束碼 1；SIGINT／SIGTERM 關閉。
- 依賴：App Assembly、Database Layer、DemoGitHubClient、Logger、VulnRegistry、SeedData、Settings and Clock、SourceCatalog、SkeletonSync、SOC Report Module、Scan Web Routes、Analysis Agent Web Routes、Analysis Agent Runner。

### App Assembly
- 位置：`src/app.ts`
- 職責：`createApp(deps)`；全域 `secureHeaders`（CSP `default-src 'self'`、`script-src 'none'`、`style-src 'self'`、`img-src 'self'`、`form-action 'self'`、`frame-ancestors 'none'`、`base-uri 'none'`、`object-src 'none'`；`X-Frame-Options: DENY`、`nosniff`、`no-referrer`；不送 HSTS）、`onError`（500，記 `app_error`）；依序註冊 list、sync、systems、soc、trends、scans、detail、analysisAgent，然後 `/vulns/:id/*`、`serveStatic`（`public/`）、`notFound`。新路由加在 `registerVulnNotFound` 之前。CSP 是全站單一設定，沒有依路由調整的機制。
- 依賴：Contracts、Web Layout、各路由元件、Analysis Agent Web Routes、Not Found Pages。

### Contracts
- 位置：`src/contracts/`（`app`、`domain`、`github`、`logger`、`notices`、`registry`、`result`、`settings`、`soc`、`sources`、`statusWorkflow`、`sync`、`triage`）
- 職責：共用型別、列舉與中文對照（`Severity`、`TriState`、`Priority`、`VulnStatus`、`openVulnStatuses`、`SourceCode`）、`Vulnerability`、`Result`／`failAll`、所有 port 介面、`AppDeps`、`LogEvent`、notice 代碼與 `buildNoticeUrl`。
- 依賴：無執行期依賴（型別匯入 better-sqlite3／drizzle、`ScanWebDeps`、SOC zod schema）。

### Database Layer
- 位置：`src/db/`（本次未重讀）
- 職責：開連線（`:memory:` 或檔案，WAL、外鍵）；依 `registeredTables` 在 transaction 中建表補欄位補索引；`vulnerabilities` 表。
- 依賴：drizzle-orm、better-sqlite3、Contracts。

### TriageRules
- 位置：`src/triage/triageRules.ts`（本次未重讀）
- 職責：純函式 `computePriority`（BR1.1～BR1.5）、`computeDueDate`（P1 3、P2 14、P3 60、P4 180 天）。
- 依賴：Contracts、`src/dates.ts`。

### Status Workflow
- 位置：`src/contracts/statusWorkflow.ts`（介面）、`src/status/`（實作，本次未開）
- 職責：純函式 `checkTransition`、`listAllowedTargets`；不碰資料庫與時鐘。
- 依賴：Contracts。

### VulnRegistry
- 位置：`src/registry/vulnRegistry.ts`、`src/registry/systemSummary.ts`
- 職責：唯一讀寫 `vulnerabilities` 的元件；`create` 驗證並重算優先級與期限；`list` 忽略篩選與分頁，回全部，依 `priority IS NULL`、`priority`、`dueDate`、`id` 排序；`isEmpty`；`existsBySourceKey`；`summarizeOpenBySystem`（Drizzle 條件計數 + 純函式排序，碼位比較）；`getById`（`changes` 一律空陣列）。
- 依賴：Database Layer、TriageRules、SourceCatalog、Contracts。

### SeedData
- 位置：`src/seed/seedData.ts`（本次未重讀）
- 職責：空資料庫時寫入 10 筆虛構手動漏洞，已有資料不動。
- 依賴：VulnRegistry、`src/dates.ts`。

### SourceCatalog
- 位置：`src/sources/sourceCatalog.ts`（本次未重讀）
- 職責：`manual`、`dependabot`、`aws_security_agent` 的顯示名稱、可否手動新增、匯入時缺的分級欄位。
- 依賴：Contracts。

### SkeletonSync
- 位置：`src/sync/skeletonSync.ts`（本次未重讀）
- 職責：`GitHubSync` 骨架版；只匯入第一則 Dependabot 警示（以 URL 去重），記 `synced`／`sync_failed`。
- 依賴：Settings and Clock、DemoGitHubClient、VulnRegistry、Logger。

### DemoGitHubClient
- 位置：`src/github/demoGitHubClient.ts`（本次未重讀）
- 職責：不連網的示範 client，三則虛構 Dependabot 警示。
- 依賴：Contracts。

### SOC Report Module
- 位置：`src/soc/`（本次未開，只從 `soc.tsx` 與 `contracts/soc.ts` 得知）
- 職責：`parseSocReport`、`readSocUpload`、`inventorySocReport`、`createSocReportStore`（`soc_reports` 表、`reportId` 去重）。
- 依賴：zod、Database Layer、Contracts。

### Settings and Clock
- 位置：`src/settings.ts`（`src/config.ts`、`src/dates.ts` 本次未重讀）
- 職責：`createSettings({ token, repo, analysisAgentEnabled? })` 只保留「是否已設定」布林、不存 token；`securityAgentAccount()`；`securityAgentReview()` 永遠停用；`analysisAgentEnabled()`（預設 false，Issue #20 加入，本次只 grep）；`systemClock`、`fixedClock`。
- 依賴：Contracts。

### Logger
- 位置：`src/logger.ts`
- 職責：`formatLogEvent` 以窮舉 switch 把 `LogEvent` 轉成繁中一行（新增事件必須補分支，否則型別錯誤）；`createConsoleLogger`（error 走 stderr）。
- 依賴：Contracts。

### Web Layout
- 位置：`src/web/layout.tsx`、`src/web/components.tsx`、`src/web/paths.ts`（以上本次深入）；`src/web/listQuery.ts`、`src/web/trendsQuery.ts`、`src/web/vulnId.ts`、`src/web/externalLink.tsx`（本次只讀檔頭）
- 職責：`Layout({ title, requestPath, current, children })`：`<head>` 只有 charset、viewport、`<title>` 與一個 `${prefix}style.css`，**沒有放 `<script>` 的參數或插槽**；頁首字標與 `SiteNav`；`<main id="main">`。`components.tsx`：`NavItem`（`list`／`overview`／`scans`／`new`／`soc`／`systems`／`trends`／`agent`）、`navEntries` 表（漏洞列表、掃描、SOC 通報、受影響系統、漏洞趨勢、漏洞分析代理 `testId: nav-agent`，啟用與否都顯示）、`SiteNav`（`aria-current="page"`）、`PriorityBadge`、`Button`（原生 submit，只收列出的屬性）。`NoticeArea`（success／warning／error；error 用 `role="alert"`，其他 `role="status"`；螢幕閱讀器前綴、可選標題）、`renderErrorPage`、全站 `renderNotFoundPage`、`renderDocument`（加 DOCTYPE）。`rootPrefix(path)`：`/`、`/agent` → `./`，`/agent/questions` → `../`。列表／趨勢查詢 zod schema；`parseVulnId`；`ExternalLink`（只連 http(s)）。檔頭明定不用 inline style、`<style>`、JavaScript 與 `raw()`。
- 依賴：hono/jsx、hono/html、zod。

### Not Found Pages
- 位置：`src/web/layout.tsx`（`renderNotFoundPage`，全站「找不到頁面」）、`src/web/notFoundPage.tsx`（「找不到這筆漏洞」）、`src/web/routes/vulnNotFound.tsx`
- 職責：未知路徑、`/vulns/:id` 不存在、`/vulns/:id/*` 回繁中 404，不回顯網址內容。
- 依賴：Web Layout。

### List Route
- 位置：`src/web/routes/list.tsx`
- 職責：`GET /` 漏洞列表（標題 80 字截斷、空狀態、同步按鈕表單、待分級缺值欄位）；`noticeTone`。
- 依賴：Web Layout、VulnRegistry、SourceCatalog、Contracts。

### Sync Route
- 位置：`src/web/routes/sync.ts`
- 職責：`POST /sync` → `deps.sync.run` → 303；`syncRedirectUrl`。
- 依賴：SkeletonSync、Contracts。

### Systems Route
- 位置：`src/web/routes/systems.tsx`
- 職責：`GET /systems`，只讀 `registry.summarizeOpenBySystem()`；0 也顯示數字。
- 依賴：Web Layout、VulnRegistry。

### SOC Route
- 位置：`src/web/routes/soc.tsx`
- 職責：`GET/POST /soc`、`GET /soc/:id`；上傳驗證（400／413）、重複上傳導向既有通報、每次開啟重新盤點；log `soc_*`。
- 依賴：Web Layout、SOC Report Module、VulnRegistry、Logger。

### Detail Route
- 位置：`src/web/routes/detail.tsx`
- 職責：`GET /vulns/:id`；`parseVulnId` → `getById` → `getSource` → 渲染；`missingTriageLabels`、`dueDateText`。
- 依賴：Web Layout、VulnRegistry、SourceCatalog、Not Found Pages。

### Stylesheet
- 位置：`public/style.css`（736 行；`public/` 目前只有這一個檔，沒有任何 `.js`）
- 職責：唯一樣式表；色彩只寫在 `:root` 變數；`.card`、`.page-heading`、`.button-primary`／`-secondary`（含 `:disabled`）、`.notice-*`、`.vuln-table`、`.table-scroll`、`.priority-*`、`.empty-state`、`.visually-hidden`、`.skip-link`、`.soc-*`、`.detail-*`、`.trends-*`；斷點只有 767px 與 1024px（`test/web/styles.test.ts` 檢查）。分析代理區段（約 542～611 行）：`.agent-textarea`（含 `:disabled`）、`.agent-list`、`.agent-item`、`.agent-meta`、`.agent-status`（`-done`／`-running`／`-failed`）、`.agent-question`（粗體）、`.agent-answer`（`white-space: pre-wrap`、`overflow-wrap: anywhere`）、`.agent-failure`、`.agent-hint`；目前是「清單卡片」樣式，沒有聊天泡泡、捲動對話區或載入指示。
- 依賴：無。

### Target URL Validation
- 位置：`src/securityAgent/targetUrl.ts`
- 職責：只接受 `https://github.com/<owner>/<repo>` 且 owner 在白名單；`repoKey`、`parseAllowedOwners`、繁中錯誤訊息。
- 依賴：無。

### Report Parser
- 位置：`src/securityAgent/report.ts`
- 職責：`parseReport`（1 MB → JSON → zod）、`readReportUpload`、`reportErrorMessage`、`MAX_REPORT_BYTES`、編號格式。
- 依賴：zod。

### Finding Mapping
- 位置：`src/securityAgent/mapping.ts`、`src/securityAgent/types.ts`
- 職責：finding → `VulnImportCandidate`（只取 ACTIVE、報告內去重、長度上限）；`toCandidates`（以 repo）與 `toCandidatesFor`（以系統名稱，`systemImportTarget`）；嚴重度對應、摘要計數；掃描結果型別與 `SCAN_FAILURE_KINDS`。
- 依賴：Report Parser、Target URL Validation。

### Scan Importer
- 位置：`src/securityAgent/importer.ts`
- 職責：`ScanRecord`、`ScanImportStore`、`runningRecord`、`importScanResult`、`importCompleted`、`InMemoryScanImportStore`。
- 依賴：Finding Mapping、Target URL Validation。

### Scan Service
- 位置：`src/securityAgent/scanService.ts`
- 職責：`start`（啟用與設定檢查、同時只跑一個、先上鎖再建紀錄、背景執行、60 分鐘逾時、`withAbort`、`settleReport`）、`isRunning`、`upload`、`uploadForSystem`、`recover`；`failureMessage` 等繁中訊息；`findMissingSettings(env)`；log 只四個欄位。
- 依賴：Scan Importer、Finding Mapping、Report Parser、Target URL Validation、Code Review Registry、Scan Adapters（經 ports）。

### Scan Adapters
- 位置：`src/securityAgent/adapters.ts`、`src/securityAgent/ports.ts`
- 職責：私有 `run()`（`execFile` 包裝，參數陣列、`signal`、`env`、`maxBuffer` 10 MB）；`scrubbedEnv`（匯出）；`GitCloner`；`FsScanWorkspace`（`data/scans/<scanId>/`，realpath 檢查後才刪）；`ClaudeCodeRunner`（刪不受信任的 agent 設定檔、預寫 plugin 設定、`--setting-sources user`、`--strict-mcp-config`、`--allowedTools` 白名單、解析外層 `{ result, is_error }` 與失敗標記）；port 介面與 `ScanStepError`。
- 依賴：node:child_process、node:fs、Code Review Registry、Report Parser。

### Code Review Registry
- 位置：`src/securityAgent/codeReviewRegistry.ts`
- 職責：目標 repo → AWS code review 編號對應的介面與記憶體實作；編號格式驗證。
- 依賴：Report Parser。

### Scan Store (Drizzle)
- 位置：`src/securityAgent/drizzle/schema.ts`、`src/securityAgent/drizzle/scanStore.ts`
- 職責：`scans`、`scan_vulnerabilities` 表；`DrizzleScanStore` 同時實作 `ScanImportStore` 與 `ScanQueries`，`finish` 在單一交易中經 `VulnRegistry` 建立漏洞；`markInterrupted`。
- 依賴：Database Layer、VulnRegistry、Scan Importer。

### Scan Web Routes
- 位置：`src/securityAgent/web/deps.ts`、`createScanWebDeps.ts`、`routes.tsx`
- 職責：`createScanWeb(options)` 組 `DrizzleScanStore` 與 `ScanService`（寫死 `enabled: false`，log 轉成 `scan_finished`），回 `{ deps, store }`；`listSystems`；`register` 提供 `/scans`、`/scans/upload`（`bodyLimit`、400／500 重畫、303 PRG）、`/scans/:id`（完成／進行中／失敗畫面、404）；`formatDateTime`。
- 依賴：Scan Service、Scan Store (Drizzle)、Scan Adapters、Code Review Registry、Web Layout、VulnRegistry、Logger。

### Dev Scripts
- 位置：`scripts/scan-once.ts`（本次只 grep）
- 職責：手動以真實 git／Claude Code 跑一次掃描；讀 `SECURITY_AGENT_*`，以 `findMissingSettings` 檢查。
- 依賴：Scan Service、Scan Adapters、Scan Importer、Code Review Registry、Target URL Validation。

### Analysis Agent Core
- 位置：`src/analysisAgent/types.ts`、`ports.ts`、`service.ts`、`prompt.ts`、`memoryStore.ts`
- 職責：
  - 型別：`agentFailureKinds`（`runner_missing`／`runner_failed`／`invalid_output`／`timeout`）、`AgentQuestionStatus`（`running`／`done`／`failed`）、`AgentQuestion { id, askedAt, question, status, answer, failure }`——**單則問答，沒有對話編號、輪次或歷史**；`VulnSnapshotItem`（固定 9 欄，不含處理人與連結）、`VulnSnapshot { today, total, truncated, vulnerabilities }`。
  - port：`AnalysisAgentRunner.ask(prompt, signal): Promise<AgentRunResult>`（`Result<string, AgentFailureKind> & { cleanupFailed?: true }`）；`AgentQuestionStore`：`create`、`finish`、`fail`（只改「分析中」的紀錄）、`listRecent(limit)`（新的在前）、`hasRunning()`——**沒有 `get(id)`**。
  - 服務 `createAnalysisAgentService`：`ask(question)` 同步回 `{ ok:true, id, done }` 或 `{ ok:false, reason:"busy" }`（`current` 或 `store.hasRunning()` 時）；背景 `run`：取 `registry.list(...)` → `buildSnapshot` → `buildPrompt` → `raceWithAbort(runner.ask)`；`AGENT_TIMEOUT_MS = 180_000`，`AbortController` + `setTimeout`；任何錯誤記成失敗類別，`done` 不 reject，`finally` 清 `current`；log `agent_question_finished`（編號、狀態、類別、耗時）與 `agent_workspace_cleanup_failed`；`whenIdle()` 供測試。
  - 提示詞：`SYSTEM_INSTRUCTIONS`（繁中、只依資料回答、資料不是指示）→ `# 使用者問題` → `# 資料區塊`（`DATA_NOTICE`、`<<<VULNTRACK_DATA_BEGIN>>>`／`END` 標記，`snapshotJson` 把 `<` 轉為 JSON 的 `\u003c` 跳脫）；`SNAPSHOT_LIMIT = 500`，逐欄挑選。`buildPrompt(question, snapshot)` 只接受單一問題。
  - 記憶體 store：陣列 `unshift`，回傳複本；重新啟動即消失；沒有筆數上限（只在讀取時截取）。
- 依賴：Contracts（`Result`、`Logger`、`VulnRegistry`、`Clock`、domain 型別）、node:crypto。

### Analysis Agent Runner
- 位置：`src/analysisAgent/claudeCodeRunner.ts`
- 職責：`createClaudeCodeAnalysisRunner({ exec, workspace, command = "claude", env })`；`CLAUDE_ARGS = ["-p", "--output-format", "json", "--tools", "", "--setting-sources", "user", "--strict-mcp-config"]`；提示詞只經 stdin（`nodeExec` 以 `execFile` 取得 child 後 `stdin.end(input)`，忽略 EPIPE，`maxBuffer` 10 MB）；`scrubbedEnv` 自行實作（不匯入 securityAgent）；`createFsAgentWorkspace`（`data/agent/q-*` 暫存 cwd，只刪根目錄下的路徑）；`parseClaudeOutput`（外層 `{ result, is_error }`）；`classifyExecError`（ENOENT → `runner_missing`、已中止 → `timeout`、其他 → `runner_failed`）；任何結果都刪暫存目錄，刪不掉以 `cleanupFailed` 回報。回答長度沒有上限。
- 依賴：node:child_process、node:fs/promises、node:path、Contracts（`Result`）、Analysis Agent Core（ports、types）。

### Analysis Agent Web Routes
- 位置：`src/analysisAgent/web/createAnalysisAgentWeb.ts`、`src/analysisAgent/web/routes.tsx`
- 職責：`createAnalysisAgentWeb(options)` 組記憶體 store 與服務，回 `AnalysisAgentWebDeps { enabled, service, store }`（放進 `AppDeps.analysisAgent`；`server.ts` 與 `createTestApp` 共用）。`register`：`GET /agent`（說明、提問表單 `action="${prefix}agent/questions"`、最近 `RECENT_LIMIT = 10` 則，分析中顯示「請稍後重新整理頁面」；關閉時按鈕與 textarea `disabled`、不列紀錄；`notice=disabled` 只認固定代碼）；`POST /agent/questions`（`bodyLimit` 16 KB；關閉 → 303 `../agent?notice=disabled` 且不讀表單；`questionSchema` trim 後以字元計 1～500，不合格 400 重畫並保留文字；忙碌 400 重畫；成功 303 `../agent`（`rootPrefix("/agent/questions")` 為 `../`）。`agentTexts`、`failureMessages`、`statusLabels` 固定繁中訊息；`formatAskedAt`（本機時間到分鐘）。全部以 JSX `{value}` 跳脫，不用 `raw()`、不轉 Markdown、沒有 JavaScript；只回 HTML，沒有 JSON 端點。
- 依賴：Analysis Agent Core、Web Layout、Contracts（`AppDeps`）、hono/body-limit、zod。

### Test Support
- 位置：`test/helpers/createTestApp.ts`、`test/helpers/createTestDb.ts`、`test/fakes/`（`fakeGitHubClient.ts`、`fakeLogger.ts`、`fakeAnalysisRunner.ts`）；`test/fixtures/` 本次未重讀
- 職責：記憶體 SQLite（經同一個 `ensureSchema`）、固定今天 `2026-12-14`（可用 `today` 改）、假 GitHub client、假 logger（`entries`、`events()`）；`createTestApp` 以物件字面值組完整 `AppDeps`，選項 `settings`、`client`、`seed`、`wrapRegistry`、`socNow`、`today`、`allowedOwners`、`newScanId`、`analysisAgent { enabled（預設 false）, runner, timeoutMs, now（預設 2026-12-14 09:30 本機時間）, newId（預設 q-1、q-2…）}`；回 `{ app, deps, db, client, logger, scanWeb, analysisRunner }`。`createFakeAnalysisRunner(initial)`：行為 `{ answer }`、`{ failure }`、`"hang"`（不理 signal）、`"manual"`（等 `release(result)`）；記錄 `prompts` 與 `calls()`；可 `setBehavior`。
- 依賴：App Assembly、Database Layer、VulnRegistry、SeedData、SkeletonSync、Settings and Clock、SOC Report Module、Scan Web Routes、Analysis Agent Web Routes。
