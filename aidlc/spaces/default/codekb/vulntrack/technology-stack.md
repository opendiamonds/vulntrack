# 技術棧（vulntrack）

| 類別 | 技術 | 版本（`package-lock.json` 鎖定） | 來源 |
|------|------|------|------|
| 語言 | TypeScript（`strict`、`noUncheckedIndexedAccess`、`noImplicitOverride`、`noFallthroughCasesInSwitch`、`isolatedModules`） | 6.0.3 | `tsconfig.json` |
| 執行環境 | Node.js 24 LTS，ESM（`type: module`），target ES2023 | 24 | `.nvmrc`、`package.json` |
| 套件管理 | npm（`package-lock.json` 已提交） | — | |
| 執行 TS | tsx | 4.23.16 | devDependency |
| 輸入驗證 | zod | 4.6.7 | 唯一 dependency |
| 測試 | Vitest（node 環境） | 5.1.2 | `vitest.config.ts` |
| Lint | ESLint flat config + typescript-eslint + eslint-config-prettier + @eslint/js + globals | 10.17.0 / 8.75.0 / 10.2.0 / 10.0.1 / 17.15.0 | `eslint.config.js` |
| 格式化 | Prettier（`printWidth: 100`） | 3.10.3 | `.prettierrc.json` |
| 型別 | @types/node | 26.6.12 | |
| 外部程式（執行期） | git、Claude Code CLI（`claude`）、`aws-agents-for-devsecops` plugin、AWS CLI（由 plugin 經 Claude Code 呼叫） | 未鎖定（spike 記錄 plugin v1.1.0、AWS CLI 2.43.7） | `adapters.ts`、`docs/spikes/oq4-security-agent-plugin.md` |

## 規格固定但尚未安裝

Hono + `@hono/node-server` + Hono JSX（`tsconfig.json` 已設 `jsxImportSource: "hono/jsx"`）、Drizzle ORM + better-sqlite3（`data/app.db`）、`@octokit/rest`、手寫 `public/style.css`（`vision.md` §7）。

## 禁用（專案規則）

Express、NestJS、Next.js、Prisma、TypeORM、字串拼接 SQL、`any`、LangChain 等 agent 框架、JWT／OAuth 套件、Docker、CI/CD、yarn／pnpm、React／Vue、Vite／webpack。目前依賴皆符合。

## 設定（環境變數，`.env.example`）

`GITHUB_TOKEN`、`GITHUB_REPO`、`SECURITY_AGENT_ENABLED`（預設 false）、`SECURITY_AGENT_ALLOWED_OWNERS`、`SECURITY_AGENT_SPACE_ID`、`SECURITY_AGENT_REGION`（預設 us-east-1）、`SECURITY_AGENT_PLUGIN_DIR`。目前只有 `scripts/scan-once.ts` 讀取；尚無集中的設定載入模組（`src/config.ts` 預定）。
