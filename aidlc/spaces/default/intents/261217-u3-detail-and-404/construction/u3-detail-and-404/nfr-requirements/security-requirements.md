# U3 詳細頁與 404：資安需求

> Unit：`u3-detail-and-404`（kind `ui`）。依據：`requirements.md`（NFR3、NFR4、NFR6、NFR9）、`contract-summary.md`（C1、C2、C7、C15）、本 Unit 的 `functional-spec.md`（W1～W4、第 6、7 節）與 `frontend-components.md`（2.5、2.6、2.8），以及 U1 的 `security-requirements.md`（NFR3.2、NFR4.1、NFR6.1、NFR6.2）。
> 每條需求沿用 inception 的 NFR 編號再加子編號。U1 已訂的編號不重用，U3 從下一個子編號接續。

## 威脅情境

詳細頁是第一個把單筆漏洞的**全部**欄位（含來源連結與 Issue 網址）顯示出來的畫面；這些值可能來自 GitHub 匯入，屬於不受信任的資料。U3 只有讀取（GET）的頁面，萬用路由對任何方法都只回 404，不寫任何資料。

| 威脅 | U3 的處理 | 需求 |
|------|-----------|------|
| 匯入的標題、受影響系統、處理人含 HTML 或 script | 一律以 JSX 一般插值跳脫輸出 | NFR4.5 |
| 來源連結或 Issue 網址是 `javascript:`、`data:` 等網址 | 只有 `http://`、`https://` 開頭才輸出成連結，其他值以純文字顯示 | NFR4.6 |
| 外部連結頁面透過 `window.opener` 控制本站分頁 | 外部連結加 `rel="noopener noreferrer"` | NFR4.7 |
| 網址的 `:id` 塞入非數字、超長數字或 SQL 片段 | `parseVulnId` 只接受正規的正整數，其他一律視為不存在 | NFR4.8 |
| 404 頁把網址內容回顯出來（反射型 XSS） | S6 不顯示任何網址內容 | NFR4.9 |
| 找不到時洩漏內部資訊 | 回固定的 S6 頁；資料庫錯誤交給 `app.onError` 的一般錯誤頁 | NFR4.10 |
| token 出現在頁面 | 詳細頁與 S6 不讀取 GitHub 設定 | NFR3.4 |
| log 寫入漏洞內容 | 找不到不寫 log；錯誤 log 只寫錯誤類別與路由樣式 | NFR9.4 |

## 需求

| ID | 需求 | 驗證方式 |
|----|------|----------|
| NFR3.4 | 詳細頁與 S6 不讀取 `AppSettings.github()` 或任何 token；回應內容不含 token 字串（沿用 NFR3.2） | 測試：以含 token 的設定建立 app，`GET /vulns/1` 與 `GET /vulns/999` 的回應都不含該 token 字串 |
| NFR4.5 | 標題、受影響系統、處理人、來源連結文字等所有欄位以 Hono JSX 一般插值輸出，不使用 `raw()`、`dangerouslySetInnerHTML` 或 `html` 樣板的未跳脫插入（沿用 NFR4.1） | 測試：標題為 `<script>alert(1)</script>` 時，回應含 `&lt;script&gt;` 且不含原始 `<script>alert(1)`；PR 審查 |
| NFR4.6 | `sourceUrl`、`issueUrl` 只在以 `http://` 或 `https://` 開頭（不分大小寫比對前綴）時輸出成 `<a href>`；其他值（例如 `javascript:alert(1)`）以跳脫後的純文字顯示，不產生 `href` | 測試：`sourceUrl` 為 `javascript:alert(1)` 時，回應中沒有 `href="javascript:`，且該文字以純文字出現 |
| NFR4.7 | 外部連結加 `target="_blank" rel="noopener noreferrer"`（`functional-spec.md` 第 6 節） | 測試：有 Issue 時，Issue 連結帶這兩個屬性 |
| NFR4.8 | `parseVulnId` 只接受符合 `^[1-9][0-9]*$` 的字串，且 `Number(raw)` 不超過 `Number.MAX_SAFE_INTEGER`（以 `Number.isSafeInteger` 判斷；長度超過 16 位數的字串可先直接回 `null`）；其餘回 `null`，呼叫端回 404，不回 400 或 500。資料庫查詢只收到已轉好的整數 | 測試：表格式測試涵蓋 `functional-spec.md` W3 全部列，另加 `9007199254740992`（超出 1）與 `1;DROP TABLE` |
| NFR4.9 | S6 頁面不顯示網址中的任何文字（包含 `:id` 與子路徑） | 測試：`GET /vulns/%3Cb%3Exss%3C%2Fb%3E` 回 404，回應不含 `<b>xss` 也不含 `&lt;b&gt;xss` |
| NFR4.10 | 找不到以結果物件（`not_found`）表示並回固定的 S6；資料庫錯誤不攔截，由 `app.onError` 回一般錯誤頁，不把錯誤訊息或堆疊放進回應（沿用 `main` 上的錯誤頁） | 測試：S6 回 404 且內容是「找不到這筆漏洞」；錯誤頁由既有測試涵蓋 |
| NFR9.4 | 404 是預期中的情況，不寫 log；U3 程式不 log 漏洞欄位內容 | PR 審查 |

## 已接受與不適用

- **CSRF**：沿用 U1 的 NFR6.2（已接受的風險）。U3 沒有會改資料的請求：萬用路由對 `POST /vulns/:id/*` 也只回 404，不新增風險。
- **只聽 127.0.0.1**（NFR6）：由 U1 的 NFR6.1 處理，U3 不改啟動程式。
- **登入、角色權限**：本專案不做（`requirements.md` §6）。
- **GitHub 呼叫**（NFR5）：U3 不呼叫 GitHub。
