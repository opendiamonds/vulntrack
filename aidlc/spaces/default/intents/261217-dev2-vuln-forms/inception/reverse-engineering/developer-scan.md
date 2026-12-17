# Developer Code Scan — vulntrack（full rescan）

- 日期：2026-12-17
- 分支：`unit/vuln-forms`；HEAD：`307c51414ad4c586eb09f02271d1764072595bf2`
- 範圍：整個 repo（`./`），依 `.gitignore` 排除忽略的檔案；只讀程式碼，未執行任何測試、建置或程式。
- 工作：`261217-dev2-vuln-forms`（新增／編輯漏洞表單：`GET /vulns/new`、`POST /vulns`、`GET /vulns/:id/edit`、`POST /vulns/:id`）。

## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - `src/server.ts`、`src/app.ts`、`src/config.ts`、`src/settings.ts`、`src/logger.ts`、`src/dates.ts`
  - `src/contracts/`（全部 11 檔）
  - `src/db/`（`open.ts`、`ensureSchema.ts`、`schema/index.ts`、`schema/vulnerabilities.ts`）
  - `src/registry/vulnRegistry.ts`
  - `src/triage/`（`triageRules.ts`、`triageMessages.ts`）
  - `src/status/`（`statusWorkflow.ts`、`statusWorkflowMessages.ts`）
  - `src/sources/sourceCatalog.ts`、`src/seed/seedData.ts`、`src/sync/skeletonSync.ts`、`src/github/demoGitHubClient.ts`
  - `src/web/`（`layout.tsx`、`paths.ts`、`vulnId.ts`、`listQuery.ts`、`externalLink.tsx`、`notFoundPage.tsx`、`routes/list.tsx`、`routes/detail.tsx`、`routes/sync.ts`、`routes/vulnNotFound.tsx`）
  - `src/securityAgent/`（`types.ts`、`ports.ts`、`targetUrl.ts`、`report.ts`、`mapping.ts`、`codeReviewRegistry.ts`、`importer.ts`、`drizzle/schema.ts`、`drizzle/scanStore.ts`、`web/deps.ts`、`web/createScanWebDeps.ts`、`web/routes.tsx` 的路由與錯誤處理）
  - `test/helpers/`、`test/fakes/`
  - 根目錄設定：`package.json`、`tsconfig.json`、`vitest.config.ts`、`eslint.config.js`、`.prettierrc.json`、`.prettierignore`、`.nvmrc`、`.env.example`、`.gitignore`（專案區段）
- **Skimmed only**:
  - `src/securityAgent/scanService.ts`（公開 API 與 start／upload／uploadForSystem 流程，背景 execute 的細節略讀）
  - `src/securityAgent/adapters.ts`（execFile、環境變數清理、runner 參數；輸出解析細節略讀）
  - `src/securityAgent/web/routes.tsx` 的畫面元件
  - `scripts/scan-once.ts`
  - `public/style.css`（選擇器層級）
  - `test/` 各測試檔（只看 describe 標題與數量）、`test/fixtures/security-agent/`
  - `README.md`、`vision.md`、`vision-slice2.md`、`docs/architecture-overview.md`、`docs/team-plan.md`、`docs/team-roles.md`、`docs/po-report.md`、`docs/spikes/`、`CLAUDE.md`
- **Left out**:
  - `node_modules/`（相依套件）
  - `data/`（執行期資料庫與掃描暫存，`.gitignore` 忽略）
  - `.env`（機密，`.gitignore` 忽略）
  - `package-lock.json`（鎖定檔）
  - `docs/screenshots/`（二進位圖片）
  - AI-DLC 自身的安裝與工作區：`.claude/`、`aidlc/`、`aidlc.settings.json`、`.gitignore`／`.gitattributes` 的 AI-DLC 區段

### Packages Found
- `vulntrack` — 單一 npm 套件（非 monorepo）— TypeScript（ESM）— 本機執行的漏洞管理網頁（Hono SSR + SQLite）

### Build System
- **Type**: npm；無編譯產物，`tsx` 直接執行 TypeScript（`npm run dev` → `tsx src/server.ts`）
- **Config Files**: `package.json`、`tsconfig.json`（`noEmit`，include `src`、`test`、`scripts`、`*.config.ts`）、`vitest.config.ts`、`eslint.config.js`、`.prettierrc.json`、`.nvmrc`（24）
- **Build Dependencies**: 單一套件，無內部套件相依；`npm run check` = typecheck → lint → format:check → test

