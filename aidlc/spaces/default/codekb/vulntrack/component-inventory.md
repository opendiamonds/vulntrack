# Component Inventory — VulnTrack

每個元件列出位置、職責與依賴。標題名稱即 `reverse-engineering-timestamp.md` 的 `components`。

### Server Bootstrap
- **位置**：`src/server.ts`
- **職責**：讀 `.env`（不存在視為未設定）→ 建立設定、示範 GitHub client、logger、clock → 開資料庫 → `ensureSchema` → 空資料庫時種子 → 組裝掃描依賴並標記中斷的掃描 → `createApp` → 只監聽 `127.0.0.1:3000`；每步失敗印繁中原因並以結束碼 1 結束；處理 `EADDRINUSE`、SIGINT／SIGTERM。
- **依賴**：App Assembly、Database Layer、Settings and Clock、DemoGitHubClient、Logger、VulnRegistry、SeedData、SourceCatalog、SkeletonSync、Scan Web。

### App Assembly
- **位置**：`src/app.ts`
- **職責**：`createApp(deps)`：全站 `secureHeaders`（CSP 等）、`onError` 回 500 一般錯誤頁、依固定順序註冊 list → sync → scans → detail → vulnNotFound → serveStatic。
- **依賴**：Contracts（`AppDeps`）、List Route、Sync Route、Scan Web、Detail Route、Vuln Not Found Route、Web Layout。

### Contracts
- **位置**：`src/contracts/`（`app`、`domain`、`github`、`logger`、`notices`、`registry`、`result`、`settings`、`sources`、`statusWorkflow`、`sync`、`triage`）
- **職責**：所有元件的介面、列舉（`severities`、`triStates`、`priorities`、`vulnStatuses`、`sourceCodes`）、中文標籤、`Result` 工具、原因代碼、notice 網址與訊息。
- **依賴**：無執行期依賴（`app.ts` 參照 better-sqlite3／drizzle 型別與 `ScanWebDeps` 型別）。

### Database Layer
- **位置**：`src/db/open.ts`、`src/db/ensureSchema.ts`、`src/db/schema/index.ts`、`src/db/schema/vulnerabilities.ts`
- **職責**：開 SQLite（建 `data/`、`foreign_keys = ON`、檔案時 WAL）；依註冊表清單在單一交易中建表、ADD COLUMN、CREATE INDEX IF NOT EXISTS，無法安全補上的欄位丟 `SchemaUpgradeError`；定義 `vulnerabilities` 表。
- **依賴**：drizzle-orm、better-sqlite3、Contracts；註冊清單另引用 Scan Store 的表。

### VulnRegistry
- **位置**：`src/registry/vulnRegistry.ts`
- **職責**：唯一讀寫 `vulnerabilities` 表（ADR-002）：`create`（驗證 + 重算優先級與期限）、`list`、`isEmpty`、`existsBySourceKey`、`getById`。沒有更新方法。
- **依賴**：Database Layer、TriageRules、SourceCatalog（注入）、`dates.ts`、Contracts。

### TriageRules
- **位置**：`src/triage/triageRules.ts`、`src/triage/triageMessages.ts`
- **職責**：純函式：`computePriority`、`missingTriageFields`、`computeDueDate`、`isOverdue`、`dueDays`；繁中欄位名與「缺：…」格式化。
- **依賴**：`dates.ts`、Contracts。

### StatusWorkflow
- **位置**：`src/status/statusWorkflow.ts`、`src/status/statusWorkflowMessages.ts`
- **職責**：純函式：`checkTransition`（7 組人可做的轉換、同步只能改成已修復、收集全部違反與欄位）、`listAllowedTargets`；代碼 → 繁中訊息。目前沒有路由使用。
- **依賴**：TriageRules（`missingTriageFields`）、Contracts。

### SourceCatalog
- **位置**：`src/sources/sourceCatalog.ts`
- **職責**：三種來源（手動、Dependabot、AWS Security Agent）的標籤、是否可手動新增、匯入時缺的分級欄位。
- **依賴**：Contracts。

### SeedData
- **位置**：`src/seed/seedData.ts`
- **職責**：空資料庫時以 origin `seed` 寫入 10 筆虛構漏洞，發現日以「今天 − 天數」計算；任何失敗 throw。
- **依賴**：VulnRegistry（介面）、`dates.ts`。

### SkeletonSync
- **位置**：`src/sync/skeletonSync.ts`
- **職責**：`GitHubSync` 的 U1 版本：檢查設定 → 取 Dependabot 警示 → 只匯入第一則（未匯入過）為待分級漏洞；`mapDependabotAlert`。U10 會取代。
- **依賴**：Settings and Clock、GitHubClient、VulnRegistry、Logger、Contracts。

### DemoGitHubClient
- **位置**：`src/github/demoGitHubClient.ts`
- **職責**：不連網的示範 `GitHubClient`：三則虛構 Dependabot 警示，其餘方法回空結果。U9 改用 Octokit。
- **依賴**：Contracts。

### Settings and Clock
- **位置**：`src/settings.ts`、`src/config.ts`、`src/dates.ts`
- **職責**：`createSettings`（只保存「是否已設定」與 repo，不保存 token）、`systemClock`、`fixedClock`；AWS Security Agent 帳號佔位值；日曆日運算 `isIsoDate`、`addDays`、`compareDates`、`localDateOf`。
- **依賴**：Contracts。

