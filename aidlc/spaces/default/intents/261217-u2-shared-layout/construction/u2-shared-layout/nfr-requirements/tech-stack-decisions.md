# U2 `u2-shared-layout` 技術選擇

> 依據：`project.md` Mandated／Forbidden、`team.md` Code Style 與 Testing Posture、`requirements.md` NFR1、NFR2、NFR8。
> U2 不引入新套件；以下只記錄本 Unit 怎麼用既有技術棧。

| ID | 決定 | 理由 | 考慮過的替代 |
|----|------|------|--------------|
| NFR2.5 | 元件以 Hono JSX 函式元件寫在新檔 `src/web/components.tsx`；props 以明確型別宣告，`NavItem`、`NoticeTone`、`ButtonVariant` 用字串字面聯集，不用 `any` | 型別檢查擋下不合法參數，`npx tsc --noEmit` 零錯誤 | 把元件全放進 `layout.tsx`：檔案變大、U4 以後各 Unit 都改同一檔，衝突多 |
| NFR2.6 | `Button` 除了 `variant`、`disabled`、`describedBy`、`testId` 外，另接受可選的 `name`、`value`、`form`，並一律 `type="submit"`（審查 Minor 1） | U4（篩選）、U6（改狀態）、U7（表單）可能需要以 `name`／`value` 分辨按鈕，先開好欄位就不必再改元件；沒有瀏覽器端程式，按鈕只會用在表單送出 | 以 `...rest` 接受任意屬性：失去型別約束，也可能被塞進 `style` |
| NFR1.13 | 測試用 Vitest：元件以 Hono JSX 直接渲染成字串比對；列表頁與樣式表經 `createApp(fakeDeps)` 與 `app.request()` | 符合 `project.md` Mandated；不呼叫真正的 GitHub，使用既有假 client 與記憶體 SQLite | 加 DOM 測試工具（jsdom、Testing Library）：新增依賴，伺服器端渲染不需要 |
| NFR1.14 | 樣式只寫在手寫的 `public/style.css`，斷點只用 `max-width: 767px` 與 `max-width: 1024px` | `project.md` 禁止前端框架與 build 工具 | CSS 前處理器或 utility 框架：被禁止 |
| NFR8.10 | 識別字英文 camelCase／PascalCase（`SiteNav`、`PriorityBadge`、`describedBy`）；畫面文字繁體中文 | `project.md` Mandated | — |

## 不適用

- 資料庫、外部 API、部署：U2 不涉及。
