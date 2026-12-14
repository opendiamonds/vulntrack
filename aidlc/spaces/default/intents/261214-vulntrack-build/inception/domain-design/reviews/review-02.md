## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14T07:46:40Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261214-vulntrack-build/inception/domain-design/components.md > Part B 分工歸屬 > 共同約定 | 骨架 PR 只約定三樣東西：`Vulnerability` 型別與資料表、`GitHubClient` 介面、「匯入候選」型別。但跨 Dev 的呼叫面遠不止這些：Dev 2 的 OverviewStats 要讀 VulnRegistry（Dev 1）的「已關閉狀態變更紀錄」查詢；Dev 3 的 GitHubSync 要用 VulnRegistry 的「列出已關聯 Issue 的漏洞」與「在一個交易中執行一批寫入」；Dev 1 的 VulnRegistry 與 WebUI 要呼叫 Dev 3 的 SourceCatalog 以及 Dev 2 的 TriageRules、StatusWorkflow（含拒絕原因代碼）；Dev 3 的各元件要用 Dev 1 的 AppSettings（可注入時鐘）。這些介面沒有被列為共同約定，三位 Dev 並行開發時很可能各自猜測簽章。VulnRegistry 的介面最大（列表、詳細、新增、編輯、改狀態、連結 Issue、批次交易、統計讀取），ADR-002 自己也承認有變成大元件的風險。 | 在共同約定中加入跨 Dev 的公開介面：VulnRegistry 的對外函式清單（含交易與統計讀取）、AppSettings 的時鐘與功能可用狀態、SourceCatalog 的查詢、TriageRules 與 StatusWorkflow 的簽章與拒絕原因代碼。或明確交給 Units Generation／Functional Design 在骨架 PR 之前定案。 | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261214-vulntrack-build/inception/domain-design/components.md > WebUI behaviour、SeedData dependents、decisions.md ADR-008 | 沒有任何元件負責把所有東西接起來（資料庫連線、AppSettings 的時鐘、GitHubClient 的真實或假實作、plugin runner、各元件的相依注入）。WebUI 同時被寫成「建立唯一的 Hono app」「啟動時呼叫 SeedData」，並直接依賴 10 個元件，實際上變成組裝點，與「畫面很薄、業務規則不寫在畫面裡」互相矛盾。NFR1 要求測試能注入假 client、假 runner、記憶體 SQLite 與任意「今天」，但目前看不出這些注入點由誰建立、傳給誰。另外「只看逾期」篩選（AC5.1.3）需要在列表查詢中判斷逾期；ADR-008 規定逾期讀取時才算，卻沒說明是 VulnRegistry 在 SQL 中重寫一份逾期條件，還是讀出後交給 TriageRules 過濾。若是前者，逾期規則會在兩處各有一份實作。 | 在元件說明中寫明組裝點（例如 app 的建立函式接收所有可注入的依賴），並說明它屬於 WebUI 的哪個檔案、由誰負責。同時決定「只看逾期」篩選由誰判斷，並確保逾期規則只有 TriageRules 一份實作。 | Unresolved |
| R-03 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/domain-design/components.md > VulnRegistry entities（Vulnerability.sourceKey、sourceUrl） | 去重用的 `sourceKey` 只在 Part B 說明 GitHub 來源用來源連結、plugin 用識別碼。但手動新增且來源選「AWS Security Agent」、來源連結空白的漏洞（AC6.1.6）沒有 `sourceKey`，唯一鍵遇到空值的處理沒有寫。若手動登錄時填的來源連結，與日後同步匯入的留言網址相同，匯入會被去重靜默略過。 | 寫明 `sourceKey` 可為空時的唯一性規則，以及手動登錄與匯入撞到同一個來源連結時的預期行為。 | Unresolved |
| R-04 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/domain-design/components.md > GitHubSync behaviour、VulnImport behaviour | 「已修復」回寫清單是在取回 GitHub 資料時決定的，之後才在 VulnImport 的交易中寫入；中間若漏洞狀態被人改掉（例如改成已關閉），回寫是否在交易內再次經 StatusWorkflow 檢查沒有明說。ADR-002 說所有狀態變更都經 StatusWorkflow，但回寫的失敗處理（單筆被拒絕時整批回滾還是略過）沒有寫。 | 寫明交易內回寫仍會檢查 StatusWorkflow，以及某筆被拒絕時整批的處理方式。 | Unresolved |
| R-05 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/domain-design/components.md > 各元件 behaviour（NFR3、NFR9） | token 與匯入文字不得進 log 這件事分散在 AppSettings、GitHubGateway、兩個連接器、SecurityAgentReview 各自的描述裡，沒有共用的 log 或遮蔽出口。每個元件各守各的規則，第一版後新增元件時容易漏掉。 | 考慮在 Functional Design 或骨架 PR 中定一個共用的 log 函式（只收固定代碼，不收外部文字），並讓各元件都用它。 | Unresolved |
| R-06 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/domain-design/components.md > Part B 共同約定 > 共用資料型別（`Severity`、`TriState`、`Priority`、`VulnStatus`） | 這些列舉由 Dev 2 的 TriageRules、StatusWorkflow 擁有，但 Dev 1 的 VulnRegistry 資料表欄位與 Dev 3 的 ImportCandidate 都要用它們；同時 VulnRegistry 被定義為 `Vulnerability` 的擁有者。骨架 PR 之前，列舉由誰先定案、放在哪一個檔案沒有說明，容易變成 Dev 1 資料表與 Dev 2 規則各自寫一份。 | 在骨架 PR 的約定中指定這些列舉放在單一共用檔案，並由 TriageRules／StatusWorkflow 的負責人先定案，VulnRegistry 與 ImportCandidate 只引用。 | New |

