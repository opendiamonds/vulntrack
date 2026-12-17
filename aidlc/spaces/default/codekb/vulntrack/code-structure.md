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
  web/layout.tsx       Layout、NoticeArea、renderErrorPage、全站 renderNotFoundPage、renderDocument（Static/Asset 模板）
  web/components.tsx   NavItem、navEntries、SiteNav、PriorityBadge、Button（純渲染元件）
  web/notFoundPage.tsx 「找不到這筆漏洞」頁
  web/paths.ts         rootPrefix（Utility）
  web/vulnId.ts、web/externalLink.tsx、web/listQuery.ts、web/trendsQuery.ts   網址 id 解析、安全外部連結、列表／趨勢查詢參數（Utility）
  web/routes/          list、sync、systems、soc、trends、detail、vulnNotFound（Controller）
  analytics/           趨勢計算純函式（本次未開）
  analysisAgent/       types、ports（Model）；prompt（Utility，純函式）；service（Service）；memoryStore（Repository，記憶體）；claudeCodeRunner（Adapter）
  analysisAgent/web/   createAnalysisAgentWeb（組裝，含 AnalysisAgentWebDeps 型別）、routes.tsx（Controller）
  securityAgent/       types、ports（Model）；targetUrl、report、mapping（Utility／Service）；importer、scanService（Service）；codeReviewRegistry（Repository，記憶體）；adapters（Adapter）
  securityAgent/drizzle/   schema（scans、scan_vulnerabilities）、DrizzleScanStore（Repository）
  securityAgent/web/   deps（ScanWebDeps）、createScanWebDeps（組裝）、routes.tsx（Controller）
scripts/scan-once.ts   開發用 CLI
public/style.css       唯一樣式表，也是 public/ 唯一的檔案（Static/Asset）
test/                  依 src 分資料夾的測試，另有 fakes/、helpers/、fixtures/（Test）
```

元件逐一說明見 `component-inventory.md`。

## 程式慣例

- **檔頭註解**：每個檔案以繁中 JSDoc 說明職責並標需求編號（FR／BR／NFR／AC／ADR）。
- **工廠函式 + 介面**：核心以 `createXxx(options): Interface` 回傳物件字面值（`createVulnRegistry`、`createSkeletonSync`、`createSettings`）；`src/securityAgent/` 用 class（`ScanService`、`GitCloner`、`ClaudeCodeRunner`、`DrizzleScanStore`、`InMemory*`），選項物件注入 `now`、`newId`、`timeoutMs`、`log`。
- **功能模組自帶網頁層**：`<模組>/web/deps.ts` 定義放進 `AppDeps` 的窄介面，`create<Xxx>Web()` 組裝並回 `{ deps, store }`，`routes.tsx` 匯出 `register`。`src/analysisAgent/` 是函式工廠版本：`createAnalysisAgentWeb()` 直接回 `{ enabled, service, store }`，型別與組裝放在同一檔，沒有 `deps.ts`；核心用 `createXxx` 工廠（`createAnalysisAgentService`、`createMemoryAgentQuestionStore`、`createClaudeCodeAnalysisRunner`、`createFsAgentWorkspace`），選項物件注入 `now`、`newId`、`timeoutMs`、`exec`。
- **路由模組內的固定文字**：`agentTexts`、`failureMessages`、`statusLabels` 等 `as const`／`Readonly<Record<…>>` 表，測試直接匯入比對；`data-testid` 一律 kebab-case（`agent-form`、`agent-item`、`agent-answer`…）。
- **路由模組**：`export function register(app: Hono, deps: AppDeps): void`，另匯出可單測的純函式（`syncRedirectUrl`、`noticeTone`、`formatDateTime`）。
- **頁面**：`renderDocument(<Layout title requestPath current>…</Layout>)`；狀態對照表 `Readonly<Record<Status, string>>`；錯誤以 `NoticeArea`（`tone` 為 success／warning／error）。
- **結果型別**：核心用 `Result<T, R>`（`reason`、`fields`）；`src/securityAgent/` 各自定義 `{ ok, error }` 或 `{ ok, reason }` 形狀。
- **列舉**：`as const` 陣列 + `(typeof x)[number]` 型別 + 中文對照表（`contracts/domain.ts`）。
- **跳脫**：JSX `{value}` 自動跳脫，不用 `raw()`；`html` 標籤只用於加 DOCTYPE。
- **匯入**：核心與 `src/securityAgent/web/`、`drizzle/` 相對匯入不帶副檔名；`src/securityAgent/` 其餘模組與 `scripts/` 帶 `.js`（`moduleResolution: Bundler` 兩者皆可；team.md 要求帶 `.js`）。
- **測試對應**：`test/<資料夾>/<模組>.test.ts` 一檔對一模組；HTTP 經 `test/helpers/createTestApp.ts`。

## Issue #49 會碰到的檔案（依既有慣例）

- 前端：新增 `public/agent-chat.js`（`public/` 第一個 JS 檔，經既有 `serveStatic` 提供）；`public/style.css` 的 agent 區段改為聊天樣式。
- 伺服器：`src/analysisAgent/web/routes.tsx`（頁面標記、JSON 端點、script 標籤）、`src/analysisAgent/types.ts`／`ports.ts`／`memoryStore.ts`／`service.ts`／`prompt.ts`（對話與輪次、依 id 讀取、提示詞帶前幾輪）。
- 共用：`src/app.ts`（CSP `scriptSrc`）、可能 `src/web/layout.tsx`（若要由 `Layout` 輸出 script）、`eslint.config.js`（`public/` 的 browser globals）。
- 測試：`test/analysisAgent/`、`test/fakes/fakeAnalysisRunner.ts`、`test/helpers/createTestApp.ts`，以及斷言 `script-src 'none'` 的 `test/web/security.test.ts`、`test/web/trends.test.ts`。風險見 `code-quality-assessment.md`「與 Issue #49 相關的風險」。
