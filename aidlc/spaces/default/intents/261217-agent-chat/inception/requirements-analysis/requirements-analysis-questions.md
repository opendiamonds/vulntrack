# Requirements Analysis 問題

Issue #49 的驗收標準已經很完整。以下只問掃描時發現、會影響做法的五點。

## Q1. CSP 放寬的範圍

`script-src 'none'` 目前寫在 `src/app.ts`，套用到全站。另外有幾個測試斷言其他頁面不含 `<script`。

A. 只在 `/agent` 頁的回應放寬為 `script-src 'self'`，其他頁面維持 `'none'`（建議：攻擊面最小，其他頁面的測試不用改）
B. 全站改為 `script-src 'self'`，只在 `/agent` 頁載入 script
C. 全站改為 `'self'`，並更新三個斷言 `'none'` 的測試
X. Other (please specify)

[Answer]: A

## Q2. 前端 JS 的測試方式

Vitest 目前沒有 DOM 環境；Issue AC10 要求以 jsdom 或等效方式測送出、輪詢結束、`textContent` 呈現三件事。

A. 新增 `jsdom` 為 devDependency，只給 `test/` 用，以 Vitest 的 per-file `@vitest-environment jsdom` 測 `public/agent-chat.js`（建議：最貼近瀏覽器、不影響產品執行）
B. 不新增套件：把 `agent-chat.js` 的邏輯寫成接受注入 `document`／`fetch` 的函式，以手寫的假 DOM 測
C. 只測 JSON API，前端 JS 由 PO 手動在瀏覽器驗收
X. Other (please specify)

[Answer]: A

## Q3. 回答的排版

代理的回答常有 Markdown 表格與清單。AC6 規定一律用 `textContent`、不用 `innerHTML`。

A. 安全地排版 Markdown 的標題、清單、表格、粗體與行內程式碼：自己用 `createElement` 產生元素，文字一律用 `textContent`；其他內容照純文字保留換行（建議）
B. 只用純文字，保留換行，不排版
X. Other (please specify)

[Answer]: A

## Q4. 對話編號放在哪裡（關係到 AC7 沒有 JS 也能用）

A. 放在網址查詢字串 `./agent?c=<對話編號>`：表單送出後 303 導回同一個網址，沒有 JS 也看得到同一個對話的多輪內容；按「開新對話」導到不帶 `c` 的 `./agent`（建議：不用 cookie、好測）
B. 放在 cookie
X. Other (please specify)

[Answer]: A

## Q5. JSON API 的請求限制與輪詢

A. JSON 端點只接受 `Content-Type: application/json`，並且必須同源（`Sec-Fetch-Site: same-origin`，或 `Origin` 與 Host 相同）；前端每 1.5 秒輪詢一次，回答完成或失敗後停止（建議）
B. 只檢查同源，不限制 Content-Type；輪詢每 3 秒
X. Other (please specify)

[Answer]: A
