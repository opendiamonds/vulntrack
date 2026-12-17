# VulnTrack 架構決策紀錄（Domain Design）

> 依據：`requirements.md`、`stories.md`、`team-practices.md`、`domain-design-questions.md`（Q1～Q7）。元件定義見 `components.md`。
> 每則紀錄都寫出背景、決定、後果、不採用的選項，以及安全上的影響。

## ADR-001：分級規則與狀態流程分成兩個元件

- **Status**：Accepted
- **Context**：優先級、期限、逾期（FR2.1～FR2.3）是由欄位與「今天」算出來的純規則；狀態流程（FR3.1～FR3.3）判斷一次變更能不能做。兩者都要用表格式測試涵蓋（NFR1），也都不能依來源分支（NFR7）。Q1 回答 A。
- **Decision**：拆成 `TriageRules`（純函式，不碰資料庫，「今天」由呼叫端傳入）與 `StatusWorkflow`（回傳允許或拒絕原因代碼）。兩者都不依賴其他元件。需要同時看分級與狀態的規則（接受風險的漏洞編輯後變 P1、已修復不能改回「未判斷」）放在 `StatusWorkflow`，由 `VulnRegistry` 傳入重算後的優先級。
- **Consequences**：
  - 正面：分級政策改變（例如期限天數）不影響狀態流程的測試，反之亦然；兩者都能不開資料庫就測完。
  - 負面：`VulnRegistry` 要負責先呼叫 `TriageRules`、再呼叫 `StatusWorkflow` 的順序，多一個協調步驟。
- **Alternatives Rejected**：
  - 合成一個「漏洞規則」元件：兩種規則的改變原因不同，合在一起時一邊的修改容易牽動另一邊的測試。
  - 拆成四個元件（優先級、期限、逾期、狀態流程）：期限與逾期都直接依賴優先級，拆開只多出介面，沒有獨立變化的理由。
- **安全影響**：P1 不得接受風險（FR3.2）是資安政策；集中在 `StatusWorkflow` 一處判斷，畫面與同步都繞不過去。

## ADR-002：`VulnRegistry` 是漏洞與狀態變更紀錄的唯一寫入口

- **Status**：Accepted
- **Context**：新增、編輯、手動改狀態、同步回寫「已修復」（FR4.5）、存回 Issue 連結都會寫漏洞資料；狀態變更一定要留紀錄（FR3.4）。`team-plan.md` 第 3 步要求同步回寫必須走狀態規則。Q2 回答 A。
- **Decision**：`VulnRegistry` 擁有 `Vulnerability` 與 `StatusChange`，其他元件不直接寫資料表。改狀態與編輯前一律呼叫 `StatusWorkflow`，允許時在同一個資料庫交易中寫入漏洞與紀錄。它也提供「在一個交易中執行一批寫入」給 `VulnImport`。
- **Consequences**：
  - 正面：資料只有一個擁有者，不會有元件繞過狀態規則；資料表欄位由它定義，是團隊共同約定的一部分。
  - 負面：`VulnRegistry` 的對外介面會比較多（列表、詳細、新增、編輯、改狀態、連結 Issue、批次交易），要注意不要變成什麼都管的大元件；列表篩選以外的統計查詢交給 `OverviewStats`。
- **Alternatives Rejected**：
  - 狀態變更紀錄由 `StatusWorkflow` 擁有並寫入：一次變更要跨兩個元件寫入兩張表，交易邊界變得模糊，`StatusWorkflow` 也不再是純規則。
  - 各功能直接用 Drizzle 寫資料表：同步或開 Issue 可能繞過狀態規則，違反 `team-plan.md` 的要求。
- **安全影響**：所有寫入集中經 Drizzle 參數化查詢（NFR4），只需在一處確認沒有字串拼接 SQL。

## ADR-003：每個來源一個連接器，共用 `VulnImport` 去重與寫入

