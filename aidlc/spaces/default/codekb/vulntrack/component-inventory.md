# 元件清單（Component Inventory）

每個元件：職責、位置、依賴。模組間依賴圖見 `dependencies.md`。

### Server Bootstrap
- 位置：`src/server.ts`
- 職責：`npm run dev` 進入點；讀 `.env`、建立設定／示範 client／logger、開資料庫、`ensureSchema`、載種子、組 `AppDeps`、只在 `127.0.0.1:3000` 監聽；任何一步失敗印繁中原因並以結束碼 1 結束；SIGINT／SIGTERM 關閉連線。
- 依賴：App Assembly、Database Layer、DemoGitHubClient、Logger、VulnRegistry、SeedData、Settings and Clock、SourceCatalog、SkeletonSync。

### App Assembly
- 位置：`src/app.ts`
- 職責：`createApp(deps)`；全域 `secureHeaders`、`onError`（500 繁中頁，記 `app_error`）、依序 `registerList`、`registerSync`，最後 `serveStatic({ root: public })`。新路由在 `serveStatic` 之前加一行 `register(app, deps)`。
- 依賴：Contracts、Web Layout、List Route、Sync Route。

### Contracts
- 位置：`src/contracts/`（`app`、`domain`、`github`、`logger`、`notices`、`registry`、`result`、`settings`、`sources`、`sync`、`triage`）
- 職責：共用型別、列舉與中文對照（`Severity`、`TriState`、`Priority`、`VulnStatus`、`SourceCode`）、`Vulnerability`、`Result`、所有 port 介面、notice 代碼與訊息、`buildNoticeUrl`。
- 依賴：無（只有型別匯入 better-sqlite3／drizzle）。

### Database Layer
- 位置：`src/db/open.ts`、`src/db/ensureSchema.ts`、`src/db/schema/index.ts`、`src/db/schema/vulnerabilities.ts`
- 職責：開連線（`:memory:` 或檔案，WAL、外鍵）；依 `registeredTables` 在 transaction 中 CREATE TABLE／ADD COLUMN／CREATE INDEX IF NOT EXISTS；`vulnerabilities` 表（17 欄，`(source, source_key)` 唯一索引與 4 個索引）。目前只登記一張表。
- 依賴：drizzle-orm、better-sqlite3、Contracts。

### TriageRules
- 位置：`src/triage/triageRules.ts`
- 職責：純函式 `computePriority`（BR1.1～BR1.5）、`computeDueDate`（P1 3、P2 14、P3 60、P4 180 天）。
- 依賴：Contracts、`src/dates.ts`。

### VulnRegistry
- 位置：`src/registry/vulnRegistry.ts`
- 職責：唯一讀寫 `vulnerabilities` 的元件；`create` 驗證必填、日期、來源、初始狀態並重算優先級與期限；`list` 依優先級（待分級最後）、期限、id 排序，目前忽略篩選與分頁；`isEmpty`；`existsBySourceKey`。
- 依賴：Database Layer、TriageRules、SourceCatalog、Contracts。

### SeedData
- 位置：`src/seed/seedData.ts`
- 職責：空資料庫時寫入 10 筆虛構手動漏洞（發現日 = 今天 − N 天），已有資料不動。
- 依賴：VulnRegistry、`src/dates.ts`。

### SourceCatalog
- 位置：`src/sources/sourceCatalog.ts`
- 職責：`manual`（手動）、`dependabot`、`aws_security_agent` 三種來源的顯示名稱、可否手動新增、匯入時缺的分級欄位。
- 依賴：Contracts。

### SkeletonSync
- 位置：`src/sync/skeletonSync.ts`
- 職責：`GitHubSync` 骨架版；檢查設定 → 讀 Dependabot 警示 → 只匯入第一則（以 URL 去重）→ 記 `synced`／`sync_failed`；`mapDependabotAlert`。
- 依賴：Settings and Clock、DemoGitHubClient（經 `GitHubClient` 介面）、VulnRegistry、Logger。

### DemoGitHubClient
- 位置：`src/github/demoGitHubClient.ts`
- 職責：不連網的示範 client，三則虛構 Dependabot 警示；其他方法回空或固定值。
- 依賴：Contracts。

### Settings and Clock
- 位置：`src/settings.ts`、`src/config.ts`、`src/dates.ts`
- 職責：`createSettings`（只保留「是否已設定」布林，不存 token）、`systemClock`、`fixedClock`；AWS Security Agent 帳號名稱佔位值；日曆日運算 `isIsoDate`、`addDays`、`compareDates`、`localDateOf`。
- 依賴：Contracts。

### Logger
- 位置：`src/logger.ts`
- 職責：`formatLogEvent` 以窮舉 switch 把 `LogEvent` 轉成繁中一行；`createConsoleLogger`（error 走 stderr）。
- 依賴：Contracts。

