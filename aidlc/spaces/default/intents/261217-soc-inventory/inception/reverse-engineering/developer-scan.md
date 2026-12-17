# Developer Code Scan — vulntrack（full rescan）

- 日期：2026-12-17
- 快照 commit：`68ef836ed98abf508cf2adce9befd64a4ec047d9`（工作目錄 `unit/agent-18-soc-inventory` 分支；應用程式碼無未提交變更）
- 範圍：整個 repo（`./`），深度 Minimal；只讀程式碼，未執行測試、建置或程式。

## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - `src/`（全部 46 個檔案：`server.ts`、`app.ts`、`config.ts`、`settings.ts`、`logger.ts`、`dates.ts`、`contracts/`、`db/`、`registry/`、`triage/`、`seed/`、`sources/`、`sync/`、`github/`、`web/`、`securityAgent/`）
  - `test/helpers/`、`test/fakes/`、`test/fixtures/security-agent/README.md`
  - `scripts/scan-once.ts`
  - 根目錄設定：`package.json`、`tsconfig.json`、`vitest.config.ts`、`eslint.config.js`、`.prettierrc.json`、`.prettierignore`、`.nvmrc`、`.env.example`、`.gitignore`（專案段）
  - `README.md`、`vision.md`、`vision-slice2.md`、`CLAUDE.md`
- **Skimmed only**:
  - `test/`下各 `*.test.ts`（只讀檔頭、匯入與 `describe`／`it` 名稱，未逐行讀斷言）
  - `test/fixtures/security-agent/*.json`
  - `public/style.css`（選擇器與 media query 層級）
  - `docs/`（`architecture-overview.md`、`spikes/oq4-security-agent-plugin.md` 讀決定段；`team-plan.md`、`team-roles.md`、`po-report.md` 只看標題；`docs/screenshots/` 為圖檔未開）
- **Left out**:
  - `node_modules/`（相依套件）
  - `data/`（執行期資料庫與暫存，`.gitignore` 排除）
  - `package-lock.json`（鎖定檔，只依 `package.json` 判讀版本範圍）
  - `.env`（機密，依指示不讀）
  - AI-DLC 自身安裝：`.claude/`（含團隊放在其中的 `skills/agent-loop/`、`agents/po-explorer.md`、`agents/qa-verifier.md`）、`aidlc/`、`aidlc.settings.json`、`.gitattributes` 與 `.gitignore` 的 AI-DLC 標記段

### Packages Found
- `vulntrack` — 單一 npm 套件（private，`type: module`）— TypeScript — 只在本機執行的漏洞管理網頁（Hono SSR + SQLite）

### Build System
- **Type**: npm；無編譯產物（`tsx` 直接執行，`tsc --noEmit` 只做型別檢查）
- **Config Files**: `package.json`、`tsconfig.json`（include `src`、`test`、`scripts`、`*.config.ts`）、`vitest.config.ts`、`eslint.config.js`、`.prettierrc.json`、`.prettierignore`、`.nvmrc`（24）
- **Build Dependencies**: 單一套件；內部模組依賴見 `dependencies.md`。`npm run check` = typecheck → lint → format:check → test

### APIs Discovered
- HTTP（Hono）— `src/web/routes/list.tsx`、`src/web/routes/sync.ts`、`src/app.ts` — 3 個端點：`GET /`、`POST /sync`、`GET *`（`public/` 靜態檔）
- 內部 port 介面 — `src/contracts/*.ts`（GitHubClient、VulnRegistry、GitHubSync、AppSettings、Clock、Logger、SourceCatalog、TriageRules）、`src/securityAgent/ports.ts`（RepoCloner、ScanRunner、ScanWorkspace）、`importer.ts`（ScanImportStore）、`codeReviewRegistry.ts`（CodeReviewRegistry）
- 外部程序 — `src/securityAgent/adapters.ts`：`git clone`、`claude -p`（經 `execFile`，不經 shell）
- CLI — `scripts/scan-once.ts`（手動跑一次掃描）

### Frameworks & Libraries
- hono — ^5.0.3 — Web 框架、JSX SSR、`secureHeaders`
- @hono/node-server — ^2.1.12 — Node HTTP 伺服器與 `serveStatic`
- drizzle-orm — ^0.45.4 — ORM／查詢產生器（sqlite-core）
- better-sqlite3 — ^13.2.0 — SQLite 驅動
- zod — ^4.6.7 — 查詢參數與報告 JSON 驗證
- typescript ^6.0.3、tsx ^4.23.16、vitest ^5.1.2、eslint ^10.17.0、typescript-eslint ^8.75.0、prettier ^3.10.3、eslint-config-prettier ^10.2.0、globals ^17.15.0、@eslint/js ^10.0.1、@types/node ^26.6.12、@types/better-sqlite3 ^9.6.0 — 開發工具