- **Status**：Accepted
- **Context**：Dependabot 警示（FR4.2）、AWS Security Agent PR 審查意見（FR4.3）、plugin 審查 finding（FR4.9）都要匯入成待分級漏洞，且以來源鍵去重（FR4.4）；之後還要能接 CodeMender 而不改規則（NFR7、US1.5）。Q3 回答 A。
- **Decision**：每個來源一個連接器（`DependabotConnector`、`SecurityAgentCommentConnector`，plugin 審查由 `SecurityAgentReview` 自己轉換），只負責把外部資料轉成統一的「匯入候選」。`VulnImport` 負責去重、建立待分級漏洞、整批全有或全無。來源代碼與名稱集中在 `SourceCatalog`。
- **Consequences**：
  - 正面：加新來源只要在 `SourceCatalog` 加一筆並寫一個連接器；去重與交易只有一份。
  - 負面：「匯入候選」型別成為三個來源的共同約定，改動時要一起檢查所有連接器。
- **Alternatives Rejected**：
  - 每個連接器自己去重與寫入：同樣的去重與交易邏輯寫三份，容易不一致。
  - 所有來源寫在同一個同步元件中，用 if/switch 區分：加來源要改既有程式，違反 NFR7。
- **安全影響**：匯入的文字（警示摘要、留言、finding）一律當成不受信任的資料；連接器只做欄位對應，`VulnImport` 只透過 `VulnRegistry` 寫入，不在任何地方組 SQL 或寫進 log（NFR4、NFR9）。

## ADR-004：GitHub 同步先全部取回，再一次寫入

- **Status**：Accepted
- **Context**：同步要取回 Dependabot 警示（所有分頁）、PR 審查意見（所有分頁），並查已關聯 Issue 是否被已合併的 PR 關閉。任何一步失敗，這次就不能寫入任何資料（A10、AC7.2.3）。每次 GitHub 呼叫逾時 10 秒（NFR5）。Q4 回答 A。
- **Decision**：`GitHubSync` 先把所有 GitHub 資料取回到記憶體；任何一次呼叫失敗就結束、不寫入，回傳錯誤分類。全部成功後，才把新的候選與「已修復」回寫交給 `VulnImport`，在一個資料庫交易中寫入。
- **Consequences**：
  - 正面：失敗時資料庫完全沒被碰過；資料庫交易不會在等 GitHub 回應時一直開著。
  - 負面：一次同步的所有資料都要放在記憶體中；以示範 repo 與 NFR10 的 1,000 筆量級來看沒有問題。
- **Alternatives Rejected**：
  - 邊取邊寫、全部包在一個交易中：交易要開著等網路回應，每次最多 10 秒，較長時間鎖住 SQLite。
  - 每個步驟各自一個交易：可能只匯入一半，讓人誤以為已經同步完整，違反 A10。
- **安全影響**：token 錯誤或權限不足時（401、403），既有資料完全不變，畫面只顯示分類後的原因，不顯示 token（NFR3）。

## ADR-005：Issue 編號與網址是漏洞的欄位

- **Status**：Accepted
- **Context**：一筆漏洞最多一則 Issue（FR5.2）；同步要找出已關聯 Issue 的漏洞來判斷是否回寫（FR4.5）；連點兩下不能開兩則（AC3.2.2）。Q5 回答 A。
- **Decision**：`issueNumber`、`issueUrl` 存成 `Vulnerability` 的欄位，由 `VulnRegistry` 寫入。`IssueLauncher` 只負責前提檢查、label、呼叫 GitHub，以及只存在記憶體的「建立中」鎖。
- **Consequences**：
  - 正面：一對一關係不需要另一張表；「已有 Issue 就不開」用一個欄位就能判斷。
  - 負面：之後若要一筆漏洞對應多則 Issue，需要改資料結構；第一版不需要。
- **Alternatives Rejected**：
  - 另建「Issue 關聯」資料由 `IssueLauncher` 擁有：多一個資料擁有者，同步查詢時要跨元件組合資料。
- **安全影響**：Issue 會開在公開的示範 fork 上（A15）；Issue 內容只含漏洞標題、說明、期限與本機連結，不含 token。

## ADR-006：plugin 審查的進行中狀態只存在記憶體