> R-01 Reviewer note: components.md Part B 新增「共同約定（跨 Dev 的對外介面）」：列出共用型別（含 `Clock`、`GitHubClient`、`ImportCandidate`、`FixedWriteback`）、每個元件的對外操作（VulnRegistry 含交易、已關聯 Issue 查詢、總覽讀取、是否為空）以及各元件的拒絕原因代碼，並註明參數型別由 Functional Design 在骨架 PR 補齊。跨 Dev 呼叫面已涵蓋。

> R-02 Reviewer note: 仍未指定組裝點：WebUI 的歸屬仍寫「Hono app 本身」（Dev 1），並「啟動時呼叫 SeedData」、直接依賴 10 個元件，但沒有說明誰建立資料庫連線、Clock、GitHubClient（真實或假）、plugin runner 並傳給各元件。「只看逾期」篩選由誰判斷仍未決定（ADR-008 只說逾期讀取時才算，VulnRegistry 的列表查詢操作只提「篩選條件與排序」）。

> R-03 Reviewer note: `sourceKey` 為空時的唯一性規則，以及手動登錄與匯入撞到同一個來源連結時的行為，仍未寫明。

> R-04 Reviewer note: 同步回寫「已修復」在交易內是否再經 StatusWorkflow 檢查、單筆被拒絕時整批如何處理，仍未寫明（FixedWriteback 已列為共同型別，但失敗語意沒有補）。

> R-05 Reviewer note: 仍沒有共用的 log 出口；token 與匯入文字不進 log 的規則仍分散在各元件描述中。

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 無（階段定義未宣告驗證工具） | N/A | 以人工檢查依賴圖：components.md 的 depends_on 與 dependents 互相一致，未發現循環依賴；最底層四個元件沒有相依。 |

### Summary

共同約定已補上跨 Dev 的對外介面，R-01 已解決；剩下的主要風險是 R-02：沒有元件負責組裝注入（資料庫、時鐘、GitHub client、runner），且逾期篩選的歸屬未定，可能讓逾期規則出現第二份實作。這是一個 Major，沒有 Critical，其餘為 Minor，建議在 Functional Design 或骨架 PR 前處理，不阻擋核准。
