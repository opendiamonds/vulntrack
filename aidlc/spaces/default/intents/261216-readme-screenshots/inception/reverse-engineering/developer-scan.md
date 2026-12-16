# Developer Code Scan — vulntrack（full rescan）

- Repo：`vulntrack`（workspace 根目錄 `/workshop/vulntrack`，單一 repo，未註冊）
- Intent：`261216-readme-screenshots`（express／Minimal）
- Snapshot head_commit：`82f907411b4e427eee4a90a44aa058ae8c532a2d`（Run Record 用）
- 掃描日期：2026-12-16
- 以工作目錄為準：`unit/ui-style` 分支有未提交的版面改版（`public/style.css`、`src/app.ts`、`src/web/layout.tsx`、`src/web/routes/list.tsx` 已修改；`src/web/paths.ts`、`test/web/layout.test.ts`、`test/web/paths.test.ts` 尚未追蹤）。以下內容都依工作目錄現況描述。
- 只讀程式碼，未執行測試、建置或程式；未開啟 `.env`。

## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - `package.json`
  - `tsconfig.json`
  - `vitest.config.ts`
  - `eslint.config.js`
  - `.prettierrc.json`
  - `.prettierignore`
  - `.nvmrc`
  - `.env.example`
  - `.gitignore`（只看 `# VulnTrack` 段；AI-DLC 標記段不算）
  - `CLAUDE.md`（專案協作說明）
  - `vision.md`
  - `vision-slice2.md`
  - `docs/architecture-overview.md`
  - `src/`（全部 33 個檔案：`app.ts`、`server.ts`、`config.ts`、`settings.ts`、`dates.ts`、`logger.ts`、`contracts/`、`db/`、`github/`、`registry/`、`seed/`、`sources/`、`sync/`、`triage/`、`web/`）
  - `test/`（全部 13 個檔案：`fakes/`、`helpers/` 全文；各 `*.test.ts` 讀過案例清單與重點斷言）
- **Skimmed only**:
  - `public/style.css`（讀了 `:root` 色票、基礎樣式與全部選擇器清單、`@media (max-width: 640px)`；沒有逐條核對每條規則的數值）
  - `docs/po-report.md`、`docs/team-plan.md`、`docs/team-roles.md`（工作坊分工、報告稿與 Issue 清單；只取與產品說明有關的事實。內含成員個資，不應原文抄進 README）
- **Left out**:
  - `node_modules/`（相依套件）
  - `data/`（執行期 SQLite 檔 `data/app.db*`，`.gitignore` 排除）
  - `.env`（機密，只讀了 `.env.example`）
  - `package-lock.json`（工具產生的鎖定檔，未開啟）
  - `.git/`
  - `.claude/`、`aidlc/`、`aidlc.settings.json`、`.gitattributes` 與 `.gitignore` 中的 AI-DLC 標記段（AI-DLC 自身安裝與工作區）
  - `coverage/`、`dist/`、`build/`（不存在）

### Packages Found
- `vulntrack` 0.1.0（`private: true`，`"type": "module"`）— 單一應用程式套件 — TypeScript（伺服器端與 JSX 頁面）＋一份手寫 CSS — 「只在本機執行的應用系統漏洞管理工具」（`package.json:5`）。沒有 workspaces／monorepo。

### Build System
- **Type**: npm（無編譯／打包步驟；開發與執行都由 `tsx` 直接跑 TypeScript，`tsconfig.json` 設 `noEmit: true`）
- **Config Files**: `package.json`、`tsconfig.json`、`vitest.config.ts`、`eslint.config.js`、`.prettierrc.json`、`.prettierignore`、`.nvmrc`（內容 `24`）、`.env.example`
- **npm scripts**（`package.json:7-17`）：
  - `npm run dev` → `tsx src/server.ts`（啟動伺服器）
  - `npm test` → `vitest run`；`npm run test:watch` → `vitest`
  - `npm run typecheck` → `tsc --noEmit`
  - `npm run lint` → `eslint .`；`npm run lint:fix` → `eslint . --fix`
  - `npm run format` → `prettier --write .`；`npm run format:check` → `prettier --check .`
  - `npm run check` → typecheck → lint → format:check → test（一次跑完開 PR 前的四項關卡）
