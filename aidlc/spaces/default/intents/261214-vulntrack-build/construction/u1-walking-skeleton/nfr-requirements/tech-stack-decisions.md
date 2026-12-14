# U1 骨架：技術棧決定

> Unit：`u1-walking-skeleton`。依據：`requirements.md`（NFR2、NFR8、§4 限制）、`project.md` Mandated／Forbidden、`team.md` Code Style 與 Testing Posture、`contract-summary.md`（C3、C14）、本 Unit 的 `functional-spec.md`（第 2、6、7 節）與 `rules.md`。
> 技術棧在 `vision.md` §7 已固定，這裡只記下 U1 怎麼用、以及型別與語言的要求；不重新選型。

## 選用

| 項目 | 選用 | 理由 |
|------|------|------|
| 語言 | TypeScript（`strict: true`） | 固定技術棧；NFR2 |
| 執行環境 | Node.js 24 LTS（寫在 `.nvmrc`）；`tsx` 直接執行 | 固定技術棧；不另做 build |
| 套件管理 | npm（提交 `package.json`、`package-lock.json`） | 固定技術棧；禁止 yarn、pnpm |
| HTTP 與畫面 | Hono（`@hono/node-server`）＋ Hono JSX 伺服器端渲染＋手寫 `public/style.css` | 固定技術棧；預設跳脫（NFR4.1）；`app.request()` 可測（NFR1） |
| 資料庫 | SQLite（better-sqlite3，`data/app.db`）＋ Drizzle ORM | 固定技術棧；參數化查詢（NFR4.2）；測試可用記憶體資料庫（NFR1.2） |
| 驗證 | zod | 固定技術棧；查詢參數驗證（NFR4.3） |
| 讀 `.env` | Node.js 24 內建的 `.env` 讀取（`process.loadEnvFile`），不另裝套件；檔案不存在時視為未設定 | 少一個依賴；行為符合 `functional-spec.md` W1 |
| 測試 | Vitest（`npm test`） | 固定技術棧 |
| 格式與 lint | Prettier；ESLint＋typescript-eslint，開啟 `@typescript-eslint/no-explicit-any` | `team.md` Code Style |
| GitHub | U1 不安裝使用 `@octokit/rest`（U9 才使用）；只有介面與假 client | U1 範圍 |

不使用：Express、NestJS、Next.js、Prisma、TypeORM、React／Vue、Vite／webpack、Docker、agent 框架、JWT／OAuth 套件（`project.md` Forbidden）。

## 需求

| ID | 需求 | 驗證方式 |
|----|------|----------|
| NFR2.1 | `npx tsc --noEmit` 零錯誤；`tsconfig` 開 `strict: true` | 開 PR 前在本機執行 |
| NFR2.2 | 程式中不使用 `any`；ESLint 開 `@typescript-eslint/no-explicit-any` 並通過 | 開 PR 前執行 ESLint |
| NFR2.3 | `src/contracts/` 的型別是共用約定的正式內容（C1～C14），與 `contract-summary.md` 一致；其他程式只從這裡匯入共用型別 | PR 由三位 Dev 一起審（Q6） |
| NFR8.1 | 使用者看得到的文字（頁面、結果訊息、錯誤頁、終端機的啟動與錯誤訊息）全部繁體中文 | PR 審查；`app.request()` 測試檢查頁面標題 |
| NFR8.2 | 程式識別字英文 camelCase，型別與類別 PascalCase；列舉值為英文代碼（例如 `in_progress`），中文名稱另外對照 | ESLint 命名規則；PR 審查 |
