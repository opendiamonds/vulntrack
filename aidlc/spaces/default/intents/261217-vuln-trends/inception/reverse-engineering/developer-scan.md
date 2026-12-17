# 開發者程式掃描交接（Focused scan，Issue #19 漏洞趨勢分析頁）

## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - `src/web/`（`layout.tsx`、`listQuery.ts`、`paths.ts`、`routes/list.tsx`、`routes/sync.ts`）
  - `src/registry/`（`vulnRegistry.ts`）
  - `src/contracts/`（全部 11 個檔案）
  - `src/dates.ts`
  - `src/app.ts`
  - `test/web/`（`app.test.ts`、`layout.test.ts`、`paths.test.ts`、`security.test.ts`）
  - `test/helpers/`（`createTestApp.ts`、`createTestDb.ts`）
- **Skimmed only**（只以 grep 查一兩個符號，未讀全文）：
  - `src/settings.ts`（`fixedClock`、系統 Clock 的 `today`）
  - `src/sources/sourceCatalog.ts`（三種來源的 `label`）
- **Left out**：無（本次範圍內沒有建置輸出或相依套件資料夾）。範圍外的資料夾未開啟。

元件清單（名稱與 `component-inventory.md` 標題一致）：App Assembly、Contracts、VulnRegistry、Web Layout、List Route、Sync Route、Dates、Test Support。

### Packages Found
- vulntrack — 單一 npm 套件 — TypeScript（ESM）— 本機漏洞管理網頁（本次未重讀 `package.json`，沿用既有 codekb）。

### Build System
- **Type**：npm＋`tsx`，不編譯；`tsc --noEmit` 型別檢查。
- **Config Files**：本次範圍外，沿用 `technology-stack.md`。
- **Build Dependencies**：單一套件，無內部套件相依。

### APIs Discovered
- HTTP（Hono SSR）— `src/web/routes/` — 2 條：`GET /`（`list.tsx:78`）、`POST /sync`（`sync.ts:32`）；另有 `app.get("*", serveStatic)`（`app.ts:52`）。
- 內部介面 — `src/contracts/` — `VulnRegistry`（4 方法）、`Clock.today()`、`SourceCatalog`（4 方法）等。

### Frameworks & Libraries
- hono（JSX、`secureHeaders`、`routePath`、`html`）— 版本見 `dependencies.md` — SSR 與路由。
- zod — 查詢參數驗證（`listQuery.ts`）。
- drizzle-orm — `vulnRegistry.ts` 的查詢。

### Test Coverage
- **Test Directories**：`test/web/`、`test/helpers/`（本次範圍）。
- **Test Frameworks**：Vitest；HTTP 以 `app.request()`。
- **Coverage Config**：absent。

### Code Quality Indicators
- **Linting**：沿用既有 codekb（ESLint flat config、Prettier）。
- **CI/CD**：無。
- **Documentation**：每個檔案開頭都有繁中註解與需求編號。

### Technical Debt Signals
- `NavItem` 只有 `"list"`（`src/web/layout.tsx:18`），導覽 `<ul>` 只有一個 `<li>`（`:52-56`）。
- `VulnRegistry.list()` 忽略 `filters`、`page`、`today` 三個參數（`src/registry/vulnRegistry.ts:109`）。
- `StatusChange` 只有型別、沒有資料表（`src/contracts/domain.ts:78-90`），沒有「關閉日」欄位。
- `createTestApp` 的「今天」寫死為 `2026-12-14`，`TestAppOptions` 沒有覆寫選項（`test/helpers/createTestApp.ts:15`、`:38`）。

## Handoff Summary
- **Intent-relevant finding**：
  1. 新路由的掛法：在 `src/web/routes/` 新增檔案並匯出 `register(app: Hono, deps: AppDeps)`，於 `src/app.ts:49-50` 後加一行呼叫，必須在 `app.get("*", serveStatic)`（`:52`）之前。
  2. 導覽：`NavItem` 型別（`layout.tsx:18`）需加 `"trends"`，並在 `<ul>` 加 `<a href={`${prefix}trends`} aria-current=...>漏洞趨勢</a>`；`rootPrefix("/trends")` 為 `./`（`paths.ts:13-17`），連結寫 `./trends`。`layout.test.ts:38` 只檢查「漏洞列表」，加項不會打壞它。
  3. 資料來源：`deps.registry.list({ untriaged: false }, 1, deps.clock.today())` 回傳全部 `Vulnerability`（不篩選、不分頁），每筆有 `discoveredOn`（IsoDate）、`severity`（`Severity | null`）、`source`（`manual | dependabot | aws_security_agent`）、`status`（`new | in_progress | fixed | closed | risk_accepted`）。嚴重度標籤用 `severityLabels`，來源標籤用 `deps.sources.getSource(code)?.label`（手動／Dependabot／AWS Security Agent）。
  4. 日期：`src/dates.ts` 有 `isIsoDate`、`addDays`、`compareDates`（皆以 UTC 日曆日計算），沒有「星期幾」或「週起始日」函式；週區段需在 `trends.ts` 或 `dates.ts` 新增。測試的今天 `2026-12-14` 是星期一。
  5. 查詢參數：`listQuery.ts` 的作法是 zod 每個欄位 `.optional().catch(undefined)`，不合法只忽略、不回錯誤；`weeks` 可照此寫成 `z.enum(["4","12","26"])` 並在不合法或缺少時用 12。
  6. 畫面限制：CSP 為 `script-src 'none'`、`style-src 'self'`（`app.ts:22-40`），所以不只不能用 JS，也不能用 inline `style` 屬性畫長條；若要視覺化只能用 `public/style.css` 的 class 或 `<meter>`／`<progress>` 等原生元素。文字一律 `{value}` 輸出，不用 `raw()`。
- **Risks / follow-up**：
  - 「至今仍未關閉」的定義未定：目前只能依「今天的狀態」判斷，沒有歷史（無 StatusChange 表、無關閉日）。`fixed`、`risk_accepted` 算不算「已關閉」需由需求釐清。
  - 週區段的切法未定：以星期一為週起始的日曆週，或以今天往回每 7 天一段；最後一段是否含今天。
  - 嚴重度為 null 時的顯示：列表頁用「—」，優先級 null 用「待分級」；Issue 指定「未定」，與既有用詞不同，需確認。
  - 發現日晚於今天的資料不會存在（`vulnRegistry.ts:62` 擋下），但早於第一段的資料要排除在各段之外。
  - `createTestApp` 不能改「今天」；路由測試用 `2026-12-14`，純函式測試直接傳 `today` 參數即可。