### APIs Discovered
- HTTP（Hono SSR，HTML 表單 + 303 重導）— `src/web/routes/`、`src/securityAgent/web/routes.tsx` — 7 條路由：`GET /`、`POST /sync`、`GET /vulns/:id`、`ALL /vulns/:id/*`（萬用 404）、`GET /scans`、`POST /scans/upload`、`GET /scans/:id`，另有 `GET *` 靜態檔
- 內部 TypeScript 介面（contracts）— `src/contracts/` — `VulnRegistry`（5 方法）、`GitHubClient`（4）、`GitHubSync`（1）、`TriageRules`（4）、`StatusWorkflow`（2）、`SourceCatalog`（4）、`AppSettings`（3）、`Clock`（1）、`Logger`（2）
- 掃描 ports — `src/securityAgent/ports.ts` — `RepoCloner`、`ScanRunner`、`ScanWorkspace`、`ScanImportStore`、`CodeReviewRegistry`
- 外部程序（實驗功能，預設未啟用）— `src/securityAgent/adapters.ts` — `git clone`、`claude -p`（execFile，不經 shell）

### Frameworks & Libraries
- hono — ^5.0.3 — 路由、JSX SSR、secureHeaders、bodyLimit
- @hono/node-server — ^2.1.12 — Node HTTP 伺服器與 serveStatic
- drizzle-orm — ^0.45.4 — 查詢產生器與 schema
- better-sqlite3 — ^13.2.0 — 同步 SQLite 驅動
- zod — ^4.6.7 — 查詢參數與報告驗證
- vitest — ^5.1.2 — 測試
- typescript — ^6.0.3；tsx ^4.23.16；eslint ^10.17.0 + typescript-eslint ^8.75.0 + eslint-config-prettier ^10.2.0；prettier ^3.10.3；@types/node ^26.6.12；@types/better-sqlite3 ^9.6.0；globals ^17.15.0
- `@octokit/rest`：`project.md` 規定的技術棧之一，但尚未安裝（U9 前以 `demoGitHubClient` 代替）

### Test Coverage
- **Test Directories**: `test/`（`db/`、`registry/`、`seed/`、`status/`、`sync/`、`triage/`、`web/`、`securityAgent/`（含 `drizzle/`、`web/`）、`fakes/`、`helpers/`、`fixtures/`）
- **Test Frameworks**: Vitest（node 環境）；HTTP 以 `app.request()`；記憶體 SQLite（`createTestDb`）、`fixedClock("2026-12-14")`、假 GitHub client、假 logger
- **Coverage Config**: absent（未安裝覆蓋率工具；team.md 明訂不設門檻）
- 約 265 個 `it`／`test` 宣告，分布於 25 個測試檔

### Code Quality Indicators
- **Linting**: ESLint flat config（`eslint.config.js`），`no-explicit-any`、`no-unused-vars`（`_` 例外）為 error；Prettier `printWidth: 100`
- **CI/CD**: 無（刻意不建，關卡在本機 `npm run check`）
- **Documentation**: README（繁中，但「規劃中」清單已過時）；每個原始檔都有標註需求編號的檔頭註解；介面欄位有 JSDoc

### Technical Debt Signals
- `README.md` 功能清單過時：詳細頁、掃描／上傳報告頁、狀態規則已實作，仍列為「規劃中」或「尚無畫面」。
- `TriageField` 型別重複定義：`src/contracts/sources.ts` 與 `src/contracts/triage.ts` 各宣告一次（值相同）。
- 相對匯入副檔名不一致：`src/securityAgent/` 與 `scripts/` 帶 `.js`，其餘 `src/` 不帶（team.md Code Style 要求帶 `.js`）。
- `src/securityAgent/mapping.ts` 自有 `Severity`（`"Critical"…`）與 `status: "新發現"` 字面值，與主線 `contracts/domain.ts` 的列舉不同，需 `scanStore.ts` 的 `severityMap` 轉換。
- `VulnRegistry.list()` 忽略 `filters`、`page`、`today`（U1 版本，篩選分頁待 U4）；`createdVulnerabilities()` 與 `listSystems()` 每次取全表再在記憶體比對。
- `VulnRegistry.getById()` 的 `changes` 一律為空陣列（`status_changes` 表待 U6）。
- `StatusWorkflow`、`isOverdue` 已實作與測試，但尚無路由或畫面使用。
- `src/config.ts` 的 `TODO(Issue #23)`：AWS Security Agent 帳號名稱仍為佔位值。
- `src/securityAgent/web/routes.tsx` 另有一個本地 `renderNotFoundPage`（物件參數），與 `src/web/notFoundPage.tsx`（字串參數）同名不同簽章。
- `test/registry/vulnRegistry.test.ts:90` 使用 `as unknown as` 構造非法輸入（測試用，合理）。
- `main` 歷史中有一般 merge commit（例如 `307c514`、`373eefb`），與 team.md「一律 squash 合併」不一致（流程面，非程式碼）。
- 無 CSRF 防護（`app.ts` 註解寫明為已接受的風險 NFR6.2）。

