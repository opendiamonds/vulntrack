# U1 骨架 NFR Requirements 問題

> Unit：`u1-walking-skeleton`。依據：`requirements.md` NFR1～NFR10、`contract-summary.md`、本 Unit 的 `functional-spec.md` 與 `rules.md`。
> 已經定案、不再問的：只聽 127.0.0.1:3000（NFR6）、token 只從 `.env` 讀且不外流（NFR3）、Hono JSX 跳脫與參數化查詢（NFR4）、GitHub 每次呼叫 10 秒逾時（NFR5，U9 實作）、log 不寫個資與匯入內容（NFR9）、測試用假 client 與記憶體 SQLite（NFR1）、技術棧固定（`vision.md` §7）。下面只問會影響骨架、前面還沒決定的地方。

## Q1. [資安] 骨架要不要擋「別的網站偷偷送表單到本機」？

VulnTrack 沒有登入，只聽 127.0.0.1。但你在瀏覽器開著其他網站時，那個網站仍可以讓瀏覽器對 `http://127.0.0.1:3000/sync` 送出 POST 表單（跨站請求偽造，CSRF）；之後 U6、U7 的改狀態、編輯也是 POST。骨架建立的 `createApp(deps)` 是所有路由共用的入口，在這裡加一次檢查，之後每個 Unit 都自動套用。

A. 在 `createApp` 加一層共用檢查：所有 POST 請求的 `Origin`（沒有時看 `Referer`）必須是 `http://127.0.0.1:3000`，`Host` 必須是 `127.0.0.1:3000`，否則回 403 與中文說明頁；測試以 `app.request()` 驗證被擋與通過兩種情況
B. 只檢查 `Origin`／`Referer`，不檢查 `Host`
C. 不做；單人本機使用，記為已接受的風險
X. Other (please specify)

[Answer]: C

## Q2. [品質] 「1,000 筆時列表 1 秒內回應」（NFR10）要在骨架就驗證，還是留給 U4？

U1 的列表一次列出全部、不分頁；分頁與篩選由 U4 加入（每頁 50 筆）。NFR10 的驗收寫在 U4 與 U8。

A. 留給 U4：U1 只確保列表查詢用到 priority、due_date 索引，不寫效能測試
B. U1 就加一個測試：寫入 1,000 筆後 `GET /` 在 1 秒內回應（之後 U4 改成分頁版本再驗一次）
X. Other (please specify)

[Answer]: A

## Q3. [維運] 骨架在終端機要印出哪些紀錄？

本專案不部署、沒有監控系統，紀錄只在跑 `npm run dev` 的終端機上看。NFR9 限制不能寫個資、token、匯入內容。

A. 只印必要事件：啟動成功（網址）、種子資料已載入（筆數）、同步結果（新增筆數或錯誤類別代碼）、程式錯誤（錯誤類別與路由，不含內容）；不印每個請求
B. A 的全部，再加每個請求一行（方法、路徑、狀態碼、耗時；不含查詢參數）
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- 跨站請求偽造（CSRF）：骨架不加 Origin／Host 檢查；單人本機使用，記為已接受的風險，寫進 security-requirements（Q1）。
- 效能：NFR10 的 1,000 筆 1 秒內留給 U4（與 U8）驗收；U1 只確保列表查詢用到 priority、due_date 索引，不寫效能測試（Q2）。
- 紀錄：終端機只印必要事件：啟動成功、種子資料已載入、同步結果（筆數或錯誤類別）、程式錯誤（類別與路由）；不印每個請求（Q3）。

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
