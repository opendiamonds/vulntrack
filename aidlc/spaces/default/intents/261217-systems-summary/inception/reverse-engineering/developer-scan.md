# Developer Code Scan：vulntrack（聚焦 Issue #15）

- 工作：`261217-systems-summary`（GitHub Issue #15「依受影響系統彙總未關閉漏洞」）
- 掃描廣度：聚焦掃描（focused），快照 paths 為 `src/`、`test/`
- 掃描日期：2026-12-17
- head_commit：`6b9bda61ba4c01e660b5e2eb2a3d3a0b5689e96c`
- 方式：只讀程式碼，未執行測試、建置或程式。

## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - `src/app.ts`
  - `src/server.ts`
  - `src/settings.ts`
  - `src/config.ts`
  - `src/dates.ts`
  - `src/logger.ts`
  - `src/contracts/`（`app.ts`、`domain.ts`、`registry.ts`、`result.ts`、`notices.ts`、`settings.ts`、`sources.ts`、`sync.ts`、`triage.ts`、`github.ts`、`logger.ts`）
  - `src/registry/vulnRegistry.ts`
  - `src/db/open.ts`
  - `src/db/schema/`（`index.ts`、`vulnerabilities.ts`）
  - `src/web/`（`layout.tsx`、`paths.ts`、`listQuery.ts`、`routes/list.tsx`、`routes/sync.ts`）
  - `src/sources/sourceCatalog.ts`
  - `src/triage/triageRules.ts`
  - `src/sync/skeletonSync.ts`
  - `test/helpers/`（`createTestApp.ts`、`createTestDb.ts`）
  - `test/fakes/fakeLogger.ts`
  - `test/web/`（`app.test.ts`、`layout.test.ts`、`paths.test.ts`、`security.test.ts`）
- **Skimmed only**:
  - `src/db/ensureSchema.ts`（只讀前 80 行：以 Drizzle schema 註冊清單建表／ADD COLUMN，不另寫 SQL 清單）
  - `src/seed/seedData.ts`（只看 10 筆種子資料的受影響系統、嚴重度、狀態）
  - `src/github/demoGitHubClient.ts`（只確認存在與角色）
  - `src/securityAgent/`（只讀各檔檔頭；這個模組尚未接進 `src/app.ts`／`src/server.ts`）
  - `test/registry/vulnRegistry.test.ts`（只看 describe／it 標題）
  - `test/securityAgent/`、`test/db/`、`test/seed/`、`test/sync/`、`test/triage/`、`test/fakes/fakeGitHubClient.ts`、`test/fixtures/`（只看檔案與測試數量）
  - 建置設定（範圍外，只為 Build System 一節讀取）：`package.json`、`tsconfig.json`、`vitest.config.ts`、`eslint.config.js`、`.nvmrc`；`public/style.css` 只 grep `.site-nav` 與 `aria-current` 樣式
- **Left out**:
  - `node_modules/`（依賴）
  - `data/`（`.gitignore` 忽略的資料庫與掃描暫存）
  - `coverage/`（`.gitignore`）
  - `docs/`、`scripts/`、`public/`（除上述 grep）、根目錄的 `vision.md`、`vision-slice2.md`、`README.md`：不在本次快照 paths 內
  - AI-DLC 自己的安裝與工作區：`.claude/`、`aidlc/`

### Packages Found
- `vulntrack` — 單一應用程式（非 monorepo）— TypeScript（ESM，`"type": "module"`）— 只在本機執行的漏洞管理網頁（Hono JSX 伺服器端渲染 + SQLite）

### Build System
- **Type**: npm + TypeScript 編譯器（只做型別檢查，`noEmit`）；`tsx` 直接執行 `src/server.ts`；Vitest 測試
- **Config Files**: `package.json`、`package-lock.json`、`tsconfig.json`（`moduleResolution: Bundler`、`jsx: react-jsx`、`jsxImportSource: hono/jsx`、strict + `noUncheckedIndexedAccess` + `noImplicitOverride` + `noFallthroughCasesInSwitch`；`include` 含 `src`、`test`、`scripts`、`*.config.ts`）、`vitest.config.ts`、`eslint.config.js`、`.nvmrc`（`24`）
- **Build Dependencies**: 單一套件，無套件間依賴。`npm run check` = typecheck → lint → format:check → test。

### APIs Discovered
- HTTP（Hono）— `src/web/routes/list.tsx` — `GET /`（漏洞列表，HTML）
- HTTP（Hono）— `src/web/routes/sync.ts` — `POST /sync`（303 重導回 `/?notice=…`；沒有 `GET /sync`，回 404）
- 靜態檔 — `src/app.ts:52` — `app.get("*", serveStatic({ root: public }))`，排在所有路由之後
- 全域 middleware — `src/app.ts:22-40` — `secureHeaders`（CSP：`script-src 'none'`、`style-src 'self'`、`form-action 'self'` 等）；`app.onError` 回 500 繁中錯誤頁並記 `app_error`
- 內部介面（ports）— `src/contracts/` — `VulnRegistry`（`create`、`list`、`isEmpty`、`existsBySourceKey`）、`GitHubClient`、`GitHubSync`、`SourceCatalog`、`TriageRules`、`AppSettings`／`Clock`、`Logger`
- 尚無 `GET /systems`；列表標題連到 `vulns/<id>`，但目前沒有詳細頁路由（U3 尚未實作）。

