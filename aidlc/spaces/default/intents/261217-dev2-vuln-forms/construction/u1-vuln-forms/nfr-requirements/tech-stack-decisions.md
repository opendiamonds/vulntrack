# 技術選擇：u1-vuln-forms

不新增任何套件；全部沿用 codekb `technology-stack.md` 記錄的既有技術棧與 `project.md` 的固定技術棧。依 `functional-spec.md` 與 `contract-summary.md`。

| 用途 | 選擇 | 理由 |
|---|---|---|
| 路由與表單處理 | Hono（`@hono/node-server`），`c.req.parseBody()` 讀表單 | 既有；表單以 `application/x-www-form-urlencoded` 送出 |
| 畫面 | Hono JSX 伺服器端渲染 | 既有；預設跳脫（NFR1.4），不需前端 build |
| 表單驗證 | zod | 既有依賴；在伺服器端驗證所有欄位（NFR1.1） |
| 資料存取 | Drizzle ORM + better-sqlite3 | 既有；`update` 以 Drizzle 參數化更新（NFR1.3） |
| 樣式 | 手寫 `public/style.css`，新增 `form-` 類別 | 既有；不引入 CSS 框架 |
| 測試 | Vitest + `app.request()` + 記憶體 SQLite | 既有測試工具與輔助函式（`test/helpers/createTestApp.ts`、`createTestDb.ts`） |
| 語言 | TypeScript `strict`（含 `noUncheckedIndexedAccess`），不用 `any` | 既有 tsconfig 與 ESLint 規則 |

## 不採用

- 前端框架或前端驗證腳本：違反 `project.md` Forbidden 與現行 CSP（`script-src 'none'`）。
- 新的驗證或表單套件：zod 已足夠，不增加依賴。
