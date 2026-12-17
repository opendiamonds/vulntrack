# 程式結構（Code Structure）

## 目錄組織

```
src/
  server.ts            啟動（Configuration）
  app.ts               組裝 Hono app（Configuration／Middleware）
  config.ts            程式內固定設定（Configuration）
  settings.ts          AppSettings、systemClock、fixedClock（Configuration）
  logger.ts            LogEvent → 繁中一行（Utility）
  dates.ts             YYYY-MM-DD 日曆日運算（Utility）
  contracts/           共用型別與 port 介面：app、domain、github、logger、notices、registry、result、settings、sources、sync、triage（Model）
  db/open.ts           開 SQLite 連線（Repository）
  db/ensureSchema.ts   依 schema 建表補欄位（Migration）
  db/schema/           Drizzle 表定義與 registeredTables（Model）
  registry/            VulnRegistry（Repository）
  triage/              TriageRules 純函式（Service）
  seed/                種子資料（Service）
  sources/             SourceCatalog（Model／Configuration）
  sync/                SkeletonSync（Service）
  github/              DemoGitHubClient（Adapter）
  web/layout.tsx       Layout、NoticeArea、renderErrorPage（Static/Asset 模板）
  web/paths.ts         rootPrefix（Utility）
  web/listQuery.ts     列表查詢參數 zod schema（Controller 輔助）
  web/routes/          list.tsx、sync.ts（Controller）
  securityAgent/       types、ports（Model）；targetUrl、report、mapping（Utility／Service）；importer、scanService（Service）；codeReviewRegistry（Repository，記憶體）；adapters（Adapter）
scripts/scan-once.ts   開發用 CLI
public/style.css       唯一樣式表（Static/Asset）
test/                  依 src 分資料夾的測試，另有 fakes/、helpers/、fixtures/（Test）
```

元件逐一說明見 `component-inventory.md`。

## 程式慣例

- **檔頭註解**：每個檔案以繁中 JSDoc 說明職責並標需求編號（FR／BR／NFR／AC／ADR）。
- **工廠函式 + 介面**：核心以 `createXxx(options): Interface` 回傳物件字面值（`createVulnRegistry`、`createSkeletonSync`、`createSettings`）；`src/securityAgent/` 改用 class（`ScanService`、`GitCloner`、`InMemory*`）。
- **路由模組**：`export function register(app: Hono, deps: AppDeps): void`，另匯出可單測的純函式（`syncRedirectUrl`、`noticeTone`）。
- **結果型別**：核心用 `Result<T, R>`（`reason`、`fields`）；`src/securityAgent/` 各自定義 `{ ok, error }` 或 `{ ok, reason }` 形狀。
- **列舉**：`as const` 陣列 + `(typeof x)[number]` 型別 + 中文對照表（`contracts/domain.ts`）。
- **跳脫**：JSX `{value}` 自動跳脫，不用 `raw()`；`html` 標籤只用於加 DOCTYPE。
- **匯入**：核心相對匯入不帶副檔名；`src/securityAgent/`、`scripts/` 帶 `.js`（`moduleResolution: Bundler` 兩者皆可）。
- **測試對應**：`test/<資料夾>/<模組>.test.ts` 一檔對一模組；HTTP 經 `test/helpers/createTestApp.ts`。

## Issue #18 新增檔案的自然落點（依既有慣例）

- `src/db/schema/socReports.ts` + 在 `src/db/schema/index.ts` 的 `registeredTables` 登記。
- `src/soc/inventory.ts`（純函式 `inventorySocReport`，Issue 指定）與解析模組。
- `src/web/routes/soc.tsx` 匯出 `register`，在 `src/app.ts` 加一行。
- `test/soc/`、`test/web/` 對應測試。
