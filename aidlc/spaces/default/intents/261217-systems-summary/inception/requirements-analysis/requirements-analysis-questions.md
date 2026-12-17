# Requirements Analysis 問題

> 本次由 agent-loop 執行：使用者事先授權全自動，問題依 Issue #15 的驗收標準與既有程式慣例自行作答；PR 合併由人把關。

## Question 1
「未關閉」的狀態集合要定義在哪裡？

A. 在 `src/contracts/domain.ts` 新增共用常數 `openVulnStatuses`（`new`、`in_progress`、`fixed`），只新增、不改既有列舉
B. 只在 `/systems` 路由內寫死
C. 在 `VulnRegistry` 實作內部定義、不對外公開
X. Other (please specify)

[Answer]: A（Issue #15 AC2 已定義「新發現、處理中、已修復」為未關閉；集中成一個常數讓之後的總覽頁、逾期判斷共用。不改 `VulnStatus` 列舉本身，PR 說明註明供 Dev 2 確認。）

## Question 2
受影響系統如何分組？

A. 以儲存的 `affectedSystem` 字串完全相同分組（寫入時已去頭尾空白），不另做大小寫或全半形正規化
B. 不分大小寫分組
C. 正規化全半形與空白後分組
X. Other (please specify)

[Answer]: A（Issue 未要求正規化；「系統清單維護」列為不在範圍。Dependabot 匯入的「套件（manifest）」名稱會各自成一列，屬已知行為。）

## Question 3
排序的最後一層「依系統名稱排序」用哪種比較？

A. 依字串的 Unicode 碼位由小到大（`a < b`），結果與執行環境的語系無關，測試可重現
B. `localeCompare(…, "zh-Hant")`
C. 依筆畫
X. Other (please specify)

[Answer]: A（可重現；AC3 只要求名稱為最後一層，未指定語系規則。）

## Question 4
彙總查詢放在哪一層？

A. 在 `VulnRegistry`（C7）介面新增 `summarizeOpenBySystem()`，以 Drizzle `groupBy` 與條件加總查詢；排序在純函式中完成；路由只呼叫登錄
B. 路由直接查 `deps.db`
C. 路由呼叫 `list()` 後在記憶體中彙總
X. Other (please specify)

[Answer]: A（ADR-002：VulnRegistry 是唯一讀寫漏洞表的元件；SQL 一律經 Drizzle。）

## Question 5
導覽列的「受影響系統」連結與目前頁面標示？

A. `NavItem` 新增 `"systems"`，連結為 `${rootPrefix(c.req.path)}systems`，在 `/systems` 時帶 `aria-current="page"`，排在「漏洞列表」之後
B. 只在 `/systems` 頁顯示連結
X. Other (please specify)

[Answer]: A（Issue #15 AC7。）

## Question 6
新檔案的相對匯入要不要帶 `.js` 副檔名？

A. 與同層既有核心程式（`src/web/`、`src/registry/`、`test/web/`）一致，不帶副檔名
B. 依 `team.md` 一律帶 `.js`
X. Other (please specify)

[Answer]: A（同一資料夾內保持一致；`team.md` 與核心程式的差異已記在 codekb，另開議題處理，不在本 Issue 範圍。）
