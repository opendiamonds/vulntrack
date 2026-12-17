# U2 `u2-shared-layout` 效能設計

> 依據：`nfr-requirements/performance-requirements.md`（NFR10.7～10.9）。

## 1. 純渲染元件（NFR10.7）

`SiteNav`、`NoticeArea`、`PriorityBadge`、`Button` 都是同步函式元件：輸入 props，回傳 JSX。`src/web/components.tsx` 只匯入 `hono/jsx` 型別、`../contracts` 的 `Priority` 型別與 `./layout` 的 `NavItem` 型別（或反向由 `layout.tsx` 匯入 `SiteNav`）；不匯入 registry、db、GitHub client 或 `node:fs`。沒有快取需求：渲染成本與一個 `<span>` 相當。

## 2. 單一樣式表（NFR10.8）

- 版面仍只有 `<link rel="stylesheet" href="{prefix}style.css">`；不加字型、圖示檔或第二個樣式表。
- 新增的 CSS（`.visually-hidden`、`.notice-title`、`.button-secondary`、停用樣式、焦點選擇器、兩個斷點）約 80 行，`style.css` 仍在 10 KB 以內，由 `serveStatic` 直接送出。
- 測試：`app.request("/")` 的 HTML 中 `rel="stylesheet"` 只出現一次，且不含 `<script`。

## 3. 列表頁不變慢（NFR10.9）

列表頁每列以 `<PriorityBadge priority={v.priority} />` 取代手寫的 `<span>`，同步按鈕改用 `<Button>`；查詢次數不變（仍是一次 `list`）。NFR10 的 1 秒目標由既有列表測試與 U4 的效能檢查涵蓋，U2 不另加效能測試。