### Logger
- **位置**：`src/logger.ts`
- **職責**：把固定欄位的 `LogEvent` 轉成一行繁中訊息；error 印到 stderr。
- **依賴**：Contracts。

### Web Layout
- **位置**：`src/web/layout.tsx`、`src/web/paths.ts`、`src/web/notFoundPage.tsx`、`src/web/externalLink.tsx`、`src/web/vulnId.ts`、`src/web/listQuery.ts`
- **職責**：共同版面（頁首、導覽 `list`／`scans`、跳到主要內容）、`NoticeArea`（success／warning／error）、錯誤頁、404 頁、相對網址前綴、安全外部連結、`:id` 解析、列表查詢參數 zod schema。
- **依賴**：hono/jsx、hono/html、zod、Contracts。

### List Route
- **位置**：`src/web/routes/list.tsx`
- **職責**：`GET /`：解析 notice 查詢、列出全部漏洞（標題截斷 80 字、待分級缺值欄位）、同步按鈕、訊息區。
- **依賴**：Web Layout、VulnRegistry、SourceCatalog、TriageRules、Contracts（notices）。

### Detail Route
- **位置**：`src/web/routes/detail.tsx`
- **職責**：`GET /vulns/:id`：基本資料、待分級提示、期限說明、Issue 區塊、狀態紀錄；預留 U5 逾期標籤、U6 狀態表單、U7 編輯按鈕、U13 Issue 按鈕的位置。
- **依賴**：Web Layout、VulnRegistry、SourceCatalog、TriageRules（`dueDays`）。

### Sync Route
- **位置**：`src/web/routes/sync.ts`
- **職責**：`POST /sync` → `deps.sync.run(today)` → `syncRedirectUrl` 303 重導。
- **依賴**：SkeletonSync（經 `AppDeps.sync`）、Contracts（notices）。

### Vuln Not Found Route
- **位置**：`src/web/routes/vulnNotFound.tsx`
- **職責**：`ALL /vulns/:id/*` 萬用 404；必須在所有 `/vulns/:id` 路由之後註冊。
- **依賴**：Web Layout（`renderNotFoundPage`）。

### Security Agent Scan Domain
- **位置**：`src/securityAgent/types.ts`、`ports.ts`、`targetUrl.ts`、`report.ts`、`mapping.ts`、`importer.ts`、`codeReviewRegistry.ts`、`scanService.ts`
- **職責**：GitHub URL 白名單驗證、報告解析（1 MB、JSON、zod）、finding → 待分級候選與去重、匯入流程、掃描流程協調（同時只跑一個、60 分鐘逾時、失敗分類），記憶體版 store 與 code review 對應。
- **依賴**：zod、`node:crypto`；ports 由 Security Agent Adapters 或測試假實作提供。

### Security Agent Adapters
- **位置**：`src/securityAgent/adapters.ts`
- **職責**：`GitCloner`、`FsScanWorkspace`（`data/scans/`）、`ClaudeCodeRunner`（execFile `claude -p`，清除 token、限制工具、移除 repo 內不受信任的 agent 檔、寫 plugin 設定）。
- **依賴**：`node:child_process`、`node:fs/promises`、Security Agent Scan Domain。

### Scan Store
- **位置**：`src/securityAgent/drizzle/schema.ts`、`src/securityAgent/drizzle/scanStore.ts`
- **職責**：`scans`、`scan_vulnerabilities` 表；`DrizzleScanStore` 實作 `ScanImportStore` 與 `ScanQueries`，在單一交易中經 VulnRegistry 寫入漏洞與對應列，失敗時紀錄改為 failed（other）。
- **依賴**：Database Layer、VulnRegistry、Settings and Clock、Security Agent Scan Domain。

### Scan Web
- **位置**：`src/securityAgent/web/routes.tsx`、`web/deps.ts`、`web/createScanWebDeps.ts`
- **職責**：`GET /scans`、`POST /scans/upload`、`GET /scans/:id`；組裝停用狀態的 `ScanService` 與 store；`listSystems` 取現有受影響系統。
- **依賴**：Web Layout、Scan Store、Security Agent Scan Domain、Security Agent Adapters、VulnRegistry、Logger。

### Scan Once Script
- **位置**：`scripts/scan-once.ts`
- **職責**：開發用：以真實 git 與 Claude Code 跑一次掃描，結果寫 `data/scans/last-run.json`；不在 `npm test`。
- **依賴**：Security Agent Scan Domain、Security Agent Adapters。

### Stylesheet
- **位置**：`public/style.css`（約 495 行）
- **職責**：版面、頁首、卡片、按鈕、訊息區三種色、列表表格、優先級標籤、詳細頁描述清單、窄螢幕規則。尚無表單欄位（input／select／label）樣式。
- **依賴**：無（`serveStatic` 提供）。

### Test Support
- **位置**：`test/helpers/createTestApp.ts`、`test/helpers/createTestDb.ts`、`test/fakes/fakeGitHubClient.ts`、`test/fakes/fakeLogger.ts`、`test/fixtures/security-agent/`
- **職責**：記憶體 SQLite（經 `ensureSchema`）、固定日期 `2026-12-14`、假 GitHub client（可設定回應、記錄呼叫次數）、收集事件的假 logger、可包裝 registry、掃描編號產生器；`createTestApp()` 回傳 `{ app, deps, db, client, logger, scanWeb }`。
- **依賴**：App Assembly 與所有主線元件。
