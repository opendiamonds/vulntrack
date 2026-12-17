# U2 `u2-shared-layout` 效能需求

> 依據：`requirements.md` NFR10（列表與總覽頁在 1,000 筆資料時伺服器回應 1 秒內）、`functional-spec.md` R1～R5。
> U2 只新增純渲染元件與樣式，不新增資料存取、外部呼叫或瀏覽器端程式。

| ID | 需求 | 通過條件 |
|----|------|----------|
| NFR10.7 | 共同版面元件（`SiteNav`、`NoticeArea`、`PriorityBadge`、`Button`）只依參數渲染，不讀資料庫、不呼叫外部服務、不讀檔 | 程式審查：`src/web/components.tsx` 與 `layout.tsx` 不匯入 registry、db、GitHub client 或 `node:fs` |
| NFR10.8 | 每頁只載入一個樣式表 `/style.css`，不新增字型、圖片或其他靜態資源請求 | `GET /` 的 HTML 中只有一個 `<link rel="stylesheet">`，沒有 `<script>` 與外部字型 |
| NFR10.9 | 列表頁改用 `PriorityBadge` 與 `Button` 後，NFR10 的 1 秒目標不受影響 | 既有列表測試保持綠；元件為同步純函式，每筆資料只多一個 `<span>` |

## 不適用

- 吞吐量、延遲預算、資源上限：U2 沒有新的請求處理流程。
- 瀏覽器端效能：沒有瀏覽器端 JavaScript（CSP `script-src 'none'`）。