### Web Layout
- 位置：`src/web/layout.tsx`、`src/web/paths.ts`、`src/web/listQuery.ts`
- 職責：`Layout`（頁首、主要導覽、跳到主要內容；`NavItem = "list"` 只有一項）、`NoticeArea`（success／warning／error，role status／alert）、`renderErrorPage`、`renderDocument`；`rootPrefix` 相對前綴；列表查詢參數 zod schema。
- 依賴：hono/jsx、hono/html、zod、Contracts。

### List Route
- 位置：`src/web/routes/list.tsx`
- 職責：`GET /` 漏洞列表（8 欄、標題 80 字截斷、空狀態、同步按鈕表單）；`noticeTone`。
- 依賴：Web Layout、VulnRegistry、SourceCatalog、Contracts。

### Sync Route
- 位置：`src/web/routes/sync.ts`
- 職責：`POST /sync` → `deps.sync.run` → 303；`syncRedirectUrl`。
- 依賴：SkeletonSync（經 `GitHubSync`）、Contracts。

### Stylesheet
- 位置：`public/style.css`（403 行）
- 職責：唯一樣式表；色彩變數、頁首／導覽、`.card`、`.page-heading`、`.button-primary`、`.notice-*`、`.vuln-table`、`.priority-p1..p4/untriaged`、`.empty-state`、640px 窄螢幕。
- 依賴：無。

### Target URL Validation
- 位置：`src/securityAgent/targetUrl.ts`
- 職責：只接受 `https://github.com/<owner>/<repo>` 且 owner 在白名單；`repoKey`、`parseAllowedOwners`、繁中錯誤訊息。
- 依賴：無。

### Report Parser
- 位置：`src/securityAgent/report.ts`
- 職責：`parseReport`（1 MB → JSON → zod，選擇性欄位寬鬆）、`readReportUpload`（表單 Blob，先判 size）、`reportErrorMessage`。
- 依賴：zod。

### Finding Mapping
- 位置：`src/securityAgent/mapping.ts`、`src/securityAgent/types.ts`
- 職責：finding → `VulnImportCandidate`（只取 ACTIVE、缺 findingId 計數、報告內去重、標題 200 字、說明 4000 字）；嚴重度對應、摘要計數、依既有鍵分組；掃描結果型別與失敗類別。
- 依賴：Report Parser、Target URL Validation。

### Scan Importer
- 位置：`src/securityAgent/importer.ts`
- 職責：`ScanRecord`、`ScanImportStore` 介面、`importScanResult`（失敗只留紀錄，成功時去重並單一交易寫入）、`InMemoryScanImportStore`。尚無 Drizzle 實作。
- 依賴：Finding Mapping、Target URL Validation。

### Scan Service
- 位置：`src/securityAgent/scanService.ts`
- 職責：`ScanService.start`（啟用與設定檢查、同時只跑一個、背景執行、60 分鐘逾時）、`upload`、`recover`；所有失敗轉成原因類別與繁中訊息；log 只四個欄位。
- 依賴：Scan Importer、Finding Mapping、Report Parser、Target URL Validation、Code Review Registry、Scan Adapters（經 ports）。

### Scan Adapters
- 位置：`src/securityAgent/adapters.ts`、`src/securityAgent/ports.ts`
- 職責：`GitCloner`（`execFile git clone --depth 1`，移除 GitHub token）、`FsScanWorkspace`（`data/scans/<scanId>/`，realpath 檢查後才刪）、`ClaudeCodeRunner`（移除不受信任的 agent 設定檔、預寫 plugin 設定、受限工具清單、解析輸出與失敗標記）；port 介面與 `ScanStepError`。
- 依賴：node:child_process、node:fs、Code Review Registry、Report Parser。

### Code Review Registry
- 位置：`src/securityAgent/codeReviewRegistry.ts`
- 職責：目標 repo → AWS code review 編號對應的介面與記憶體實作；編號格式驗證。
- 依賴：Report Parser。

### Dev Scripts
- 位置：`scripts/scan-once.ts`
- 職責：手動以真實 git／Claude Code 跑一次掃描，結果寫 `data/scans/last-run.json`；不在 `npm test` 中，但納入型別檢查。
- 依賴：Scan Service、Scan Adapters、Scan Importer、Code Review Registry、Target URL Validation。

### Test Support
- 位置：`test/helpers/createTestApp.ts`、`test/helpers/createTestDb.ts`、`test/fakes/fakeGitHubClient.ts`、`test/fakes/fakeLogger.ts`、`test/fixtures/security-agent/`
- 職責：記憶體 SQLite（經同一個 `ensureSchema`）、固定今天 `2026-12-14`、可設定回應並計次的假 GitHub client、收集事件的假 logger、`wrapRegistry` 注入錯誤；AWS 報告範例 JSON。
- 依賴：App Assembly、Database Layer、VulnRegistry、SeedData、SkeletonSync、Settings and Clock。
