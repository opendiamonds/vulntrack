# 技術棧（Technology Stack）

## 語言與執行環境

| 項目 | 版本／設定 | 來源 |
|---|---|---|
| TypeScript | ^6.0.3，`strict`＋`noUncheckedIndexedAccess`＋`noImplicitOverride`＋`noFallthroughCasesInSwitch`、`noEmit`、`moduleResolution: Bundler`、`jsx: react-jsx`＋`jsxImportSource: hono/jsx`；`include` 含 `src`、`test`、`scripts`、`*.config.ts` | `package.json`、`tsconfig.json` |
| Node.js | 24（LTS） | `.nvmrc` |
| 套件管理 | npm（`package.json`＋`package-lock.json`），ES modules | `package.json` |
| 執行 TypeScript | `tsx` 直接執行，不先編譯 | `package.json` scripts |

## 框架與函式庫

執行期與開發套件的完整版本表見 `dependencies.md`。主要選擇：

- Web：Hono＋`@hono/node-server`，Hono JSX 伺服器端渲染。
- 資料：Drizzle ORM＋better-sqlite3，SQLite 檔案 `data/app.db`。
- 驗證：zod。
- 前端：無框架、無前端 JavaScript、無前端 build；單一手寫 `public/style.css`。
- 測試：Vitest；HTTP 以 Hono `app.request()` 測試。
- 品質：ESLint（typescript-eslint）、Prettier。
- GitHub：目前只有示範 client；規格指定的 `@octokit/rest` 尚未安裝。

## 安裝與執行

```bash
npm install
cp .env.example .env    # 選擇性
npm run dev             # 開 http://127.0.0.1:3000
```

- 主機與埠固定為 `127.0.0.1:3000`，不能用環境變數修改；埠被占用時印「127.0.0.1:3000 已被其他程式使用，請先關閉它」並結束（`src/server.ts:20-22`、`:112-120`）。
- 第一次啟動自動建立 `data/` 與資料表，並載入 10 筆種子資料；終端機印「種子資料已載入：10 筆」「VulnTrack 已啟動：http://127.0.0.1:3000」（`src/logger.ts`）。
- 重設資料：停止伺服器、刪除 `data/app.db*` 後重新啟動。
- Ctrl+C 會關閉伺服器與資料庫連線。

## 環境變數（`.env`）

`.env` 由 Node 內建 `process.loadEnvFile` 讀取，不存在時視為全部未設定；`.env` 已列入 `.gitignore`，範本是 `.env.example`。

| 變數 | 格式 | 範本值 | 用途 |
|---|---|---|---|
| `GITHUB_TOKEN` | GitHub fine-grained personal access token（只授權示範 repo 的 Issues 讀寫、Pull requests 唯讀、Dependabot alerts 唯讀） | `dummy-token-for-skeleton` | 判斷 GitHub 是否已設定；正式 client 完成後用於呼叫 GitHub |
| `GITHUB_REPO` | `owner/repo` | `your-account/juice-shop` | 目標 repo；示範警示網址也用它組成 |

兩者都要有非空值才算已設定（`src/settings.ts:25-29`）。骨架階段不論 token 為何都用不連網的示範 client，所以複製範本後即可示範同步；沒有 `.env` 時按同步會顯示「尚未設定 GitHub token 或 repo」。

## 測試與品質指令

| 指令 | 內容 |
|---|---|
| `npm test` | `vitest run` |
| `npm run test:watch` | `vitest` |
| `npm run typecheck` | `tsc --noEmit`（等同 `npx tsc --noEmit`） |
| `npm run lint`／`npm run lint:fix` | `eslint .`／`eslint . --fix` |
| `npm run format`／`npm run format:check` | `prettier --write .`／`prettier --check .` |
| `npm run check` | 依序 typecheck → lint → format:check → test |

開 PR 前要求 `npm test`、`npx tsc --noEmit`、Prettier、ESLint 全部通過（`CLAUDE.md`）。本專案沒有 CI。
