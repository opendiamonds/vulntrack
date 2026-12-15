# Functional Design 問題：U1 u1-priority-rules（Issue #6）

## 設計計畫

- **這個 Unit 實作**：US2.1、US2.2、US2.5（優先級與期限的部分）、US2.3（只有規則部分）。契約是 C1 共用結果型別與 C2 `classify`、`computeDueDate`、`remediationDays`。
- **已定、會直接沿用的**：
  - 16 列對照表（FR2.1）、四級天數，以及期限從發現日起算（FR2.2）。
  - 非法日期回傳錯誤「發現日期不是有效的日期」（A23）。
  - 日期只用日曆日計算（A21）。
  - 純函式、不讀時鐘（ADR-003）。
  - 待分級要回傳缺值欄位（契約 C2）。
- **這裡要定的**：
  - 錯誤要不要有固定代碼（Contract Design 審查 R-02）。
  - 缺值和「未判斷」怎麼判斷（Domain Design 審查 R-04）。
  - 檢查點接列表頁的歸屬（Units Generation 審查 R-01）。

## Q1. [架構師] 錯誤結果要不要附固定的錯誤代碼？

背景：目前錯誤只有 `field` 和中文 `message`。金泓的同步、彥志的頁面如果要分辨是哪一種錯誤，就只能比對中文字串，改一個字就會壞（Contract Design 審查 R-02）。這是你最擔心的「介面理解不一致」。

A. 在 `RuleError` 加上必填的 `code`（英文固定代碼，例如 U1 的 `invalidDate`），呼叫端一律依 `code` 判斷，`message` 只拿來顯示。U3 的拒絕也比照辦理（例如 `unchanged`、`closedTerminal`、`notAllowed`、`p1NoAcceptRisk`）。
B. 不加代碼，維持 `field` 加 `message`。呼叫端不分辨錯誤種類，同步看到拒絕一律略過。
X. Other (please specify)

[Answer]:

## Q2. [架構師] 分級欄位怎樣算「缺值」？

背景：骨架 PR 還沒定欄位的表示方式（OQ5）。三種寫法都可能出現：沒有值（null 或 undefined）、空字串，或是三態欄位的「未判斷」。

A. 三種都當成缺值：沒有值、空字串，或三態欄位為「未判斷」，都算待分級，並列入缺值欄位。嚴重度沒有「未判斷」，只有「沒有值」這一種情況。缺值欄位依「嚴重度、是否對外曝露、是否已有公開攻擊程式」的固定順序列出。
B. 只認骨架 PR 定下的那一種表示方式，其他值視為型別錯誤，由 `tsc` 擋下。
X. Other (please specify)

[Answer]:

## Q3. [架構師] Bolt 1 檢查點要讓列表頁顯示優先級，這個改動由誰在哪個 PR 做？

背景：列表頁是彥志的檔案。團隊規定每個人只改自己負責的檔案（Units Generation 審查 R-01）。

A. 由彥志在他自己的 PR 中呼叫 `classify`、`computeDueDate`。U1 合併後，你們一起在本機確認畫面，再核准檢查點。
B. 經彥志同意後，U1 的 PR 一併做最小的列表頁改動，並在 PR 說明中標出這些改動由彥志審閱。
C. 不接畫面，檢查點只用 `npm test && npx tsc --noEmit` 驗證。
X. Other (please specify)

[Answer]:
