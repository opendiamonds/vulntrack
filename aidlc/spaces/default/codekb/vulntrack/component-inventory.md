# 元件清單（Component Inventory）

每個元件：職責、位置、依賴。模組間依賴圖見 `dependencies.md`。標「（本次未重讀）」的元件沿用前一次掃描（commit `68ef836`）的內容。

### Server Bootstrap
- 位置：`src/server.ts`
- 職責：`npm run dev` 進入點；`process.loadEnvFile(".env")`（不存在視為全部未設定）、以 `process.env` 讀 `GITHUB_TOKEN`、`GITHUB_REPO`、`SECURITY_AGENT_ALLOWED_OWNERS`；建立設定／示範 client／logger、開資料庫、`ensureSchema`、載種子、`createScanWeb` 並 `markInterrupted`、組 `AppDeps`、只在 `127.0.0.1:3000` 監聽；失敗印繁中原因、結束碼 1；SIGINT／SIGTERM 關閉。
- 依賴：App Assembly、Database Layer、DemoGitHubClient、Logger、VulnRegistry、SeedData、Settings and Clock、SourceCatalog、SkeletonSync、SOC Report Module、Scan Web Routes。

### App Assembly
- 位置：`src/app.ts`
- 職責：`createApp(deps)`；全域 `secureHeaders`、`onError`（500，記 `app_error`）；依序註冊 list、sync、systems、soc、scans、detail、`/vulns/:id/*`，然後 `serveStatic`、`notFound`。新路由加在 `registerVulnNotFound` 之前。
- 依賴：Contracts、Web Layout、各路由元件、Not Found Pages。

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
- 職責：`createSettings({ token, repo })` 只保留「是否已設定」布林、不存 token；`securityAgentAccount()`；`securityAgentReview()` 永遠停用；`systemClock`、`fixedClock`。沒有讀取任何 `*_ENABLED` 開關。
- 依賴：Contracts。

### Logger
- 位置：`src/logger.ts`
- 職責：`formatLogEvent` 以窮舉 switch 把 `LogEvent` 轉成繁中一行（新增事件必須補分支，否則型別錯誤）；`createConsoleLogger`（error 走 stderr）。
- 依賴：Contracts。

### Web Layout
- 位置：`src/web/layout.tsx`、`src/web/paths.ts`、`src/web/listQuery.ts`、`src/web/vulnId.ts`、`src/web/externalLink.tsx`
- 職責：`Layout`（頁首、`NavItem = "list" | "scans" | "soc" | "systems"`、四個 `<li>` 以 `aria-current` 標示目前頁面）、`NoticeArea`、`renderErrorPage`、`renderDocument`；`rootPrefix`；列表查詢 zod schema；`parseVulnId`；`ExternalLink`（只連 http(s)）。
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
- 位置：`public/style.css`（本次未重讀）
- 職責：唯一樣式表；`.card`、`.page-heading`、`.button-primary`、`.notice-*`、`.vuln-table`、`.table-scroll`、`.priority-*`、`.empty-state`。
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

### Test Support
- 位置：`test/helpers/createTestApp.ts`、`test/helpers/createTestDb.ts`（`test/fakes/`、`test/fixtures/` 本次未重讀）
- 職責：記憶體 SQLite（經同一個 `ensureSchema`）、固定今天 `2026-12-14`、假 GitHub client、假 logger；`createTestApp` 以物件字面值組完整 `AppDeps`，選項 `settings`、`client`、`seed`、`wrapRegistry`、`socNow`、`allowedOwners`、`newScanId`，掃描固定 `now`；回 `{ app, deps, db, client, logger, scanWeb }`。
- 依賴：App Assembly、Database Layer、VulnRegistry、SeedData、SkeletonSync、Settings and Clock、SOC Report Module、Scan Web Routes。
