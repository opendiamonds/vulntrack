# Units Generation 問題

> 目的：把 Domain Design 的 15 個元件分成可以分配、各自開分支與 PR 的 Unit，並畫出 Unit 之間的依賴。這裡只定「誰依賴誰」；先做哪個、為什麼，由下一步 Delivery Planning 決定。
> 依據：`components.md`、`decisions.md`、`requirements.md`、`stories.md`、`mockups.md`、`interaction-spec.md`，以及 `docs/team-plan.md` 的分工與 Issue 清單（#1～#26）。
> 已定、不再問：整個 VulnTrack 是一個在本機執行的 Node.js 程式（`npm run dev`），不拆成多個服務（`team.md` Deployment）；第一個 Unit 一定是 walking skeleton（`team.md` Walking Skeleton）。
> 每題都標了建議答案（「建議」）；選 X 可以自己寫。

## Q1. [架構] Unit 要怎麼切、切多細？

`team-plan.md` 有 26 張 Issue、三位 Dev。Unit 是 Construction 的工作單位：每個 Unit 各自走設計、寫程式、測試，一個 Unit 對應一條分支與一個 PR。

- A. 依功能切，約 8 個 Unit，每個 Unit 只屬於一位 Dev（建議：大小適中，可平行，也對得上分工）：
  - Dev 1：`u1-walking-skeleton`（骨架）、`u2-list-and-detail`（列表篩選排序分頁、詳細頁、404、共同版面）
  - Dev 2：`u3-status-workflow`（狀態流程與改狀態、狀態變更紀錄）、`u4-vuln-forms`（新增與編輯表單、補齊分級）、`u5-overview`（總覽統計與總覽頁）
  - Dev 3：`u6-github-import`（真實 GitHub client、兩個連接器、去重、同步錯誤處理）、`u7-issue-and-writeback`（開 Issue、PR 合併回寫已修復）、`u8-security-agent-plugin`（實驗功能）
- B. 依人切，4 個 Unit：骨架，加上 Dev 1、Dev 2、Dev 3 各一個大 Unit。
- C. 對齊 Issue，一張 Issue 一個 Unit（約 20 個開發 Unit）。
- X. Other (please specify)

[Answer]: C

## Q2. [架構] 骨架要顯示優先級，但分級規則（`TriageRules`）是 Dev 2 的。怎麼處理這個依賴？

骨架的列表要顯示種子資料，種子資料要有 P1～P4（FR7.1）；優先級由 `TriageRules` 算出（ADR-008）。骨架必須是第一個 Unit，不能依賴其他 Unit。`team-roles.md` 也寫到 Dev 2 的規則模組可以先做。

- A. 把 `TriageRules`（純函式、量小）放進骨架 Unit，由 Dev 2 在骨架分支上一起寫，骨架 PR 一次合併；骨架之後 Dev 2 接著做狀態流程。（建議：列表從第一天就顯示真的優先級，規則也最早有測試）
- B. 骨架先不顯示優先級；`TriageRules` 另成一個 Unit，依賴骨架，完成後再接上列表。
- C. 骨架的種子資料先寫死優先級，`TriageRules` 另成 Unit，之後改成計算。
- X. Other (please specify)

[Answer]: A

## Q3. [架構] 骨架的「同步 GitHub 經假 client 匯入一筆」要做到多完整？

`team.md` 規定骨架要能按「同步 GitHub」，經假 GitHub client 匯入一筆待分級漏洞；`team-plan.md` 也要求 `GitHubClient` 介面和 `Vulnerability` 型別在骨架 PR 中定好。

- A. 骨架做出 `GitHubClient` 介面、假 client、最小的 `VulnImport`（依來源連結去重、建立待分級）、最小的 `GitHubSync`（只取 Dependabot），加上同步按鈕；真實 Octokit、AWS Security Agent 留言、錯誤分類、全有或全無等細節留給 `u6-github-import`。介面由 Dev 1 與 Dev 3 一起定。（建議：骨架真的走完一條匯入路線，之後 Dev 3 在同一個介面上補齊）
- B. 骨架只定 `GitHubClient` 介面與假 client，同步按鈕直接呼叫假 client 寫一筆；`VulnImport` 與 `GitHubSync` 全部留給 Dev 3。
- X. Other (please specify)

[Answer]: B

## Q4. [架構] 同步時的「已修復」回寫要等 Dev 2 的狀態流程。要不要拆開，讓 Dev 3 不用等？

回寫「已修復」必須經過狀態流程（ADR-002），所以依賴 `u3-status-workflow`；但匯入 Dependabot 與留言（US1.2～US1.4、US7.2）不需要狀態流程。