## Handoff Summary
- **Intent-relevant finding**:
  - 表單所需的寫入路徑只有一半：`VulnRegistry` 只有 `create`（`src/contracts/registry.ts:737-749`），沒有 `update`；編輯表單（`POST /vulns/:id`）必須在 contracts 與 `src/registry/vulnRegistry.ts` 新增更新方法，並同樣在寫入時重算 `priority`／`dueDate`（ADR-008，見 `vulnRegistry.ts:444-455`）。`VulnRegistryReason` 已預留 `source_not_editable`（`src/contracts/result.ts:813-814`），`StatusWorkflowReason` 已預留 `checkEdit`（#9）用的 `accepted_risk_edit_would_be_p1`、`cannot_revert_to_unknown`（`result.ts:799-810`、`statusWorkflowMessages.ts:783-785`），但 `checkEdit` 尚未實作。
  - `NewVulnerabilityInput` 的註解明說「表單只允許的值由 U7 的表單驗證限制，不放在登錄層」（`registry.ts:690-694`）：表單層要用 zod 限制來源為 `sourceCatalog.listManualSources()`（`manual`、`aws_security_agent`，AC6.1.6）、日期 `YYYY-MM-DD`、三態欄位等；登錄層的 `create` 會再擋必填、`discovered_after_today`、`invalid_source`，並以 `fields` 回傳欄位錯誤（`vulnRegistry.ts:421-443`），可直接對應錯誤摘要。
  - 路由順序是硬限制：`src/app.ts:201-208` 與 `src/web/routes/vulnNotFound.tsx` 註明 `/vulns/:id/*` 萬用 404 也會接走 `/vulns/:id` 本身（含 `POST /vulns/1`），且 `/vulns/new` 必須註冊在 `registerDetail` 之前（否則 `parseVulnId("new")` 回 null → 404）；`GET /vulns/:id/edit`、`POST /vulns/:id` 必須註冊在 `registerVulnNotFound` 之前。
  - 畫面掛點已預留：`detail.tsx` 的 `DetailHeader` 有「U7：編輯／補齊分級按鈕」註解，`DetailPage` 有 NoticeArea 掛點；`notices.ts` 目前只有同步相關代碼，新增／更新成功訊息需在那裡加代碼。`public/style.css` 尚無任何表單欄位（input／select／label）樣式。`Layout` 的 `NavItem` 只有 `list`、`scans`。
  - 團隊文件寫的檔案位置（`src/domain/`、`src/routes/vulns.ts`、`src/views/`）在程式中不存在；實際慣例是 `src/web/routes/*.tsx` 匯出 `register(app, deps)`，規則在 `src/triage/`、`src/status/`。
- **Risks / follow-up**:
  - 改 `VulnRegistry`、`Vulnerability` 或 `contracts/` 介面前要先和彥志、金泓協調（team.md）；`DrizzleScanStore` 與 `skeletonSync` 都依賴 `VulnRegistry.create`。
  - 漏洞表沒有說明欄位；掃描匯入的說明存在 `scan_vulnerabilities.description`。表單若要「說明」欄位需新增可為空的欄位（`ensureSchema` 只能 ADD COLUMN 可為空或有常數預設值的欄位）。
  - 測試慣例須沿用：`createTestApp()`、記憶體 SQLite、`fixedClock`、假 client；POST 表單以 `app.request()` 送 `application/x-www-form-urlencoded`。
  - 錯誤一律以結果型別回傳，預期中的失敗回 400 重畫表單或 303 重導，不回 500（參照 `POST /scans/upload` 的寫法）。
