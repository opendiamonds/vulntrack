# 程式結構（Code Structure）

## 目錄組織

```
src/
  server.ts            啟動與組裝 AppDeps（Configuration）
  app.ts               組裝 Hono app、路由註冊順序、onError、notFound（Configuration／Middleware）
  config.ts            程式內固定設定（Configuration）
  settings.ts          AppSettings、systemClock、fixedClock（Configuration）
  logger.ts            LogEvent → 繁中一行（Utility）
  dates.ts             YYYY-MM-DD 日曆日運算（Utility）
  contracts/           共用型別與 port 介面：app、domain、github、logger、notices、registry、result、settings、soc、sources、statusWorkflow、sync、triage（Model）
  db/                  開連線、ensureSchema、Drizzle 表定義（Repository／Migration）
  registry/            VulnRegistry、systemSummary 排序（Repository／Service）
  triage/、status/     TriageRules、StatusWorkflow 純函式（Service）
  soc/                 SOC 通報解析、盤點、store（Service／Repository）
  seed/、sources/、sync/、github/   種子、來源目錄、骨架同步、示範 client
  web/layout.tsx       Layout、NavItem、NoticeArea、renderErrorPage、全站 renderNotFoundPage（Static/Asset 模板）
  web/notFoundPage.tsx 「找不到這筆漏洞」頁
  web/paths.ts         rootPrefix（Utility）
  web/vulnId.ts、web/externalLink.tsx、web/listQuery.ts   網址 id 解析、安全外部連結、列表查詢參數（Utility）
  web/routes/          list、sync、systems、soc、detail、vulnNotFound（Controller）
  securityAgent/       types、ports（Model）；targetUrl、report、mapping（Utility／Service）；importer、scanService（Service）；codeReviewRegistry（Repository，記憶體）；adapters（Adapter）
  securityAgent/drizzle/   schema（scans、scan_vulnerabilities）、DrizzleScanStore（Repository）
  securityAgent/web/   deps（ScanWebDeps）、createScanWebDeps（組裝）、routes.tsx（Controller）
scripts/scan-once.ts   開發用 CLI
public/style.css       唯一樣式表（Static/Asset）
test/                  依 src 分資料夾的測試，另有 fakes/、helpers/、fixtures/（Test）
```

元件逐一說明見 `component-inventory.md`。

## 程式慣例

- **檔頭註解**：每個檔案以繁中 JSDoc 說明職責並標需求編號（FR／BR／NFR／AC／ADR）。
- **工廠函式 + 介面**：核心以 `createXxx(options): Interface` 回傳物件字面值（`createVulnRegistry`、`createSkeletonSync`、`createSettings`）；`src/securityAgent/` 用 class（`ScanService`、`GitCloner`、`ClaudeCodeRunner`、`DrizzleScanStore`、`InMemory*`），選項物件注入 `now`、`newId`、`timeoutMs`、`log`。
- **功能模組自帶網頁層**：`<模組>/web/deps.ts` 定義放進 `AppDeps` 的窄介面，`create<Xxx>Web()` 組裝並回 `{ deps, store }`，`routes.tsx` 匯出 `register`。
- **路由模組**：`export function register(app: Hono, deps: AppDeps): void`，另匯出可單測的純函式（`syncRedirectUrl`、`noticeTone`、`formatDateTime`）。
- **頁面**：`renderDocument(<Layout title requestPath current>…</Layout>)`；狀態對照表 `Readonly<Record<Status, string>>`；錯誤以 `NoticeArea`（`tone` 為 success／warning／error）。
- **結果型別**：核心用 `Result<T, R>`（`reason`、`fields`）；`src/securityAgent/` 各自定義 `{ ok, error }` 或 `{ ok, reason }` 形狀。
- **列舉**：`as const` 陣列 + `(typeof x)[number]` 型別 + 中文對照表（`contracts/domain.ts`）。
- **跳脫**：JSX `{value}` 自動跳脫，不用 `raw()`；`html` 標籤只用於加 DOCTYPE。
- **匯入**：核心與 `src/securityAgent/web/`、`drizzle/` 相對匯入不帶副檔名；`src/securityAgent/` 其餘模組與 `scripts/` 帶 `.js`（`moduleResolution: Bundler` 兩者皆可；team.md 要求帶 `.js`）。
- **測試對應**：`test/<資料夾>/<模組>.test.ts` 一檔對一模組；HTTP 經 `test/helpers/createTestApp.ts`。

## Issue #20 新增檔案的自然落點（依既有慣例）

- `src/analysisAgent/`：port 與型別、`ClaudeCodeAnalysisRunner`（adapter）、快照組成（純函式）、服務（背景、單一執行、逾時）、記憶體問答 store。
- `src/analysisAgent/web/`：`deps.ts`、組裝函式、`routes.tsx`（`GET /agent`、`POST /agent/questions`），比照 `src/securityAgent/web/`。
- 接線：`src/contracts/app.ts`（`AppDeps` 新欄位）、`src/app.ts`（一行 `register`）、`src/server.ts`（讀 `ANALYSIS_AGENT_ENABLED`）、`src/web/layout.tsx`（`NavItem` 與 `<li>`）、`src/contracts/logger.ts` + `src/logger.ts`（新事件）、`test/helpers/createTestApp.ts`。
- 測試：`test/analysisAgent/`（含 `web/`）。