### Test Coverage
- **Test Directories**: `test/`（`web/`、`db/`、`registry/`、`triage/`、`seed/`、`sync/`、`securityAgent/`、`fakes/`、`helpers/`、`fixtures/security-agent/`）；16 個測試檔、約 192 個 `it` 案例
- **Test Frameworks**: Vitest（`environment: node`）；HTTP 以 `app.request()`；`createTestApp()` 組記憶體 SQLite、`fixedClock("2026-12-14")`、假 GitHub client、假 logger
- **Coverage Config**: absent（未安裝覆蓋率工具，team.md 亦不設門檻）

### Code Quality Indicators
- **Linting**: ESLint flat config（`eslint.config.js`：recommended + typescript-eslint + prettier，`no-explicit-any: error`、`no-unused-vars` 底線例外）；Prettier `printWidth: 100`
- **CI/CD**: 無（刻意不建，關卡在本機 `npm run check`）
- **Documentation**: README 完整（功能、規則、指令、目錄）；每個原始檔有繁中檔頭註解並標需求編號；`docs/architecture-overview.md` 給使用者

### Technical Debt Signals
- `src/config.ts:10` TODO(Issue #23)：AWS Security Agent 帳號名稱仍為佔位值
- `src/server.ts:62` 使用 `createDemoGitHubClient`，Octokit client（U9）尚未實作；`@octokit/rest` 未列在 `package.json`（與 project.md 固定技術棧不一致，屬待辦）
- `src/sync/skeletonSync.ts` 只匯入第一則警示，註明由 U10 取代
- `src/registry/vulnRegistry.ts:109` `list()` 忽略 filters 與 page，固定回全部
- `src/web/routes/list.tsx:63` 標題連到 `vulns/<id>`，但沒有這個路由（詳細頁 U3 未做）→ 目前 404
- `src/app.ts` 沒有 `app.notFound`：未知路徑落到 `serveStatic` 後回 Hono 預設英文 404
- `src/securityAgent/` 尚未接到 HTTP、Drizzle 與 `AppDeps`（只有記憶體 store／registry），`mapping.ts` 自帶大寫 `Severity` 型別與中文狀態字串，與 `contracts/domain.ts` 的小寫列舉重複
- 匯入副檔名不一致：`src/securityAgent/`、`scripts/` 用 `.js`，其餘 `src/` 不帶副檔名（team.md 寫「相對匯入帶 `.js`」）
- `ScanService` 預設 log 為 `console.info(JSON.stringify(entry))`，未經 `contracts/logger.ts` 的 `LogEvent`
- `buildNoticeUrl()` 組出從根目錄開始的 `/?notice=…`，與 FR9.1 相對網址原則不同（重導 Location 不受轉址前綴影響的風險）
- 檔案大小：`scanService.ts` 536 行、`adapters.ts` 395 行，職責仍單一

## Handoff Summary
- **Intent-relevant finding**: Issue #18 的 `/soc` 會依既有擴充點接上：(1) `src/app.ts:12-13,49-52` 每個路由模組匯出 `register(app, deps)`，在 `serveStatic` catch-all 之前加一行；(2) `src/db/schema/index.ts:10` 的 `registeredTables` 是 `ensureSchema`（`src/db/ensureSchema.ts:246-270`）唯一來源，新增 `soc_reports` 表檔並登記即可在啟動與 `createTestDb()` 建表，但不支援 CHECK、WHERE 索引、運算式索引、generated 欄位；(3) `src/web/layout.tsx:18` `NavItem = "list"`，導覽只有一個 `<li>`，需加 `"soc"` 並用 `rootPrefix` 前綴；(4) 上傳先例在 `src/securityAgent/report.ts:58-90`：`readReportUpload()` 先以 Blob size 判 1 MB 再讀文字，`parseReport()` 依序檢查位元組、`JSON.parse`、zod `safeParse` —— 但 repo 內沒有任何 multipart HTTP 路由或 `parseBody()` 使用。
- **Risks / follow-up**:
  - AC4 的連結 `./vulns/<id>` 目前無對應路由（會 404），與列表頁現況相同。
  - AC12 需要繁中 404 頁；現有 `renderErrorPage()` 只用於 500，`app.notFound` 未設定，要新增時注意會影響所有未知路徑（含 `GET /sync` 的 404 測試）。
  - `VulnRegistry.list()` 不篩選狀態，未關閉（`new`、`in_progress`、`fixed`）的過濾要在 `inventorySocReport` 或 registry 新方法中做。
  - `LogEvent` 是封閉聯集，`formatLogEvent` 為窮舉 switch：新增 SOC 事件需同時改兩處。
  - `/soc/<id>` 頁的 `rootPrefix` 為 `../`；POST 303 的 `./soc/<id>` 從 `/soc` 解析為 `/soc/<id>`。
  - CSP `formAction 'self'`、`scriptSrc 'none'`：表單不可依賴前端 JS。
