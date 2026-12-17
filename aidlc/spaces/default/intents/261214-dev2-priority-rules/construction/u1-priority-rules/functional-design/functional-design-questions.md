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

[Answer]: A

## Q2. [架構師] 分級欄位怎樣算「缺值」？

背景：骨架 PR 還沒定欄位的表示方式（OQ5）。三種寫法都可能出現：沒有值（null 或 undefined）、空字串，或是三態欄位的「未判斷」。

A. 三種都當成缺值：沒有值、空字串，或三態欄位為「未判斷」，都算待分級，並列入缺值欄位。嚴重度沒有「未判斷」，只有「沒有值」這一種情況。缺值欄位依「嚴重度、是否對外曝露、是否已有公開攻擊程式」的固定順序列出。
B. 只認骨架 PR 定下的那一種表示方式，其他值視為型別錯誤，由 `tsc` 擋下。
X. Other (please specify)

[Answer]: A

## Q3. [架構師] Bolt 1 檢查點要讓列表頁顯示優先級，這個改動由誰在哪個 PR 做？

背景：列表頁是彥志的檔案。團隊規定每個人只改自己負責的檔案（Units Generation 審查 R-01）。

A. 由彥志在他自己的 PR 中呼叫 `classify`、`computeDueDate`。U1 合併後，你們一起在本機確認畫面，再核准檢查點。
B. 經彥志同意後，U1 的 PR 一併做最小的列表頁改動，並在 PR 說明中標出這些改動由彥志審閱。
C. 不接畫面，檢查點只用 `npm test && npx tsc --noEmit` 驗證。
X. Other (please specify)

[Answer]: B

## Q4. [架構師] U1 要沿用 main 上已經寫好的優先級程式，還是照這份工作的契約另做一套？

背景：這份工作的 Contract Design 寫好之後，彥志的骨架（`fd8f319`）已經合併進 `main`，裡面已經有優先級與期限規則：`src/triage/triageRules.ts` 的 `computePriority`、`computeDueDate`，介面在 `src/contracts/triage.ts`，結果型別與原因代碼在 `src/contracts/result.ts`，共用型別在 `src/contracts/domain.ts`（嚴重度缺值為 `null`，三態欄位為 `unknown`／`yes`／`no`）。列表頁也已經透過 `VulnRegistry` 顯示這兩個函式算出的優先級與期限。這份工作的契約 C1、C2 寫的是另一套名稱（`classify`、`RuleResult`、`src/domain/index.ts`）。

A. 沿用 main：以 `src/triage/triageRules.ts`、`src/contracts/triage.ts`、`src/contracts/result.ts` 為準，U1 只補不足的地方；契約 C1、C2 改以 main 的名稱為準，差異記在 Functional Design。
B. 照這份工作的契約另做 `src/domain/`（`classify`、`RuleResult`），再把 main 上的呼叫端（`VulnRegistry`、測試）改過去；要先和彥志協調，會改到他的檔案。
X. Other (please specify)

[Answer]: A

## Q5. [架構師] U1 要補哪些 main 上還沒有的部分？（select all that apply）

背景：比對這份工作的驗收條件和 `main` 上的程式與測試，目前缺：16 列對照表只測了 12 例（缺 Critical 是/否、Critical 否/是、Medium 是/是、Medium 否/否、Low 是/否、Low 否/是、Low 否/否 7 列）、沒有閏年測試；沒有「缺值欄位清單」（U3 拒絕待分級漏洞接受風險時要標出缺值欄位會用到）；非法發現日期時 `computeDueDate` 會丟 `RangeError`，而不是回傳錯誤結果（`VulnRegistry` 寫入前已先驗證日期，所以目前畫面上不會遇到）。

A. 補齊 16 列表格式測試與閏年測試（新增 2028-02-28 + 3 天 → 2028-03-02 的案例）。
B. 新增「缺值欄位清單」函式，依嚴重度、是否對外曝露、是否已有公開攻擊程式的固定順序回傳缺值的欄位。
C. 非法發現日期改成回傳錯誤結果（原因代碼加上 `invalid_date`），不丟例外。
D. 只做 A；B、C 等 U3 真的需要時再加。
X. Other (please specify)