- A. 拆開：`u6-github-import`（匯入、去重、錯誤處理）只依賴骨架；開 Issue 與回寫已修復放在 `u7-issue-and-writeback`，依賴 `u6` 與 `u3`。（建議：Dev 3 在骨架合併後就能開始，不用等狀態流程）
- B. 不拆：GitHub 相關全部放在一個 Unit，依賴骨架與 `u3-status-workflow`。
- X. Other (please specify)

[Answer]: A

## Q5. [架構] AWS Security Agent plugin 實驗功能（US1.6）和它的技術驗證（Issue #25，OQ4）怎麼排？

US1.6 是 Should；要先驗證 Claude Code 非互動模式能否跑完審查、輸出能否解析（OQ4），而且 setup 要由人事先完成。

- A. 一個 Unit `u8-security-agent-plugin`，依賴 `u6-github-import`（共用 `VulnImport`）；技術驗證（#25）是這個 Unit 進 Functional Design 前的第一件事，驗證失敗就改用手動登錄備案（AC6.1.6），這個 Unit 標為不做。（建議：驗證和實作在同一個人手上，結果直接影響設計）
- B. 技術驗證不算 Unit（在 Construction 外由 Dev 3 先做）；只有實作（#26）是 Unit。
- C. 第一版不排這個 Unit，只做手動登錄備案（AC6.1.6）。
- X. Other (please specify)

[Answer]: A

## Q6. [架構] 「一張 Issue 一個 Unit」（Q1）和「分級規則放進骨架」（Q2）要怎麼同時成立？

Q1 選了一張 Issue 一個 Unit；但 Q2 選了把 `TriageRules` 放進骨架，而優先級與期限規則在 `team-plan.md` 是另一張 Issue #6（Dev 2）。骨架（#2）必須是第一個 Unit，不能依賴 #6。

- A. 例外合併：骨架 Unit 同時涵蓋 #2 與 #6，Dev 2 在骨架分支上寫 #6；其他 Issue 仍是一張一個 Unit。（建議：保留 Q2 的選擇，只多一個例外）
- B. 改回「骨架先不顯示優先級」：#6 獨立成 Unit、依賴骨架，完成後列表再顯示優先級。
- X. Other (please specify)

[Answer]: A

## Q7. [架構] #1 專案初始化已經在 `unit/project-init` 分支做好、PR 還沒合併。它算不算一個 Unit？

骨架必須是第一個 Unit，但骨架需要 #1 的 npm、TypeScript、Vitest 設定。

- A. #1 不算 Unit：當成 Construction 之前已完成的前置工作，PR 合併後骨架從最新的 `main` 開始。（建議：#1 已經做完，不必再走一遍設計與審查）
- B. #1 併入骨架 Unit：骨架 Unit 涵蓋 #1、#2（與 Q6 的結果）。
- X. Other (please specify)

[Answer]: B

## Consolidated Summary Confirmation

- 切分方式：一張 Issue 一個 Unit（Q1），例外合併三處：骨架涵蓋 #1、#2、#6（Q6、Q7）；plugin 實驗功能涵蓋 #25、#26（Q5）。開發 Issue #1～#17、#25、#26 共 16 個 Unit；PO 與 QA 的 Issue（#18～#24）不是 Unit。
- 骨架 `u1-walking-skeleton`（#1、#2、#6）：專案初始化、Hono 伺服器、資料表、種子資料、列表、`TriageRules`（Dev 2 在骨架分支上寫），加上 `GitHubClient` 介面與假 client；同步按鈕直接呼叫假 client 寫入一筆待分級漏洞（Q2、Q3）。`VulnImport` 與 `GitHubSync` 不在骨架，交給 Dev 3 的 Unit。
- #11 因為介面與假 client 已在骨架，剩真實 Octokit 實作。
- 匯入與回寫分開（Q4）：#12 Dependabot 匯入只依賴骨架與 #11；#14 回寫已修復另依賴 #8 狀態流程。
- plugin 實驗功能一個 Unit，先做技術驗證（#25），驗證失敗就改用手動登錄備案、這個 Unit 不做（Q5）。
- 16 個 Unit 草案（依賴）：
  - Dev 1：U1 骨架（無）、U2 共同版面與樣式 #3（U1）、U3 詳細頁與 404 #4（U1）、U4 列表篩選排序分頁 #5（U1、U5）
  - Dev 2：U5 逾期判斷 #7（U1）、U6 狀態流程與紀錄 #8（U1、U3）、U7 新增與編輯表單 #9（U1、U3）、U8 總覽 #10（U5、U6）
  - Dev 3：U9 Octokit 實作 #11（U1）、U10 Dependabot 匯入與去重 #12（U9）、U11 AWS Security Agent 留言 #13（U10）、U12 回寫已修復 #14（U6、U10）、U13 開 Issue #15（U3、U9）、U14 錯誤處理與全有或全無 #16（U10、U13）、U15 來源可擴充 #17（U10）、U16 plugin 實驗功能 #25、#26（U10）

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
