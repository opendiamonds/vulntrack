# 元件清單（Component Inventory）

元件之間的呼叫關係圖見 `architecture.md`；外部套件見 `dependencies.md`。

### Server Bootstrap
- 位置：`src/server.ts`
- 職責：讀 `.env`、建設定與 GitHub client、開資料庫、建表、載入種子、組裝依賴、在 `127.0.0.1:3000` 監聽；任何一步失敗印繁中原因並以結束碼 1 結束；處理 SIGINT／SIGTERM。
- 相依：App Assembly、Database Layer、DemoGitHubClient、Logger、VulnRegistry、SeedData、Settings and Clock、SourceCatalog、SkeletonSync。

### App Assembly
- 位置：`src/app.ts`
- 職責：`createApp(deps)`；套用安全標頭、500 錯誤頁、註冊路由、提供 `public/` 靜態檔。
- 相依：Contracts、Web Layout、List Route、Sync Route。

### Contracts
- 位置：`src/contracts/`（`app`、`domain`、`github`、`logger`、`notices`、`registry`、`result`、`settings`、`sources`、`sync`、`triage`）
- 職責：領域列舉與中文對照、各元件介面、`Result` 型別與原因代碼、訊息代碼與文字、log 事件型別。
- 相依：無（只有型別匯入與少量純函式）。

### Database Layer
- 位置：`src/db/open.ts`、`src/db/ensureSchema.ts`、`src/db/schema/`
- 職責：開啟 SQLite（檔案時啟用 WAL、建立 `data/` 目錄；測試用 `:memory:`），啟動時依 Drizzle schema 建表或補欄位，全部在一個 transaction 中。
- 相依：Contracts；drizzle-orm、better-sqlite3。

### TriageRules
- 位置：`src/triage/triageRules.ts`
- 職責：計算優先級 P1～P4 或待分級，以及修補期限（3／14／60／180 天）。純函式。
- 相依：Contracts、`src/dates.ts`。

### VulnRegistry
- 位置：`src/registry/vulnRegistry.ts`
- 職責：漏洞資料表唯一讀寫元件；新增時驗證必填、日期、來源與初始狀態，並以 TriageRules 算好優先級與期限；列表排序；來源去重查詢。
- 相依：Contracts、Database Layer、TriageRules、`src/dates.ts`。

### SeedData
- 位置：`src/seed/seedData.ts`
- 職責：資料庫為空時寫入 10 筆虛構手動漏洞，發現日以今天往前推。
- 相依：VulnRegistry、`src/dates.ts`。

### SourceCatalog
- 位置：`src/sources/sourceCatalog.ts`
- 職責：三種來源（手動、Dependabot、AWS Security Agent）的顯示名稱、能否手動新增、匯入時缺哪些分級欄位。
- 相依：Contracts。

### SkeletonSync
- 位置：`src/sync/skeletonSync.ts`
- 職責：骨架版 GitHub 同步；未設定時不呼叫 client；讀取失敗不寫入；只匯入第一則 Dependabot 警示並去重。
- 相依：Contracts、Settings and Clock、DemoGitHubClient（經介面）、VulnRegistry、Logger。

### DemoGitHubClient
- 位置：`src/github/demoGitHubClient.ts`
- 職責：不連網的示範 `GitHubClient`，回傳 3 則虛構 Dependabot 警示；其他方法回固定值。
- 相依：Contracts。

### Settings and Clock
- 位置：`src/settings.ts`、`src/config.ts`
- 職責：判斷 GitHub 是否已設定（不保存 token）、AWS Security Agent 帳號名稱與是否為佔位值；系統 Clock 與測試用固定 Clock。
- 相依：Contracts、`src/dates.ts`。

### Logger
- 位置：`src/logger.ts`
- 職責：把固定欄位的 log 事件轉成一行繁中訊息輸出到終端機。
- 相依：Contracts。

### Web Layout
- 位置：`src/web/layout.tsx`、`src/web/paths.ts`
- 職責：共同版面（跳到主要內容、頁首、導覽、主體容器）、訊息區（成功／需要注意／錯誤）、500 錯誤頁、相對網址前綴。導覽目前只有一項「漏洞列表」，`NavItem = "list"`（`layout.tsx:18`、`:51-57`）決定哪一項帶 `aria-current="page"`。
- 相依：hono/jsx、hono/html。

### List Route
- 位置：`src/web/routes/list.tsx`、`src/web/listQuery.ts`
- 職責：`GET /` 漏洞列表；查詢參數驗證、訊息種類判斷、表格與空狀態渲染。
- 相依：Contracts、Web Layout、VulnRegistry、SourceCatalog、Settings and Clock；zod。

### Sync Route
- 位置：`src/web/routes/sync.ts`
- 職責：`POST /sync`；呼叫 GitHubSync，依結果 303 重導並帶訊息代碼。
- 相依：Contracts、SkeletonSync（經介面）。

### Stylesheet
- 位置：`public/style.css`
- 職責：全站樣式；色碼集中在 `:root`、優先級彩色標籤、訊息區三色、表格捲動卡片、焦點外框、640px 以下窄螢幕樣式；不載入外部字型或資源。
- 相依：無。

### Security Agent Module
- 位置：`src/securityAgent/`（`targetUrl`、`report`、`mapping`、`importer`、`scanService`、`codeReviewRegistry`、`ports`、`types`、`adapters`）
- 職責：AWS Security Agent 掃描的領域邏輯——目標 GitHub URL 白名單驗證、報告解析（zod，1 MB 上限）、finding 對應與去重、匯入為待分級漏洞並留掃描紀錄、單一併行與逾時的掃描流程；`adapters.ts` 以 `execFile` 參數陣列呼叫 git／Claude Code。importer 與 codeReviewRegistry 目前只有記憶體實作。
- 相依：自身的 ports；尚未註冊進 App Assembly／`AppDeps`，也未使用 `VulnRegistry` 介面型別。本次只略讀檔頭。

### Test Support
- 位置：`test/fakes/`、`test/helpers/`、`test/fixtures/`
- 職責：假 GitHub client（可設定回傳與記錄呼叫）、假 logger、記憶體資料庫、Security Agent 報告範例；`createTestApp(options)`（`test/helpers/createTestApp.ts:36-60`）組出固定日期（2026-12-14）測試 app，預設載入 10 筆種子，`seed: false` 得空資料庫，`wrapRegistry` 可替換登錄方法（例如 throw 以測 500）。
- 相依：App Assembly、Database Layer、VulnRegistry、SeedData、Settings and Clock、SourceCatalog、SkeletonSync。
