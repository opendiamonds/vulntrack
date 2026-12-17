# Code Quality Assessment — VulnTrack

依程式碼閱讀評估；本次沒有執行測試、型別檢查或 lint。

## 總評

| 面向 | 評等 | 說明 |
|---|---|---|
| 命名清楚度 | good | 英文 camelCase／PascalCase 識別字，繁中註解與畫面文字，介面與需求編號對應清楚 |
| 函式大小 | good（`scanService.ts`、`adapters.ts` 為 fair） | 主線函式多在 30 行內；`ScanService.execute` 與 `ensureSchema` 的輔助函式較長但單一職責 |
| 錯誤處理 | good | 預期失敗一律 `Result`；整合邊界（子程序、檔案、資料庫交易）轉成明確分類；`app.onError` 統一 500；刻意忽略的錯誤有註解 |
| 測試存在 | good | 每個主線與掃描模組都有對應測試檔（`test/` 鏡像 `src/`） |
| 重複 | fair | 見下方技術債（`TriageField` 重複、兩個 `renderNotFoundPage`、兩套 `Severity`） |
| 死碼 | good | 未見未使用匯入或註解掉的程式；`StatusWorkflow`、`isOverdue` 是尚未接線，不是死碼 |

## 測試

- 框架：Vitest（`vitest.config.ts` include `src/**/*.test.ts(x)`、`test/**/*.test.ts(x)`，node 環境）。
- 規模：25 個測試檔，約 265 個 `it`／`test` 宣告（`it.each` 展開未計入）。最大者：`test/securityAgent/scanService.test.ts`（36）、`adapters.test.ts`（31）、`test/status/statusWorkflow.test.ts`（23）、`mapping.test.ts`（21）、`test/registry/vulnRegistry.test.ts`（16）、`test/web/app.test.ts`（14）。
- 隔離：每個測試一個記憶體 SQLite（`createTestDb` 經 `ensureSchema`）、`fixedClock("2026-12-14")`、假 GitHub client、假 logger、假 cloner／runner／workspace；不連外。
- HTTP：以 `app.request()` 測試（`test/web/*.test.ts`、`test/securityAgent/web/routes.test.ts`）；涵蓋路由順序（`detail.test.ts` 的「路由順序（NFR1.12）」）、安全標頭與 token 不外流（`security.test.ts`）、相對網址（`layout.test.ts`）。
- 覆蓋率：未設定工具與門檻（team.md 明訂不設），以 `vision.md` §5 必測清單為最低要求。
- 手動檢查：`scripts/scan-once.ts` 不在 `npm test`，但納入型別檢查。

## Lint、格式與型別

- ESLint flat config：`js.configs.recommended` + `typescript-eslint` recommended + prettier；`no-explicit-any`、`no-unused-vars`（`^_` 參數例外）為 error；忽略 `node_modules/`、`data/`、`coverage/`、`aidlc/`、`.claude/`、`docs/`。
- Prettier：`printWidth: 100`；`.prettierignore` 排除 `docs/` 與根目錄以外的 `*.md`。
- TypeScript strict 加三個額外檢查；型別檢查範圍含 `src`、`test`、`scripts`、`*.config.ts`。
- 程式中沒有 `eslint-disable`、`@ts-ignore`、`@ts-expect-error`；`as unknown as` 只出現在一個測試中，用來構造非法輸入。

## CI/CD

- 沒有（刻意不建）；關卡為開 PR 前本機 `npm run check`（typecheck → lint → format:check → test）。

## 文件

- `README.md`（繁中）：功能、優先級規則、快速開始、截圖；但「規劃中」清單已過時（詳細頁、掃描頁已實作）。
- 每個原始檔有檔頭註解並標註需求編號；介面欄位有 JSDoc；未來擴充點以註解標出（例如 `detail.tsx` 的 U5／U6／U7／U13 掛點、`app.ts` 的路由順序說明）。
- `docs/team-plan.md`、`docs/team-roles.md` 寫的檔案位置（`src/domain/`、`src/routes/vulns.ts`、`src/views/`）與實際程式結構不符。

## 安全

- CSP 嚴格（無 script、無 inline style、`form-action 'self'`、`frame-ancestors 'none'`）；所有輸出經 JSX 跳脫，不用 `raw()`。
- 外部連結只對 `http(s)://` 開頭輸出 `<a>`，帶 `rel="noopener noreferrer"`。
- SQL 全經 Drizzle 參數化；`ensureSchema` 的 DDL 只用程式內 schema 的識別字並加引號。
- token 不保存在 `AppSettings`；子程序環境移除 `GITHUB_TOKEN`／`GH_TOKEN`；log 事件型別沒有自由文字欄位。
- 只監聽 127.0.0.1（寫死）；上傳 body 有大小上限。
- 沒有 CSRF 防護（`app.ts` 註明為已接受風險 NFR6.2）。

## 技術債

| # | 項目 | 位置 | 影響 |
|---|---|---|---|
| 1 | README 功能清單過時 | `README.md` | 讀者誤解目前功能 |
| 2 | `TriageField` 型別定義兩次 | `src/contracts/sources.ts`、`src/contracts/triage.ts` | 改一處忘了另一處 |
| 3 | 相對匯入副檔名不一致（`.js` 有無） | `src/securityAgent/`、`scripts/` 帶；其餘不帶 | 與 team.md Code Style 不一致 |
| 4 | 掃描模組自有 `Severity`（大寫開頭）與 `status: "新發現"` 字面值 | `src/securityAgent/mapping.ts` | 需要 `scanStore.ts` 的對照表 |
| 5 | `VulnRegistry.list()` 忽略篩選與分頁；`listSystems()`、`createdVulnerabilities()` 取全表 | `src/registry/vulnRegistry.ts`、`src/securityAgent/**` | 資料量小時可接受 |
| 6 | `getById().changes` 一律空、沒有 `status_changes` 表 | `src/registry/vulnRegistry.ts` | 待 U6 |
| 7 | `StatusWorkflow`、`isOverdue` 未接畫面；`checkEdit` 未實作但代碼已預留 | `src/status/`、`src/contracts/result.ts` | 編輯表單需決定是否實作 `checkEdit` |
| 8 | 沒有 `VulnRegistry.update` | `src/contracts/registry.ts` | 編輯表單的前置條件 |
| 9 | 同名不同簽章的 `renderNotFoundPage` | `src/securityAgent/web/routes.tsx`、`src/web/notFoundPage.tsx` | 易混淆 |
| 10 | `TODO(Issue #23)`：AWS Security Agent 帳號名稱佔位 | `src/config.ts` | 同步時顯示「尚未設定」提示 |
| 11 | 樣式表沒有表單欄位樣式 | `public/style.css` | 表單工作需新增 |
| 12 | `main` 上有一般 merge commit（例如 `307c514`） | git 歷史 | 與 team.md「一律 squash」不一致（流程面） |