[Answer]: A, B, C

## Q6. [架構師] Q3 選了「U1 的 PR 一併改列表頁」，要改什麼？

背景：`main` 上的列表頁（`src/web/routes/list.tsx`）已經顯示 `VulnRegistry` 寫入時算好的優先級與期限，待分級的列顯示「待分級」。所以「讓列表頁顯示優先級」這件事已經做到了。

A. 在待分級的列旁邊顯示缺了哪些分級欄位（例如「缺：嚴重度」），用 Q5 B 的缺值欄位清單；經彥志同意，PR 說明標出由他審閱。
B. 不改列表頁的程式；檢查點以 `npm test && npx tsc --noEmit` 加上開頁面確認現有畫面的優先級正確。
X. Other (please specify)

[Answer]: A

## Q7. [架構師] Q2 選了「三種都當缺值」，空字串這一種要怎麼處理？

背景：Q4 選了沿用 `main` 的型別。`src/contracts/domain.ts` 的嚴重度型別是 `Severity | null`，三態欄位是 `unknown`／`yes`／`no`，型別裡沒有空字串，所以經過型別檢查的呼叫端傳不出空字串；表單送來的空字串會先被 zod 擋下或轉成 `null`。

A. 照 `main` 的型別：嚴重度 `null`、三態欄位 `unknown` 視為缺值；空字串在進入規則前就由呼叫端（zod）轉成 `null`，規則模組不另外判斷。
B. 規則模組再多一道防線：放寬輸入型別，讓嚴重度的空字串也視為缺值。
X. Other (please specify)

[Answer]: A

## Q8. [架構師] Q5 C 要讓非法日期回傳錯誤結果，`computeDueDate` 現有的介面要不要改？

背景：`main` 上的 `TriageRules.computeDueDate`（`src/contracts/triage.ts`）回傳 `IsoDate | null`，彥志的 `VulnRegistry` 已經在呼叫它。直接改成回傳結果物件，會改到共用介面和彥志的檔案；依團隊約定，這種破壞性變更要先協調。

A. 不破壞：保留 `computeDueDate` 原本的簽名，另外新增一個回傳結果物件的函式（例如 `tryComputeDueDate`），非法日期回傳 `invalid_date`；之後的新呼叫端用新函式。
B. 直接改：`computeDueDate` 改成回傳結果物件，在同一個 PR 更新 `VulnRegistry` 的呼叫，先取得彥志同意。
X. Other (please specify)

[Answer]: B

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- 沿用 `main`：以 `src/triage/triageRules.ts`、`src/contracts/triage.ts`、`src/contracts/result.ts`、`src/contracts/domain.ts` 為準，U1 只補不足；本工作契約 C1、C2 的名稱改以 `main` 為準，差異記在設計文件（Q4）。
- 錯誤一律帶固定的英文原因代碼，呼叫端依代碼判斷，中文訊息只用來顯示；U3 比照（Q1）。
- 缺值判斷照 `main` 的型別：嚴重度 `null`、是否對外曝露或是否已有公開攻擊程式為 `unknown` 都算缺值；空字串由呼叫端在進入規則前轉成 `null`（Q2、Q7）。
- 補齊 FR2.1 16 列表格式測試與閏年測試（Q5 A）。
- 新增缺值欄位清單函式，依嚴重度、是否對外曝露、是否已有公開攻擊程式的固定順序回傳（Q5 B）。
- 非法發現日期回傳錯誤結果（原因代碼 `invalid_date`），不丟例外；做法是直接把 `computeDueDate` 改成回傳結果物件，同一個 PR 更新 `VulnRegistry` 的呼叫，先取得彥志同意（Q5 C、Q8）。
- U1 的 PR 一併改列表頁：待分級的列顯示缺了哪些分級欄位，經彥志同意，PR 說明標出由他審閱（Q3、Q6）。

- Looks correct
- Request changes

[Answer]: Looks correct
