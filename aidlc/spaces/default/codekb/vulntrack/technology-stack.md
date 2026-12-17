# Technology Stack — VulnTrack

## 語言與執行環境

| 項目 | 版本／設定 | 來源 |
|---|---|---|
| Node.js | 24 LTS | `.nvmrc` |
| TypeScript | ^6.0.3；`strict`、`noUncheckedIndexedAccess`、`noImplicitOverride`、`noFallthroughCasesInSwitch`；`target`／`lib` ES2023；`module` ESNext、`moduleResolution` Bundler；`jsx: react-jsx` + `jsxImportSource: hono/jsx`；`noEmit` | `tsconfig.json` |
| 模組格式 | ESM（`"type": "module"`） | `package.json` |
| 執行方式 | `tsx` 直接執行（無建置產物） | `npm run dev` |
| 套件管理 | npm（只用 npm；提交 `package-lock.json`） | `package.json`、`project.md` |

## 執行期相依

| 套件 | 版本 | 用途 |
|---|---|---|
| hono | ^5.0.3 | 路由、JSX SSR、`secureHeaders`、`bodyLimit`、`html`、`routePath` |
| @hono/node-server | ^2.1.12 | Node HTTP 伺服器、`serveStatic` |
| drizzle-orm | ^0.45.4 | SQLite schema 與查詢產生器 |
| better-sqlite3 | ^13.2.0 | 同步 SQLite 驅動（原生模組） |
| zod | ^4.6.7 | 查詢參數與報告驗證 |

## 開發相依

| 套件 | 版本 | 用途 |
|---|---|---|
| vitest | ^5.1.2 | 測試（node 環境） |
| tsx | ^4.23.16 | 直接執行 TS |
| typescript | ^6.0.3 | 型別檢查 |
| eslint | ^10.17.0 | lint |
| @eslint/js | ^10.0.1 | 建議規則 |
| typescript-eslint | ^8.75.0 | TS lint |
| eslint-config-prettier | ^10.2.0 | 關閉與 Prettier 衝突的規則 |
| prettier | ^3.10.3 | 格式化（`printWidth: 100`） |
| globals | ^17.15.0 | Node 全域 |
| @types/node | ^26.6.12 | 型別 |
| @types/better-sqlite3 | ^9.6.0 | 型別 |

## 尚未加入但已規定的技術

- `@octokit/rest`：`project.md` 的固定技術棧之一；U9 前以 `src/github/demoGitHubClient.ts` 代替，尚未安裝。

## 前端

- 伺服器端渲染 HTML，沒有前端框架、沒有前端 build、沒有 JavaScript（CSP `script-src 'none'`）。
- 手寫 `public/style.css`；不用 inline style 或 `<style>`。
- `<html lang="zh-Hant">`；所有畫面文字為繁體中文。

## 資料儲存

- SQLite 檔案 `data/app.db`（WAL）；測試用 `:memory:`。
- schema 由 Drizzle 定義，`ensureSchema` 啟動時自動建表／補欄位，沒有遷移檔或 drizzle-kit。

## 外部工具（實驗功能，預設停用）

- git（淺層 clone）、Claude Code CLI（`claude -p`）+ `aws-agents-for-devsecops` plugin + AWS 認證；由 `.env` 的 `SECURITY_AGENT_*` 設定。

## 禁止使用（`project.md`）

Express、NestJS、Next.js、Prisma、TypeORM、LangChain 等 agent 框架、金流／寄信 SDK、JWT／OAuth 套件、Docker、雲端部署、CI/CD、yarn、pnpm、React、Vue、Vite、webpack。

## 工具指令（`package.json` scripts）

`dev`、`test`（`vitest run`）、`test:watch`、`typecheck`（`tsc --noEmit`）、`lint`、`lint:fix`、`format`、`format:check`、`check`（typecheck → lint → format:check → test）。