- **Build Dependencies**: 單一套件，無內部套件相依。內部模組相依方向：`server.ts` → `app.ts` → `web/routes/*` → `contracts/*`；`registry` → `triage`、`dates`、`db/schema`；`sync/skeletonSync` → `contracts/*`、`dates`；未發現循環 import。
- **TypeScript 設定重點**：`strict`、`noUncheckedIndexedAccess`、`noImplicitOverride`、`jsx: react-jsx` + `jsxImportSource: hono/jsx`、`moduleResolution: Bundler`、`include: ["src","test","*.config.ts"]`。

### APIs Discovered
- HTTP（Hono，伺服器端渲染 HTML）— `src/app.ts`、`src/web/routes/` — 2 條應用路由＋靜態檔：
  - `GET /` — 漏洞列表頁（`src/web/routes/list.tsx:78`）。查詢參數只處理訊息用的 `notice`（`sync`／`no_token`／`sync_error`）、`added`、`fixed`、`reason`（`401`／`403`／`404`／`timeout`／`other`）、`sa_unset=1`，以 zod 逐欄 `.catch(undefined)` 驗證，不合法的值直接忽略（`src/web/listQuery.ts`）。目前不篩選、不分頁，列出全部。
  - `POST /sync` — 「同步 GitHub」（`src/web/routes/sync.ts:32`）。一律回 303 重導回 `/?notice=...`：成功 `notice=sync&added=N&fixed=0[&sa_unset=1]`；沒設定 token 或 repo `notice=no_token`；GitHub 錯誤 `notice=sync_error&reason=...`。沒有 `GET /sync`（測試確認回 404）。
  - `GET *` — `serveStatic` 由 `public/` 提供靜態檔（目前只有 `/style.css`）（`src/app.ts:52`）。
  - 全域：`secureHeaders`（CSP `default-src 'self'`、`script-src 'none'`、`style-src 'self'`、`form-action 'self'`、`frame-ancestors 'none'` 等；`X-Frame-Options: DENY`；`Referrer-Policy: no-referrer`；不送 HSTS）（`src/app.ts:22-40`）；`onError` 回 500 繁中錯誤頁「發生錯誤，請稍後再試」，log 只記錯誤類別與路由樣式（`src/app.ts:43-47`）。
  - 無認證／授權（設計上只監聽 `127.0.0.1:3000`，見 `src/server.ts:21-22`）。
- 內部介面（`src/contracts/`）：`GitHubClient`（4 個方法：`listOpenDependabotAlerts`、`listPullRequestReviewComments`、`getIssueClosure`、`createIssue`）、`VulnRegistry`（`create`、`list`、`isEmpty`、`existsBySourceKey`）、`GitHubSync.run(today)`、`TriageRules`、`SourceCatalog`、`AppSettings`／`Clock`、`Logger`。預期中的失敗一律以 `Result`（`{ ok, value | reason }`）回傳，不 throw。

### Frameworks & Libraries
- 執行期相依（`package.json:31-37`）：
  - `hono` ^5.0.3 — Web 框架、JSX 伺服器端渲染、`secureHeaders`、`routePath`
  - `@hono/node-server` ^2.1.12 — Node.js HTTP 伺服器與 `serveStatic`
  - `drizzle-orm` ^0.45.4 — ORM／查詢產生器（SQLite core）
  - `better-sqlite3` ^13.2.0 — SQLite 驅動（同步 API）
  - `zod` ^4.6.7 — 查詢參數驗證
- 開發相依（`package.json:18-30`）：`typescript` ^6.0.3、`tsx` ^4.23.16、`vitest` ^5.1.2、`eslint` ^10.17.0、`@eslint/js` ^10.0.1、`typescript-eslint` ^8.75.0、`eslint-config-prettier` ^10.2.0、`globals` ^17.15.0、`prettier` ^3.10.3、`@types/node` ^26.6.12、`@types/better-sqlite3` ^9.6.0
- 執行環境：Node.js 24（`.nvmrc`）；`.env` 由 Node 內建 `process.loadEnvFile` 載入，沒有 dotenv（`src/server.ts:43`）。
- 前端：沒有前端框架、沒有前端 JavaScript、沒有前端 build；單一手寫 `public/style.css`（色碼集中於 `:root`；字型堆疊 Noto Sans TC／Microsoft JhengHei／PingFang TC／system-ui，不載入網路字型）。
- 注意：`vision.md` §7 指定的 `@octokit/rest` **尚未**列入 `package.json`；真正的 GitHub client 還沒實作（見技術債）。

