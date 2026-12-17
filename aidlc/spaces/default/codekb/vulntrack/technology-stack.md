# 技術棧（Technology Stack）

版本為 `package.json` 宣告的範圍（未開 `package-lock.json`）；設定檔本次只略讀（commit `f5bda7c`），版本沿用前一次掃描。套件用途與依賴方向見 `dependencies.md`。

## 語言與執行環境

| 項目 | 版本／設定 | 來源 |
|---|---|---|
| TypeScript | ^6.0.3；`strict`、`noUncheckedIndexedAccess`、`noImplicitOverride`、`noFallthroughCasesInSwitch`、`isolatedModules`；target／lib ES2023；`module: ESNext`、`moduleResolution: Bundler`；`jsx: react-jsx`、`jsxImportSource: hono/jsx`；`noEmit` | `tsconfig.json` |
| Node.js | 24 LTS（`process.loadEnvFile` 讀 `.env`） | `.nvmrc` |
| 模組系統 | ESM（`"type": "module"`） | `package.json` |
| 執行 TS | tsx ^4.23.16（`npm run dev` = `tsx src/server.ts`），不編譯 | `package.json` |
| 套件管理 | npm（只用 npm） | `package.json`、team.md |

## 執行期框架與函式庫

| 名稱 | 版本 | 角色 |
|---|---|---|
| hono | ^5.0.3 | Web 框架、Hono JSX SSR、`hono/secure-headers`、`hono/route`、`hono/html`、`hono/body-limit` |
| @hono/node-server | ^2.1.12 | `serve`、`serveStatic` |
| drizzle-orm | ^0.45.4 | SQLite 查詢產生器與 schema |
| better-sqlite3 | ^13.2.0 | 同步 SQLite 驅動；`data/app.db`（WAL） |
| zod | ^4.6.7 | 查詢參數、AWS 報告、SOC 通報驗證 |

## 開發工具

| 名稱 | 版本 | 角色 |
|---|---|---|
| vitest | ^5.1.2 | 測試（`vitest run`，`environment: node`） |
| eslint／@eslint/js | ^10.17.0／^10.0.1 | Lint（flat config） |
| typescript-eslint | ^8.75.0 | TS lint 規則 |
| eslint-config-prettier | ^10.2.0 | 關掉與 Prettier 衝突的規則 |
| globals | ^17.15.0 | Node 全域變數 |
| prettier | ^3.10.3 | 格式化（`printWidth: 100`） |
| @types/node、@types/better-sqlite3 | ^26.6.12、^9.6.0 | 型別 |

## 外部執行檔（只在實驗功能使用）

`git`、Claude Code CLI（`claude`）、`aws-agents-for-devsecops` plugin、AWS 認證；經 `execFile` 呼叫（`src/securityAgent/adapters.ts`），測試一律用假的實作。分析代理（`src/analysisAgent/claudeCodeRunner.ts`）也用本機 `claude`（不需要 plugin 與 AWS，執行檔名稱可設定），測試以假 `exec`／假 runner。

## 固定與禁止（project.md）

- 固定：Hono + Hono JSX + 手寫 `public/style.css`、tsx、Drizzle + better-sqlite3、zod、`@octokit/rest`、Vitest。
- 禁止：Express、NestJS、Next.js、Prisma、TypeORM、字串拼接 SQL、`any`、LangChain 等 agent 框架、JWT／OAuth、Docker、yarn／pnpm、React／Vue、Vite／webpack。Issue #20 指定直接呼叫 `claude` 子程序，因此不需要也不能引入 agent 框架。
- 注意：`@octokit/rest` 目前尚未安裝（U9 未做），GitHub 以示範 client 代替。
- 沒有前端 JavaScript、前端 build 或 CSS 預處理器（commit `f5bda7c` 時 `public/` 只有 `style.css`）。Issue #49 要加的 `public/agent-chat.js` 只能是手寫、不經 build 的瀏覽器 JS（不可引入 React／Vue、Vite／webpack）。
- 測試環境只有 Node（Vitest `environment: node`），`package.json` 沒有 jsdom／happy-dom 之類的 DOM 套件。
