## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261214-vulntrack-build/inception/contract-design/contract-summary.md > C5 TriageRules（約定總表 C5 列與 C5 區塊） | 約定總表把 C5 的提供者寫成「U1（優先級、期限）、U5（逾期）」，消費者寫成 U3、U4、U7、U8、U10、U15，沒有分開哪個操作給誰用。`isOverdue` 由 U5 提供，但 U5 依賴 U3（`unit-of-work-dependency.md`：U5 把 `OverdueTag` 放進 U3 的詳細頁）。若 U3 用到 `isOverdue` 就是 U3 依賴 U5，與 DAG 的 U3 到 U5 方向相反，形成循環。U7、U10、U15 也沒有依賴 U5，在隔離副本裡拿不到 `isOverdue`。另外 C7 `list` 在 U1 就定下 `ListFilters.overdue: boolean`，但逾期篩選要用 U5 的判斷，只有 U4 才能實作。 | 把 C5 拆成兩列或在每個操作後註明：`computePriority`、`computeDueDate` 屬 U1，所有消費者可用；`isOverdue` 屬 U5，只有 U4、U8 以及 U5 自己放進 U3 頁面的 `OverdueTag` 可用，U3 本身不得呼叫。並說明 U1 的 `ListFilters.overdue` 在 U4 之前會被忽略，或改成由 U4 新增。 | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261214-vulntrack-build/inception/contract-design/contract-summary.md > C14 AppSettings 與 C10／C11／C15 `/sync` 的 `no_token`、`sync_busy` | 約定的缺口，有三處：(1) C14 與 `unit-of-work.md` 說 U14 才補「token 判斷」，但 `GitHubSync.run`（U10）與 `openIssue`（U13）都要回傳 `github_not_configured`，而 U14 依賴 U10、U13，不是反過來，所以 U10、U13 在隔離副本裡無法判斷有沒有 token，也不知道 `no_token` 重導由誰寫。(2) `sync_busy` 出現在 C15 的 `/sync` 與 C10 規則，但 C10 的回傳型別與 C2 的原因代碼都沒有 `sync_busy`，而且 Open questions 又說它是 Should。(3) 同步的「同時只允許一個」鎖在 U10 還是 U14 沒說，失敗或 throw 時是否釋放也沒說。 | 定死：`AppSettings.github()` 的 token 與 repo 是否存在判斷由 U1 提供，U14 只補按鈕停用與畫面；`/sync` 與 `/vulns/:id/issue` 的 `no_token` 重導由 U10、U13 各自寫。把 `sync_busy` 加進 C10 回傳與 C2；同步鎖放在哪個 Unit、用 finally 釋放、也要在 Open questions 決定是否列入第一版。 | Resolved (reviewer) |
| R-03 | Major | aidlc/spaces/default/intents/261214-vulntrack-build/inception/contract-design/contract-summary.md > C9 `VulnImport.importBatch`、C7 `markFixedBySync`、`runInTransaction` | `importBatch` 的輸入已含 `fixed: FixedWriteback[]`，回傳含 `fixed`，但寫入已修復要經 U6 的 `StatusWorkflow`，而 U10 不依賴 U6（只有 U12 依賴）。U10 在隔離副本裡不能實作這個欄位。另外 `markFixedBySync` 回傳 Result（R-04 狀態已變時會失敗），而 `importBatch` 說「任一筆失敗整批回滾並 throw」：預期失敗（狀態已被人改掉）要略過還是整批回滾，沒有定。`runInTransaction` 與 `importBatch` 的交易誰包誰、能否巢狀也沒說。 | 在 C9 註明 U10 版本的 `fixed` 只接受空陣列（或由 U12 新增這個欄位）；寫明 `markFixedBySync` 回傳 `ok: false` 時該筆略過並計入原因、不 throw，只有程式錯誤才回滾整批；說明 `importBatch` 內部使用 `runInTransaction`，呼叫端不得自己再包。 | Resolved (reviewer) |
| R-04 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/contract-design/contract-summary.md > C15 `/sync` 與 `/` 的 `reason` 參數、C2 `GitHubErrorKind` | C15 與 C2 用 `unauthorized／forbidden／repo_not_found／timeout／other` 當 `reason` 值，但 `interaction-spec.md` 的結果訊息代碼表與錯誤處理列寫 `reason=<401\|403\|404\|timeout\|other>`，原因文字表也用 401／403／404。兩邊拼法不同，Dev 會各寫各的。另外 `sa_unset` 只出現在 `/sync` 描述，沒列在 `/` 的參數表。 | 選一種寫法（建議跟 TS 型別 `GitHubErrorKind`），同步更新 `interaction-spec.md`；`/` 參數表補 `sa_unset`。 | Resolved (reviewer) |
| R-05 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/contract-design/contract-summary.md > C15 `/security-agent/run`、C12、規則段「notice 代碼」 | `mockups.md` 路徑表有 `sa_started`、`sa_done`，C15 寫「進行中或未啟用時重導並帶對應代碼」卻沒有列出代碼名稱，C2 的 `review_running`、`review_failed`、`review_timeout`、`review_output_invalid`、`security_agent_review_disabled` 與 `interaction-spec.md` 代碼表（目前沒有任何 `sa_*` 行）也對不起來。C12 的 `ReviewRunner` 未寫 15 分鐘逾時（`requirements.md` FR4.9、`components.md`）。`issue_unsaved` 在 C11 回傳型別使用，卻不在 C2 的 `IssueLauncher` 原因代碼清單。 | 補齊 `sa_*` 的 notice 代碼與對應原因代碼，加進 interaction-spec 代碼表；C12 寫上 15 分鐘上限；C2 補 `issue_unsaved`。 | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/contract-design/contract-summary.md > 共通規則「逾時」、C4 `createIssue` | 逾時只定每次呼叫 10 秒，沒有同步整體上限；分頁很多頁時一次同步會跑很久，期間同步鎖一直佔著。`createIssue` 逾時時 GitHub 端可能已建立 Issue，回 `timeout` 後使用者再按會重複開 Issue，與 US3.2「不重開」衝突，`issue_unsaved` 只涵蓋存回失敗。`components.md` 提到的「建立 label」在 C4 也沒有對應操作（GitHub 建 Issue 時帶不存在的 label 是否自動建立，沒有寫）。 | 寫明整體上限或「接受不設」的決定；在 C11 註明 createIssue 逾時的處理（例如提示人先到 GitHub 確認）；說明 label 由 createIssue 一併處理。 | Resolved (reviewer) |
| R-07 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/contract-design/contract-summary.md > C10 `GitHubSync`、C4（U1 的假 client 與 `/sync`） | 骨架 U1 的 `/sync` 要經假 client 匯入一筆漏洞，但 `GitHubSync`、`VulnImport` 的提供者是 U10。U1 內的最小同步服務長什麼形狀、U10 如何取代它，以及誰負責在 app 組裝處選擇假 client 或 U9 的 Octokit client（C14 的設定如何傳入），都沒有定義。 | 在 C10 註明 U1 先建立 `GitHubSync` 介面與最小實作，U10 換掉實作；寫明組裝處（composition root）在 U1，U9／U10 如何接上。 | Resolved (reviewer) |
| R-08 | Major | aidlc/spaces/default/intents/261214-vulntrack-build/inception/contract-design/contract-summary.md > C10 versions U1（skeletonSync）、C7 `create` 與 NewVulnInput、C9 importBatch | U1 的 skeletonSync 與 U10 的 importBatch 都要寫入來源為 dependabot、帶 sourceKey 的漏洞，但 C7 唯一的寫入操作 `create` 的 NewVulnInput 只允許 source 為 manual 或 aws_security_agent，也沒有 sourceKey 欄位，且 invalid_source 會拒絕 dependabot。骨架無法經 VulnRegistry 寫入匯入的漏洞，去重（unique source+source_key）也沒有地方寫入鍵。 | 在 C7 加一個匯入專用的寫入操作（例如 createImported，輸入含 source、sourceKey、sourceUrl，由 U1 提供，importBatch 在交易內呼叫），或讓 create 在匯入路徑接受 dependabot 與 sourceKey；並寫明 skeletonSync 用哪一個。 | New |
| R-09 | Major | aidlc/spaces/default/intents/261214-vulntrack-build/inception/contract-design/contract-summary.md > C7 `runInTransaction`、`markFixedBySync`、`changeStatus`；C9 rules | `runInTransaction` 不支援巢狀，而 `markFixedBySync` 要在 importBatch 的交易內寫入漏洞與 StatusChange（ADR-002 要求同一交易）。若它沿用 `changeStatus` 的交易寫法就會巢狀；它的簽章也沒有 tx 參數，沒說明如何加入外層交易。U12 開發者必須自己猜。 | 寫明 markFixedBySync 不自開交易、在外層交易的同一連線上執行（或加 tx 參數），並說明與 changeStatus 共用的內部寫入函式；或把 importBatch 的交易規則改成可在交易內呼叫的內部版本。 | New |
| R-10 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/contract-design/contract-summary.md > C14 檔頭註解「U14 補 token 判斷」；對照 unit-of-work.md 的 U14 負責與元件對照「AppSettings：U1（最小）、U14（token 判斷）」 | 約定把 token／repo 判斷移到 U1，但同一段檔頭註解與上游 unit-of-work.md 仍寫 U14 負責 token 判斷，兩者互相矛盾。 | 改掉 C14 檔頭註解，並在約定中註明這是對 unit-of-work.md 的刻意調整（或請 Units Generation 同步更新）。 | New |
| R-11 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/contract-design/contract-summary.md > C15 `/security-agent/run` 的 303 說明；C12 `status()` | `POST` 先回 sa_started，之後的 sa_done、sa_error 靠「完成後重新整理列表」顯示，但網址 notice 只能在重導時帶出；沒說明列表頁何時、如何依 `status().lastResult` 顯示這些訊息，也沒說顯示後是否清除。另外 sa_* 代碼要由 U16 修改已核准的 interaction-spec。 | 寫明列表頁讀 `status()` 顯示結果訊息的規則（顯示一次或保留），並說明 sa_* 代碼只加在 notices.ts，interaction-spec 的更新由誰在何時處理。 | New |

