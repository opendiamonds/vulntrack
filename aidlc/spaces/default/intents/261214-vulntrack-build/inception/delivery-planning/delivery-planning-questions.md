# Delivery Planning 問題

> 目的：決定 Construction 時 16 個 Unit 的先後順序與分工。每個 Unit 會經過一次 Bolt（一次從設計到寫完程式、最後能執行的建置過程，在本專案就是一條分支、一個 PR）。Units Generation 只定了「誰依賴誰」；這一步決定在依賴允許的範圍內「先做哪個、為什麼」。
> 依據：`unit-of-work.md`、`unit-of-work-dependency.md`、`unit-of-work-story-map.md`、`contract-summary.md`、`stories.md`（Must／Should）、`docs/team-plan.md`（Dev 1～3 分工）、`team.md`（Way of Working、Walking Skeleton、Deployment）。
> 已定、不再問：第一個 Unit 一定是 walking skeleton（從頭走到尾的最薄可執行切片）U1，人確認後才做其他 Unit（`team.md`）；每個 Bolt 從最新的 `main` 開短分支、以一個 PR squash 合併；不部署；Unit 由誰負責依 `team-plan.md`（Dev 1：U1～U4；Dev 2：U5～U8；Dev 3：U9～U16）。
> 每題都標了建議答案（「建議」）；選 X 可以自己寫。

## Q1. [排序] 骨架 U1 之後，先做哪些？

- A. 先做風險最高的：Dev 3 先打通真正的 GitHub（U9 Octokit → U10 Dependabot 匯入），並儘早做 #25 技術驗證；Dev 1、Dev 2 同時先做其他 Unit 都要用的部分（U3 詳細頁、U6 狀態流程）。之後 Must 故事優先、Should 最後。（建議：真正的 GitHub 權限與資料格式是最大的未知數，越早知道越好）
- B. 價值優先：先把手動新增、列表、詳細、狀態流程做完，讓沒有 GitHub 也能完整操作；GitHub 相關後做。
- C. 不另排序：各 Dev 依 Issue 編號順序做，依賴允許就開工。
- X. Other (please specify)

[Answer]: A

## Q2. [排序] 要不要用正式的評分模型（例如 WSJF：把價值、急迫性、降低風險的程度加總，除以工作量）來排序？

- A. 不用：Unit 只有 16 個、依賴圖已限制了大部分順序，以 Q1 的原則寫出理由即可。（建議：工作坊規模，評分的成本大於好處）
- B. 用 WSJF 為每個 Unit 打分。
- X. Other (please specify)

[Answer]: A

## Q3. [排序] 一個 Bolt 包多少？

- A. 一個 Bolt 就是一個 Unit，也就是一張 Issue、一條分支、一個 PR。（建議：對得上 `team.md` 的「每個 Bolt 一個 PR」與 Units Generation 的一張 Issue 一個 Unit）
- B. 把相關的小 Unit 合成一個 Bolt（例如 U2＋U3、U11＋U15）。
- X. Other (please specify)

[Answer]: B

## Q4. [排序] Bolt 可以同時進行嗎？

- A. 骨架 U1 合併並經人確認後，三位 Dev 各自一條線同時進行；每位 Dev 自己的 Unit 一次做一個，依賴的 Unit 合併進 `main` 後才開下一條分支。（建議：三人分工本來就是平行設計）
- B. 全部一個接一個做（同一時間只有一個 Bolt）。
- X. Other (please specify)

[Answer]: A

## Q5. [外部依賴] 以下外部事項會卡住某些 Bolt，負責人與備案這樣對嗎？