### Frameworks & Libraries
- hono — ^5.0.3 — 路由、JSX 伺服器端渲染、`secureHeaders`、`hono/route` 的 `routePath`
- @hono/node-server — ^2.1.12 — Node HTTP 伺服器與 `serveStatic`
- drizzle-orm — ^0.45.4 — SQLite 查詢產生器與 schema
- better-sqlite3 — ^13.2.0 — 同步 SQLite 驅動
- zod — ^4.6.7 — 查詢參數驗證（每欄 `.catch(undefined)`）
- vitest — ^5.1.2 — 測試
- typescript — ^6.0.3；tsx — ^4.23.16；eslint — ^10.17.0 + typescript-eslint ^8.75.0 + eslint-config-prettier；prettier — ^3.10.3
- 注意：`project.md` 列的 `@octokit/rest` 尚未在 `package.json` 中（U9 未合併；`src/server.ts:61` 用示範 client）。

### Test Coverage
- **Test Directories**: `test/web/`、`test/registry/`、`test/db/`、`test/seed/`、`test/sync/`、`test/triage/`、`test/securityAgent/`、`test/helpers/`、`test/fakes/`、`test/fixtures/`
- **Test Frameworks**: Vitest（`vitest.config.ts` 收 `src/**/*.test.ts(x)` 與 `test/**/*.test.ts(x)`，`environment: node`）
- **Coverage Config**: absent（未安裝覆蓋率工具，`team.md` 也不設門檻）
- 路由測試模式（新頁面應沿用）：
  - `createTestApp(options)`（`test/helpers/createTestApp.ts:36-60`）：記憶體 SQLite（經 `ensureSchema`）、`fixedClock("2026-12-14")`、假 GitHub client、假 logger，預設載入 10 筆種子；`seed: false` 可得空資料庫；`wrapRegistry` 可替換登錄方法（例如讓它 throw 以測 500）。
  - 每個測試檔以模組變數保存 `testApp`，`afterEach` 關閉 `db.$client`（`test/web/app.test.ts:6-16`）。
  - HTML 以字串／正規表示式斷言；`data-testid` 計數（`vuln-row`、`notice`、`sync-button`）。
  - 版面測試（`test/web/layout.test.ts:248-253`）以 regex 抽出 `<nav aria-label="主要導覽">` 並檢查 `href="./"` + `aria-current="page"`；`layout.test.ts:304-311` 斷言頁面不含 `href="/`、`action="/`、`src="/`（相對網址 FR9.1）。
  - 跳脫測試：以 `<script>`、`<b>` 標題／受影響系統確認輸出為 `&lt;…&gt;`（`app.test.ts:80-100`）。

### Code Quality Indicators
- **Linting**: ESLint flat config `eslint.config.js`（`no-explicit-any: error`、`no-unused-vars` 底線參數例外；忽略 `data/`、`docs/`、`aidlc/`、`.claude/`）；Prettier（`.prettierrc.json`）
- **CI/CD**: 無（刻意不建，關卡在本機 `npm run check`）
- **Documentation**: 每個檔案有繁中檔頭註解並標註需求／元件編號（C1～C15、BR、FR、NFR、ADR）；`contracts/` 型別有逐欄說明。整體命名清楚、函式短小、錯誤以 `Result` 回傳（`src/contracts/result.ts`），程式錯誤才 throw，由 `app.onError` 接住。

### Technical Debt Signals
- `src/registry/vulnRegistry.ts:109-122`：`list()` 忽略 `filters`、`page`、`today`（底線參數），一律回全部資料；沒有任何彙總／GROUP BY 查詢。
- `src/config.ts:10`：`TODO(Issue #23)` 等待 AWS Security Agent 正式帳號名稱（全 `src/`、`test/` 唯一 TODO；無 `eslint-disable`）。
- 相對匯入副檔名不一致：核心程式（`src/app.ts`、`src/web/*`、`src/contracts/*`、`src/registry/*`）一律不帶副檔名，`src/securityAgent/*` 帶 `.js`；`team.md` Code Style 寫「相對匯入帶 `.js`」。`moduleResolution: Bundler` 兩者都接受，型別檢查不會擋。
- `src/securityAgent/` 有完整領域模組與測試，但尚未註冊進 `createApp`／`AppDeps`（依 `team.md`，等骨架合併後才接 HTTP）。
- `src/web/routes/sync.ts:10-28` 與 `src/contracts/notices.ts:37` 的重導 `Location` 是從根目錄開始的 `/?notice=…`；頁面內的網址已改成相對網址（FR9.1），重導尚未（與本 Issue 無直接關係，記錄備查）。
- `src/web/routes/list.tsx:63` 連到 `vulns/<id>`，目前沒有對應路由（會落到 `serveStatic` → 404）。

