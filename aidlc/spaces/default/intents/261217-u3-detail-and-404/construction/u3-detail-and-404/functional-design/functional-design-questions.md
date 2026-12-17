# U3 漏洞詳細頁與 404 — Functional Design 問題

> 依據：`unit-of-work.md`（U3）、`unit-of-work-story-map.md`（US6.3 只分給 U3）、`stories.md`（AC6.3.1、AC6.3.2）、`requirements.md`（FR1.3、NFR4）、`contract-summary.md`（C5、C7、C15）、`mockups.md`（S2-a、S2-d、S2-e、S6），以及 `main` 上已合併的骨架（U1）與版面改版程式碼。
> 已經定好、不再問的：路由 `GET /vulns/:id`；`VulnRegistry.getById` 回傳 `{ vuln, changes }`，U3 先回空的 `changes`（C7）；`:id` 不是正整數或超出範圍一律 404（S6）；匯入文字一律跳脫輸出（NFR4）；U3 不呼叫 `isOverdue`，逾期標籤由 U5 放進詳細頁（C5、R-02）。
> 這裡只問 U3 範圍內前面幾個階段沒有決定的事。

## Q1. [產品] 「狀態變更紀錄」在 U6 合併前要顯示什麼

AC6.3.1 要求詳細頁顯示狀態變更紀錄，但紀錄的資料表由 U6 建立，U3 合併時 `changes` 一定是空的。S2-a 的畫面在紀錄最下方有一列「2026-12-07 建立（新發現）」。

A. 顯示「狀態變更紀錄」區塊，第一列固定是「<建立日期> 建立（<初始狀態>）」，用漏洞的建立時間算出；U6 之後把真正的紀錄加在它上面（建議：與 S2-a 一致，U3 合併後畫面就完整）
B. 顯示區塊，內容寫「尚無狀態變更紀錄」，「建立」那一列由 U6 決定要不要加
C. U3 不顯示這個區塊，整個交給 U6
X. Other (please specify)

[Answer]: B

## Q2. [產品] 已有關聯 Issue 時，U3 要不要先顯示 Issue 連結

AC6.3.1 要求顯示「關聯 Issue 連結」。資料欄位 `issueNumber`、`issueUrl` 已在 U1 的資料表裡，但開 Issue 的區塊（按鈕與各種停用原因，S2-c）屬於 U13。

A. U3 顯示「GitHub Issue」區塊：有 Issue 時顯示「#編號 連結 ↗」，沒有時顯示「尚未開 GitHub Issue」；U13 之後在同一個區塊加上按鈕與原因文字（建議：AC6.3.1 在 U3 就能驗收）
B. U3 只預留一個空的區塊位置，連結與按鈕都由 U13 做
X. Other (please specify)

[Answer]: A

## Q3. [產品] 「編輯／補齊分級」按鈕在 U7 合併前要不要出現

S2-a 有「編輯」按鈕，S2-d 待分級時改成「補齊分級」，兩者都連到 `GET /vulns/:id/edit`，但這個頁面屬於 U7。U7 合併前按下去會是 404。

A. U3 不放按鈕，只在頁首預留位置；U7 加上按鈕與「已關閉時不顯示」的判斷（建議：不出現點了會壞的連結）
B. U3 先放按鈕（含待分級時的文字切換、已關閉時隱藏），U7 合併前點了會 404
X. Other (please specify)

[Answer]: A

## Q4. [開發] 對不存在的漏洞送出操作時的 404 由誰處理

AC6.3.2 寫「開啟詳細頁或對它送出任何操作（編輯、改狀態、開 Issue）都回 404」。這三種操作的路由分別屬於 U7、U6、U13，U3 合併時它們還不存在。

A. U3 提供共用的兩樣東西：解析 `:id` 的函式（不是正整數就當成不存在）與 S6「找不到這筆漏洞」頁面；U3 只測 `GET /vulns/:id` 的 404；U6、U7、U13 的路由各自用這兩樣東西，並在各自的測試中驗證自己那個操作的 404（建議）
B. 同 A，另外 U3 先註冊一個萬用路由，把 `/vulns/:id/` 底下所有還不存在的路徑都回 404
X. Other (please specify)

[Answer]: B

## Q5. [開發] 「是否逾期」這條驗收條件在追蹤表中怎麼記

AC6.3.1 包含「是否逾期」，但依 C5 與 Units Generation 的 R-02，詳細頁的逾期標籤由 U5 放進來，U3 不呼叫 `isOverdue`。`unit-of-work-story-map.md` 的 US6.3 那一列只有 U3，所以追蹤檢查不允許把它直接交給 U5。

A. AC6.3.1 記為 `OK`，`functional-spec.md` 寫明：除了逾期標籤，其餘欄位都由 U3 顯示；逾期標籤的位置由 U3 預留，內容由 U5 依 US2.4（AC2.4.x）放入（建議：逾期本身由 US2.4 驗收）
B. AC6.3.1 記為 `Deferred`，目標寫 U5 的 Code Generation，等 U5 合併後才算完成
X. Other (please specify)

[Answer]: B