### 產品與功能（給 README 的事實）
- **產品是什麼**：VulnTrack，本機執行的應用系統漏洞管理網頁；定位為「漏洞來源上面的統一管理層」——Dependabot、AWS Security Agent、人工發現（之後可接 CodeMender）都是來源，VulnTrack 統一排優先級、追修補期限（`vision.md` §1、`docs/architecture-overview.md`「一句話」）。資料全部虛構，不上線、不部署。
- **目前工作目錄已實作**（U1 walking skeleton＋版面改版）：
  - 啟動時建表並在空資料庫載入 10 筆虛構的手動漏洞（P1 2、P2 3、P3 2、P4 3；3 筆處理中；發現日以「今天往前推」計算，所以任何一天啟動都有 3 筆期限已過）（`src/seed/seedData.ts`，測試 `test/seed/seedData.test.ts:34-43`）。
  - 優先級與修補期限規則：P1 3 天、P2 14 天、P3 60 天、P4 180 天，從發現日起算；任一分級欄位為「未判斷」或嚴重度為空 → 「待分級」（`src/triage/triageRules.ts:9-41`）。
  - 漏洞列表頁：欄位為 優先級（彩色標籤，待分級另一種樣式）、標題（超過 80 字截斷加「…」，連到 `vulns/<id>`）、受影響系統、嚴重度、狀態、修補期限、來源、處理人；排序 P1→P4、待分級最後，再依期限、再依 id（`src/web/routes/list.tsx`、`src/registry/vulnRegistry.ts:109-122`）。沒有資料時顯示「目前沒有漏洞」。
  - 「同步 GitHub」：骨架版只匯入示範 client 回傳的**第一則** Dependabot 警示，成為「待分級」漏洞，以來源網址去重（再按一次新增 0 筆）（`src/sync/skeletonSync.ts:72-81`）。訊息區分三種：成功（綠）、需要注意（橘，未設定 token／repo）、錯誤（紅，「GitHub 同步失敗：請確認 token」）（`src/web/routes/list.tsx:31-41`、`src/contracts/notices.ts:66-73`）。AWS Security Agent 帳號名稱仍是佔位值，因此成功訊息會多一行「尚未設定 AWS Security Agent 帳號名稱…」（`src/config.ts:6-12`）。
  - 共同版面：「跳到主要內容」連結、頁首字標 VulnTrack、主要導覽（目前只有「漏洞列表」）、置中白卡片主體；頁內指向本站的網址一律為相對網址，讓程式編輯器的轉址網址（例如 `…/ports/3000/`）也能載入樣式（`src/web/layout.tsx`、`src/web/paths.ts`）。窄螢幕（≤640px）有專用樣式，表格包在可橫向捲動的卡片中。
- **規劃中、尚未實作**（README 不能寫成現有功能）：漏洞詳細頁與 404 頁（U3）、篩選／分頁（U4）、逾期標籤（U5）、狀態流程與接受風險（U6）、新增／編輯表單（U7）、總覽頁、真正的 Octokit GitHub client（U9）、正式同步（含 AWS Security Agent 審查意見、PR 關閉回寫「已修復」）、一鍵開 GitHub Issue（U13）、AWS Security Agent 實驗功能（U16）、第二片 AI 修補建議（`vision-slice2.md`）。這些名稱來自原始碼註解中的 Unit 編號與 `vision.md` §2。

### 安裝、執行與環境變數（給 README 的事實）
- 需求：Node.js 24（`.nvmrc`）與 npm（只用 npm）。
- 安裝與啟動：`npm install` → （選擇性）`cp .env.example .env` → `npm run dev` → 開 `http://127.0.0.1:3000`。主機與埠是程式內固定值，不能用環境變數改（`src/server.ts:20-22`）；埠被占用時印「127.0.0.1:3000 已被其他程式使用，請先關閉它」並結束，不會換埠（`src/server.ts:112-120`）。
- 啟動順序：讀 `.env` → 建設定與 GitHub client → 開 `data/app.db`（目錄不存在會建立，啟用 WAL）→ 建表／補欄位 → 空資料庫載入種子 → 監聽。任何一步失敗都印繁中原因並以結束碼 1 結束；Ctrl+C 會關閉伺服器與資料庫（`src/server.ts:54-130`）。
- 環境變數（`.env`，已被 `.gitignore` 排除；`.env.example` 是範本）：
  - `GITHUB_TOKEN` — GitHub fine-grained personal access token。範本值 `dummy-token-for-skeleton`。
  - `GITHUB_REPO` — `owner/repo` 格式。範本值 `your-account/juice-shop`。
  - 兩者都有非空值才算「已設定」（`src/settings.ts:25-29`）。**骨架階段不論 token 是什麼都使用不連網的示範 client**（`src/server.ts:61-62`、`src/github/demoGitHubClient.ts`）：所以複製 `.env.example` 後按「同步 GitHub」就會匯入一筆示範警示（「jsonwebtoken 簽章驗證可被繞過」，Critical）；沒有 `.env` 時按同步會顯示「尚未設定 GitHub token 或 repo」。
  - token 不會被保存在設定物件、不會出現在回應或 log（`src/settings.ts:1-7`，測試 `test/web/security.test.ts:45-82`）。