## Handoff Summary
- **Intent-relevant finding**:
  - 新頁面的掛載點：`src/app.ts:49-50` 以 `registerX(app, deps)` 逐一註冊路由，`serveStatic` 在最後（`src/app.ts:52`）；檔頭（`src/app.ts:2-3`）約定後續 Unit 在 `src/web/routes/*.tsx` 匯出 `register(app, deps)` 並在這裡加一行。`GET /systems` 依此新增 `src/web/routes/systems.tsx`，不需改 `AppDeps`（`src/contracts/app.ts:17-26`，NFR7.4 只允許新增欄位）。
  - 導覽：`src/web/layout.tsx:18` 的 `export type NavItem = "list";` 是唯一可標示「目前頁面」的型別，導覽只有一個 `<li>`（`layout.tsx:51-57`），`aria-current={current === "list" ? "page" : undefined}`。加「受影響系統」要擴充 `NavItem`（例如 `"systems"`）並加一個 `<li>`，網址用 `${prefix}systems`。`rootPrefix("/systems")` 回 `./`（`src/web/paths.ts:13-17`），所以連結會是 `./systems`；`layout.test.ts:304-311` 會擋下 `href="/…"`。
  - 資料存取：`VulnRegistry` 是唯一讀寫漏洞表的元件（`src/contracts/registry.ts:2`、ADR-002），現有方法沒有彙總能力（`list()` 忽略篩選、回全部列）。彙總應在 `VulnRegistry` 介面新增方法（Drizzle `groupBy` + `count`，不拼 SQL 字串），而不是在路由直接查 `deps.db`。`createTestApp` 的 `wrapRegistry` 會以展開（`...registry`）包裝，新方法會自動帶入。
  - 欄位語意：`affectedSystem` 是必填、`trim()` 後存的自由文字（`vulnRegistry.ts:52`），沒有正規化（大小寫、全半形）；Dependabot 匯入寫成 `${packageName}（${manifestPath}）`（`src/sync/skeletonSync.ts:38`），每個套件會各自成為一個「系統」。`priority` 為 `"P1"|"P2"|"P3"|"P4"|null`，`null` 即待分級（`src/contracts/domain.ts:16-18`）；`status` 為 `new`、`in_progress`、`fixed`、`closed`、`risk_accepted`（`domain.ts:20-21`），中文名稱在 `vulnStatusLabels`。資料表已有 `priority`、`status` 索引，`affected_system` 沒有索引（`src/db/schema/vulnerabilities.ts:35-42`）。
  - 種子資料 10 筆、10 個不同的受影響系統，狀態只有 `new`／`in_progress`（`src/seed/seedData.ts`），預設測試資料下每個系統各 1 筆；要測到「同系統多筆」與「已關閉不計入」需在測試中以 `seed: false` 自行 `registry.create`（狀態只能是 `new`，種子才可 `in_progress`，見 `vulnRegistry.ts:30-37`）。
  - 畫面慣例：`Layout` + `renderDocument`、`card table-scroll` 包 `<table>`、`<th scope="col">`、`data-testid`、空狀態 `<p class="empty-state">`、優先級 class `priority priority-p1`…`priority-untriaged`（`src/web/routes/list.tsx:56-60、95-121`）；文字一律 `{value}` 跳脫，不用 `raw()`、inline style 或 script（CSP）。
- **Risks / follow-up**:
  - 「未關閉」的定義在 `src/`、`test/` 中沒有任何程式定義（沒有 open／closed 狀態集合）。`fixed`（已修復）、`risk_accepted`（接受風險）是否算「未關閉」需要在需求階段明確決定，並建議在 `src/contracts/domain.ts` 定一個唯一的狀態集合常數；`domain.ts:4` 註明改 `VulnStatus` 相關列舉需經 Dev 2 同意（新增常數不改列舉值，但仍建議告知）。
  - 系統名稱的分組規則（完全相同字串 vs. 大小寫／空白正規化）與排序（依名稱、依未關閉數、或依 P1 數）在程式中無既有慣例，需在需求中決定；名稱是外部輸入，畫面必須跳脫輸出（已有 `<b>系統</b>` 跳脫測試可比照）。
  - 改 `NavItem` 與導覽會影響每一頁（`Layout` 也用於 `renderErrorPage`，`layout.tsx:102-111`）；`layout.test.ts:252` 的 regex 只抽第一個 `<nav>` 內容並找含 `aria-current="page"` 的「漏洞列表」連結，加第二個連結時需確認 `/` 頁上只有「漏洞列表」帶 `aria-current`、`/systems` 頁上只有「受影響系統」帶。
  - `VulnRegistry` 介面新增方法屬於 `contracts/` 變更（C7），所有實作與測試替身（目前只有 `createVulnRegistry` 與 `wrapRegistry` 展開）需同步；`src/securityAgent/` 未使用 `VulnRegistry` 介面型別的實作，不受影響。
  - 相對匯入副檔名的不一致（見 Technical Debt Signals）：新檔案應依周邊核心檔案（不帶 `.js`）或依 `team.md`（帶 `.js`）擇一，建議在 Code Generation 計畫中明定。
