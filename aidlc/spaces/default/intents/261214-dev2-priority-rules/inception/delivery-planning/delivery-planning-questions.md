# Delivery Planning 問題（Dev 2：分級與狀態規則）

## 規劃前提

- **Bolt** 指一次建置：拿一部分工作從設計做到可執行的程式，結束時要能跑起來。依團隊實務，每個 Bolt 對應一條 `unit/<slug>` 分支、一個 PR，在 GitHub 上 squash 合併。所以這份工作是「一個 Unit 一個 Bolt」，共 3 個 Bolt。[team-practices Way of Working]
- **第一個 Bolt 已定**：U1 `u1-priority-rules`（#6）。它在依賴圖中沒有任何依賴，也是「先確認可行」的檢查點。
  - 團隊規定先做最薄的端到端切片（walking skeleton，也就是先打通一條從頭到尾都能跑的細流程）。專案層級的切片是彥志的骨架，這裡不重做。
  - U1 以 `npm test && npx tsc --noEmit` 驗證。彥志同意的話，再讓列表頁顯示算出的優先級。[Units Generation Q2]
- **開工前提**：`unit/project-init` 與彥志的骨架 PR 合併；共用型別的欄位名稱（OQ5）與檔案位置（OQ-C1）都已定案。

## Q1. [交付負責人] U1 完成之後，U2（逾期，S）與 U3（狀態規則，L）要怎麼排？

背景：兩者都只依賴 U1，彼此沒有依賴。U3 的條件與拒絕組合最多，金泓的同步回寫也要用它；U2 只有一個函式，彥志的列表頁要用它顯示逾期。

A. 先做風險最高的：U3 先、U2 後。先把最複雜、最多人依賴的狀態規則做出來。
B. 先做最快能用的：U2 先、U3 後。U2 很快就能合併，列表頁可以先顯示逾期。
C. U1 合併後同時開兩條分支，U2、U3 平行做，各自開 PR。
X. Other (please specify)

[Answer]: A

## Q2. [交付負責人] 如果骨架 PR 或共用型別晚定，要怎麼辦？

背景：三個 Unit 都要用 `import type` 取用彥志的 `Vuln` 型別。這是這份工作唯一的外部卡點。

A. 等骨架 PR 合併、型別定案後才開始寫程式；等待期間只先做 Functional Design。
B. 先在 U1 分支用暫時的本地型別開始寫，骨架合併後換成共用型別再開 PR。可以先動工，但換型別時可能要改程式。
X. Other (please specify)

[Answer]: A

## Q3. [交付負責人] 這份工作你最擔心什麼？我們會把它排在前面先處理。

A. 共用型別或欄位表示方式（OQ5）晚定，或定得和規則需求不合。
B. 狀態規則的條件組合太多，測試寫不完或漏掉情況。
C. 和彥志、金泓的介面理解不一致，整合時才發現。
X. Other (please specify)

[Answer]: C

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- 3 個 Bolt，一個 Unit 一個 Bolt（一條分支、一個 PR），依序做：Bolt 1 U1 優先級與期限（檢查點）→ Bolt 2 U3 狀態規則 → Bolt 3 U2 逾期；U1 之後採風險優先，先做最複雜、最多人依賴的 U3（Q1）
- 骨架 PR 或共用型別晚定時，等定案後才開始寫程式；等待期間只先做 Functional Design（Q2）
- 最擔心和彥志、金泓的介面理解不一致；因此每個 Bolt 開 PR 前，先請要用它的組員看過契約與函式簽名，U1 的檢查點也包含彥志的列表頁實際呼叫（Q3）

- Looks correct
- Request changes

[Answer]: Looks correct