> R-01 Reviewer note: C5 已拆明：computePriority／computeDueDate 屬 U1，isOverdue 屬 U5，只有 U4、U8 與 OverdueTag 呼叫；ListFilters 的 overdue 由 U4 新增。與依賴圖一致（U4、U8 都依賴 U5）。

> R-02 Reviewer note: sync_busy 已進 C2 與 C10；鎖在 U10、只存記憶體、finally 釋放；AppSettings.github() 在 U1。仍有與 unit-of-work.md 的出入，見新發現 3。

> R-03 Reviewer note: fixed 欄位改由 U12 新增，fixedSkipped 與預期失敗略過的規則已寫明。仍有交易巢狀問題，見新發現 2。

> R-04 Reviewer note: GitHubErrorKindInUrl 對照集中在 notices.ts，`/` 已補 sa_unset。

> R-05 Reviewer note: sa_* 代碼、C12 的 15 分鐘逾時、issue_unsaved 都已補上。非同步結果如何顯示見新發現 4。

> R-06 Reviewer note: 不設同步整體上限的理由已寫；createIssue 逾時提示、label 驗證已列入 Open questions。

> R-07 Reviewer note: C10 的 versions 與 C14 的 createApp／server.ts 已寫明，U9 合併後只改一行。

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 依賴圖人工核對 | 無循環；C5、C7、C10 的提供者與依賴方向與 unit-of-work-dependency.md 一致 | 隔離副本可行，唯 skeletonSync 的寫入操作缺口（新發現 1）會讓 U1 無法獨立完成 |

### Summary

上一輪 R-01～R-07 都已修正，提供者與依賴方向與上游一致。剩兩個需處理的 Major：匯入漏洞缺少合法的寫入操作（來源與 sourceKey），以及 markFixedBySync 與不支援巢狀交易的衝突；數量在上限內，結論為 READY，但建議核准前一併改掉。