- 重設資料：停止伺服器後刪除 `data/app.db*`，重新啟動即重建表格與種子資料（`team.md` Deployment、`src/db/open.ts:24`）。

### 目錄結構（人寫的部分）
- `src/server.ts` 啟動程式；`src/app.ts` 組裝 Hono app（`createApp(deps)`，所有服務由 deps 注入）
- `src/contracts/` 共用型別與介面（領域列舉與中文對照、`GitHubClient`、`VulnRegistry`、`Result`、訊息代碼、log 事件等）
- `src/db/` 連線（`open.ts`）、啟動時建表／補欄位（`ensureSchema.ts`）、Drizzle schema（`schema/vulnerabilities.ts`，單一資料表 `vulnerabilities`）
- `src/triage/` 優先級與期限規則（純函式）；`src/dates.ts` 日曆日計算
- `src/registry/` 唯一讀寫漏洞資料表的元件；`src/seed/` 種子資料；`src/sources/` 來源清單（手動／Dependabot／AWS Security Agent）
- `src/sync/` 骨架同步；`src/github/` 開發用示範 GitHub client
- `src/web/` 版面（`layout.tsx`）、相對網址（`paths.ts`）、查詢參數驗證（`listQuery.ts`）、路由（`routes/list.tsx`、`routes/sync.ts`）
- `src/config.ts` 非機密常數（AWS Security Agent 帳號名稱佔位值）；`src/settings.ts` 設定與 Clock；`src/logger.ts` 繁中單行終端機 log
- `public/style.css` 唯一樣式表
- `test/` Vitest 測試（依 src 分資料夾）＋`fakes/`（假 GitHub client、假 logger）＋`helpers/`（記憶體 DB、固定日期 2026-12-14 的測試 app）
- `docs/` 架構總覽與工作坊文件；`vision.md`、`vision-slice2.md` 原始規格

### Test Coverage
- **Test Directories**: `test/db/`、`test/registry/`、`test/seed/`、`test/sync/`、`test/triage/`、`test/web/`（另有 `test/fakes/`、`test/helpers/` 支援檔）。11 個 `*.test.ts`（含工作目錄新增的 `test/web/layout.test.ts`、`test/web/paths.test.ts`）。
- **Test Frameworks**: Vitest（`vitest.config.ts`，node 環境，收 `src/**` 與 `test/**` 的 `*.test.ts(x)`，`passWithNoTests: true`）；HTTP 以 Hono `app.request()` 測；每個測試一個獨立記憶體 SQLite（`test/helpers/createTestDb.ts`）；「今天」以 `fixedClock` 注入；GitHub 一律用假 client（`test/fakes/fakeGitHubClient.ts`）。
- **Coverage Config**: absent（`.gitignore` 有 `coverage/`，但沒有 coverage 設定或腳本；依 `team.md` 本專案不設行覆蓋率門檻）。
- 已涵蓋的重點：四個優先級與期限（含跨月跨年）、列表排序、去重唯一索引、種子資料組成、同步成功／去重／未設定／401 不寫入、查詢參數不合法時忽略、XSS 跳脫、安全標頭、token 不外流、500 錯誤頁、版面無障礙結構、相對網址前綴。`vision.md` §5 中的逾期邊界、P1 不可接受風險、Issue 不重開、PR 關閉回寫、漏洞 404 等尚無對應功能與測試。

### Code Quality Indicators
- **Linting**: ESLint flat config `eslint.config.js`（`@eslint/js` recommended＋`typescript-eslint` recommended＋`eslint-config-prettier`；`@typescript-eslint/no-explicit-any: error`；忽略 `node_modules/`、`data/`、`coverage/`、`aidlc/`、`.claude/`、`docs/`）。Prettier `.prettierrc.json`（`printWidth: 100`），`.prettierignore` 排除所有 `*.md`。
- **CI/CD**: 無（沒有 `.github/workflows/` 等管線檔，依團隊規則刻意不建 CI；關卡在本機 `npm run check`）。
- **Documentation**: **沒有 `README.md`**。原始碼每個檔案開頭都有繁中說明註解並標註需求編號（BR／FR／NFR／U 編號），品質好。專案說明散在 `vision.md`、`docs/architecture-overview.md`（含 Mermaid 圖與文字版）、`CLAUDE.md`（只講團隊協作）。