| 事項 | 負責人 | 卡住的 Bolt | 晚到時的備案 |
|------|--------|-------------|--------------|
| GitHub 私有 repo 與 juice-shop 示範 fork、fine-grained token（`.env`） | PO | U9 起用真實 GitHub 驗證的部分 | 先用假 client 開發與測試，真實連線延後驗證 |
| AWS Security Agent 留言格式與帳號名稱（Issue #23，OQ1、OQ2） | PO + Dev 3 | U11 | 帳號名稱先用佔位值；畫面提示「尚未設定」 |
| plugin 的 setup（Issue #22）與技術驗證（#25，OQ4） | PO + Dev 3 | U16 | 驗證失敗就改用手動登錄（U7 的 AC6.1.6），U16 不做 |
| 假 GitHub 資料（Issue #19） | QA | U10～U14 的測試資料完整度 | 各 Unit 先自己寫最少的假資料 |

- A. 對，照這張表。（建議）
- B. 要修改（請在 X 說明）。
- X. Other (please specify)

[Answer]: A

## Q6. [風險] 你最擔心這次建置的哪一點？（會排在前面處理）

- A. 真正的 GitHub 串接：token 權限、Dependabot 與留言的資料格式、PR 關閉 Issue 的判斷。
- B. 三位 Dev 同時改共用的部分（`src/contracts/`、資料表、Hono app 路由註冊）造成衝突或返工。
- C. plugin 實驗功能能不能做出來。
- D. 工作坊時間不夠，做不完。
- X. Other (please specify)

[Answer]: B

## Q7. [範圍] 時間不夠時，先放掉什麼？

- A. 依序放掉 Should：U16 plugin 實驗功能（US1.6）→ U15 來源可擴充（US1.5）→ 各 Unit 內標為 Should 的驗收條件（例如 US4.5 重新開啟、AC2.3.5）；Must 都要完成，才能走完 `vision.md` §5 的端到端情境。（建議）
- B. 不預先決定，到時候再討論。
- X. Other (please specify)

[Answer]: B

## Q8. [排序] 追問 Q3：哪些 Unit 合成同一個 Bolt？

合併的條件：同一位 Dev、彼此沒有依賴或直接相連、複雜度小。合併後一個 Bolt 是一條分支、一個 PR（PR 說明列出涵蓋的 Issue）。

- A. 只合併兩組：Dev 1 的 U2 共同版面＋U3 詳細頁與 404（都是 S、都只依賴 U1）；Dev 3 的 U11 審查意見匯入＋U15 來源可擴充（都是 S、都只依賴 U10）。其他都是一個 Unit 一個 Bolt。共 14 個 Bolt。（建議：只合併小而且依賴相同的）
- B. 再多合併：另外加上 Dev 2 的 U5 逾期＋U8 總覽、Dev 3 的 U12 回寫＋U14 錯誤處理。共 12 個 Bolt。
- X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- 排序原則（Q1、Q2）：骨架 U1 第一，人確認後才做其他；之後風險優先：Dev 3 先打通真正的 GitHub（U9 → U10），#25 技術驗證儘早做；Dev 1、Dev 2 先做其他 Unit 都要用的 U2＋U3、U6；不用 WSJF 評分，以這個原則寫出理由。
- Bolt 大小（Q3、Q8）：只合併兩組，U2＋U3（Dev 1）、U11＋U15（Dev 3），其他一個 Unit 一個 Bolt，共 14 個 Bolt；每個 Bolt 一條分支、一個 PR，PR 說明列出涵蓋的 Issue。
- 平行（Q4）：骨架合併並經人確認後，三位 Dev 各自一條線同時進行；每人一次做一個 Bolt，依賴的 Unit 合併進 `main` 後才開下一條分支。
- 外部依賴（Q5）：照表：GitHub repo／fork／token（PO）、#23 帳號名稱（PO＋Dev 3）、#22／#25 plugin setup 與驗證（PO＋Dev 3）、#19 假資料（QA），各有備案。
- 最大風險（Q6）：三位 Dev 同時改共用部分（`src/contracts/`、資料表、路由註冊）造成衝突或返工；因此骨架 PR 一次寫好所有共用約定並由三位 Dev 一起審，各 Unit 的資料表與路由放在自己的檔案。
- 範圍取捨（Q7）：時間不夠時放掉什麼，不預先決定，到時候再討論。

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
