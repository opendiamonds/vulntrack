# U3 詳細頁與 404：技術棧決定

> Unit：`u3-detail-and-404`（kind `ui`）。依據：`requirements.md`（NFR1、NFR2、NFR7、NFR8）、`project.md` Mandated／Forbidden、`team.md` Code Style 與 Testing Posture、`contract-summary.md`（C1、C7、C8、C15）、本 Unit 的 `functional-spec.md`（第 2、3、10 節）與 `frontend-components.md`，以及 U1 的 `tech-stack-decisions.md`。
> 技術棧在 `vision.md` §7 已固定，U1 已記下怎麼用；U3 **不新增任何套件**，這裡只記 U3 的用法與要求。

## 選用

| 項目 | 選用 | 理由 |
|------|------|------|
| 路由 | Hono 的 `app.get("/vulns/:id")` 與 `app.all("/vulns/:id/*")` | 固定技術棧；萬用路由要涵蓋所有方法（W4） |
| 畫面 | Hono JSX 伺服器端渲染，沿用 `src/web/layout.tsx` 的 `Layout`、`renderErrorPage` 的作法與 `rootPrefix` | 固定技術棧；預設跳脫（NFR4.5）；相對網址 |
| 樣式 | 在 `public/style.css` 新增少量詳細頁類別，不改既有類別；不加 inline style、`<style>` 或 JavaScript | CSP；不引入前端框架或 build |
| 資料存取 | Drizzle ORM 以主鍵查詢（`getById`） | 參數化查詢；NFR10.4 |
| id 解析 | 手寫 `parseVulnId`（正規表示式＋`Number.isSafeInteger`），不用 zod 的 `coerce` | `z.coerce.number()` 會接受 `1e3`、`007`、空白等，不符合 W3；手寫更直接 |
| 測試 | Vitest＋`app.request()`，獨立的記憶體 SQLite | 固定技術棧；NFR1 |

不使用：Express、NestJS、Next.js、Prisma、TypeORM、React／Vue、Vite／webpack、Docker、agent 框架（`project.md` Forbidden）。

## 需求

| ID | 需求 | 驗證方式 |
|----|------|----------|
| NFR1.10 | U3 的測試經 `createApp(fakeDeps)` 與 `app.request()` 執行，每個測試使用獨立的記憶體 SQLite（或記憶體 registry）；不呼叫 GitHub | `npm test` |
| NFR1.11 | 測試涵蓋 `functional-spec.md` 第 10 節全部列，以及 vision §5 必測項「不存在的漏洞回 404」；另加：萬用路由在 `GET /vulns/:id` 之後、靜態檔案之前生效（`GET /vulns/1/anything`、`POST /vulns/999/status` 回 404，`GET /vulns/1` 仍回 200，`/style.css` 仍可取得） | `npm test` |
| NFR1.12 | 萬用路由放在獨立的註冊函式（例如 `registerVulnNotFound`），在 `app.ts` 中最後註冊、在 `serveStatic` 之前；`GET /vulns/:id` 放在 `registerDetail`。U6、U7、U13 的路由註冊在 `registerVulnNotFound` 之前（回應 Functional Design 審查的主要意見） | 測試（NFR1.11）；PR 審查 |
| NFR2.4 | `npx tsc --noEmit` 零錯誤；不使用 `any`；`getById` 的回傳型別是 C7 的 `Result<{ vuln: Vulnerability; changes: StatusChange[] }, "not_found">`；元件 props 有明確型別 | `npx tsc --noEmit`；ESLint |
| NFR7.5 | 詳細頁的來源名稱只經 `SourceCatalog.getSource(code)` 取得；畫面與 `getById` 不依來源分支（待分級缺的欄位依漏洞自己的資料判斷） | PR 審查；既有的額外假來源測試保持綠 |
| NFR8.3 | 詳細頁與 S6 所有使用者看得到的文字為繁體中文（含 `<title>`、螢幕閱讀器文字「（開新分頁）」）；識別字英文 camelCase，元件 PascalCase | 測試檢查主要文字；PR 審查 |

## 不適用於 U3

- **NFR5 對外連線**：U3 不呼叫 GitHub。
- **NFR6 只在本機**：由 U1 處理。