- **Status**：Accepted
- **Context**：plugin 審查（FR4.9）在背景執行，同時只能有一個（AC1.6.3），頁面重新整理時要顯示「審查進行中」與開始時間；失敗時不寫入任何資料（AC1.6.4）。Q6 回答 A。
- **Decision**：`SecurityAgentReview` 把「是否進行中、開始時間、上次結果」放在記憶體；程式重啟就清空。runner 以介面注入，測試用假 runner。
- **Consequences**：
  - 正面：和 AC3.2.2「Issue 建立中」做法一致；重啟後不會有卡住的「進行中」殘留，可以直接再跑。
  - 負面：重啟後看不到上次審查的結果與歷史；匯入的漏洞本身仍保存在資料庫中。
- **Alternatives Rejected**：
  - 存進資料庫的「審查紀錄」表：要處理程式中途結束時留下的「進行中」紀錄，對一個預設關閉的實驗功能來說成本過高。
- **安全影響**：A17 的安全邊界都在這個元件內：子程序參數固定、只審查設定的目錄、限制 Claude Code 可用工具、輸出以 zod 驗證、log 不寫 finding 內容。功能預設關閉，隔離在單一元件中，移除時不影響其他元件。

## ADR-007：一個網頁介面元件，依分工歸屬檔案；總覽計算另成元件

- **Status**：Accepted
- **Context**：畫面有列表、詳細頁、新增與編輯、總覽、404 與共同版面（`mockups.md`）；`team-practices.md` 要求 HTTP 以 `app.request()` 測試；`team-plan.md` 把畫面分給三位 Dev。Q7 回答：「一個網頁介面元件(依畫面分檔、共用一個hono app)，並依分工拆不同DEV，總攬計算另外分不同元件以及DEV處理」。
- **Decision**：`WebUI` 是一個元件、一個 Hono app，內部依畫面分檔；檔案依 `team-plan.md` 分給 Dev 1（版面、列表、詳細頁、404、app 本身）、Dev 2（新增與編輯表單、總覽畫面）、Dev 3（同步、開 Issue、plugin 審查的路由與按鈕）。總覽的計算另成 `OverviewStats` 元件，由 Dev 2 負責。
- **Consequences**：
  - 正面：一個 app 讓 `app.request()` 一次測全部路由；畫面依檔案分工，各 Dev 改各自的檔案，減少衝突；總覽計算可以不經 HTTP 單獨測試。
  - 負面：三位 Dev 會改同一個元件的不同檔案，共同版面與路由註冊處要先在骨架 PR 定好。
- **Alternatives Rejected**：
  - 依分工拆成三個畫面元件：各自有 app，`app.request()` 無法一次測全部路由，共同版面也要重複。
  - 總覽計算放在畫面中：平均修補天數等規則只能透過 HTTP 測試。
- **安全影響**：畫面只用 Hono JSX 預設跳脫輸出，匯入文字一律純文字顯示（NFR4）；網址參數只放固定代碼與數字，不放任何使用者或 GitHub 的文字。

## ADR-008：優先級與期限算好後存下，逾期在讀取時才算

- **Status**：Accepted
- **Context**：列表預設依優先級、再依期限排序（FR6.1），1,000 筆時要在 1 秒內回應（NFR10）。「是否逾期」跟「今天」有關，測試要能指定今天（NFR1）。
- **Decision**：`VulnRegistry` 每次寫入漏洞時呼叫 `TriageRules` 算出 `priority`、`dueDate` 並存下；「是否逾期」不存，讀取時以當天日期呼叫 `TriageRules` 判斷。
- **Consequences**：
  - 正面：資料庫可以直接依優先級與期限排序；逾期永遠以今天為準，不會過時。
  - 負面：規則改變（例如期限天數）時，既有資料要重算一次；第一版規則固定。
- **Alternatives Rejected**：
  - 每次讀取都重算優先級與期限：排序要先把全部資料讀出來再算，資料多時較慢。
  - 逾期也存下來：隔天就過時，需要排程更新，違反「不做排程」。
- **安全影響**：無。