### Technical Debt Signals
- TODO 1 則：`src/config.ts:10`（`TODO(Issue #23)` 待填 AWS Security Agent 正式帳號名稱）。沒有 `eslint-disable`、`ts-ignore`、`ts-expect-error`。
- 尚未實作的真實 GitHub client：`src/server.ts:61-62` 固定使用 `createDemoGitHubClient`，`@octokit/rest` 未安裝；`.env.example:3` 也寫明骨架階段同步用示範資料。
- 列表每列標題連到 `vulns/<id>`（`src/web/routes/list.tsx:63`），但沒有對應路由；該請求會落到 `serveStatic`，回 Hono 預設的英文純文字 404（`src/app.ts` 沒有 `app.notFound`）。
- 同步後的 303 重導網址是從根目錄開始的 `/?notice=...`（`src/contracts/notices.ts:37` 預設 `path = "/"`），與頁面內一律相對網址的 FR9.1 做法不一致：在程式編輯器轉址網址下按「同步 GitHub」，重導可能跳出轉址範圍。
- `vision.md` §5 要求「沒設定 token 時 GitHub 按鈕停用」，目前按鈕永遠可按，改以按下後顯示「尚未設定 GitHub token 或 repo」處理。
- `registry.list()` 的 `filters`、`page`、`today` 參數目前未使用（以 `_` 前綴標示，等 U4／U5）；`syncRedirectUrl` 的 `sync_busy` 分支回 `/` 不帶訊息（`src/web/routes/sync.ts:23-25`）。
- `ensureSchema.ts` 270 行，為唯一較大的檔案；DDL 識別字以雙引號跳脫、常數預設值只來自程式內 schema，資料查詢一律參數化或經 Drizzle（符合禁止字串拼接 SQL 的規則）。

## Handoff Summary
- **Intent-relevant finding**: repo 目前沒有 `README.md`（根目錄只有 `CLAUDE.md`、`vision.md`、`vision-slice2.md`、`docs/`）。README 所需事實已齊：產品定位（`vision.md` §1、`docs/architecture-overview.md`）、技術棧（`package.json:18-37`、`.nvmrc`）、安裝執行（`npm install` → `cp .env.example .env` → `npm run dev` → `http://127.0.0.1:3000`，`src/server.ts:20-23`）、環境變數 `GITHUB_TOKEN`／`GITHUB_REPO`（`.env.example`）、品質指令（`package.json:7-17`，含 `npm run check`）、頁面與路由（只有 `GET /` 列表與 `POST /sync`，`src/app.ts:49-52`）。可截圖的實際畫面只有：列表頁（10 筆種子、P1～P4 彩色標籤）、同步成功後列表（多一筆「待分級」＋綠色訊息＋AWS Security Agent 未設定提示）、未設定 token 的橘色訊息（沒有 `.env` 時）、窄螢幕版面。錯誤紅色訊息與 500 錯誤頁在骨架下無法自然觸發（示範 client 不會失敗）。
- **Risks / follow-up**:
  - README 必須分清「已實作」與「規劃中」：詳細頁、篩選、逾期、狀態流程、表單、總覽、開 Issue、真實 GitHub 同步都還沒做；同步目前是不連網的示範資料、每按一次最多匯入一筆。
  - 截圖時不要點標題連結（`vulns/<id>` 會得到英文 404）；若透過程式編輯器的轉址網址截圖，按「同步 GitHub」後的重導可能離開轉址前綴（`src/contracts/notices.ts:37`）。
  - 種子資料的發現日依啟動當天往前推，截圖上的期限日期會隨截圖日期不同。
  - 現行畫面依賴尚未提交的 `unit/ui-style` 改版；README 與截圖若在此分支合併前撰寫，需確認截圖對應的版本。
  - `docs/po-report.md`、`docs/team-roles.md` 含成員 email 與姓名，README 不應引用這些內容。
  - `vision.md` 指定的 `@octokit/rest` 尚未安裝，README 技術棧應以 `package.json` 實際內容為準。
  - `.prettierignore` 排除 `*.md`，新 README 不受 Prettier 檢查；`eslint.config.js` 忽略 `docs/`。若截圖要放在 `docs/` 下（例如 `docs/screenshots/`），不影響 lint。
