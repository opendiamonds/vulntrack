## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14T00:00:00Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/unit-of-work-dependency.md > 機器可讀的依賴清單 u7-vuln-forms 與文字表 U7 列 | U7 只依賴 U1、U3，但 U7 的編輯會呼叫 `StatusWorkflow` 的「檢查編輯」（已關閉不能編輯、接受風險的漏洞編輯後變 P1 會被拒，AC6.2.4、AC6.2.5、AC2.3.5）。`unit-of-work.md` U7 實作備註也寫這條規則由 U6 判斷。在只有 main、U1、U3 的隔離副本裡沒有 `StatusWorkflow`，U7 的程式與測試無法通過。 | 在 U7 的 depends_on 加上 u6-status-workflow（文字表與 yaml 都改），並確認仍無循環（U6 不依賴 U7，目前不成環）。或明確說明 U7 不做這些拒絕規則，並把它們指給別的 Unit。 | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/unit-of-work-dependency.md > 依賴圖（U5、U3 之間沒有邊）；unit-of-work-story-map.md > US2.4 列 | U5 要把 `OverdueTag` 顯示在 S2 詳細頁（US2.4），但 S2 是 U3 建立的，U5 只依賴 U1。U5 的隔離副本裡沒有詳細頁，U5 在詳細頁的驗收條件無處實作；U3 也沒有依賴 U5。 | 擇一：U5 加依賴 U3；或 U3 加依賴 U5，由 U3 負責詳細頁上的逾期標籤。同步更新 `unit-of-work.md` 的 U3、U5 負責項目、依賴表與 yaml。 | Resolved (reviewer) |
| R-03 | Major | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/unit-of-work.md > 元件與 Unit 的對照 VulnRegistry 列、U10 與 U12 負責項目 | `components.md` 列出的 VulnRegistry 操作中，下列沒有任何 Unit 認領：依來源鍵查是否已存在、一個交易中執行一批寫入（U10 的 `VulnImport` 需要）、列出已關聯 Issue 且狀態為新發現或處理中的漏洞、同步回寫已修復（U12 需要）、列出總覽需要的漏洞與已關閉紀錄（U8 需要）。對照表的 VulnRegistry 列沒有 U8、U10、U12。VulnRegistry 是唯一寫入口，沒人認領就會有 Unit 越界改共用檔，或各自做出不相容的版本。 | 在 VulnRegistry 列與 U8、U10、U12 的負責項目中，指定每個操作由哪個 Unit 加入。 | Resolved (reviewer) |
| R-04 | Major | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/unit-of-work-dependency.md > U13 列（依賴 U3、U9）；docs/team-plan.md > Issue #15 依賴 #8、#11 | U13 的 `IssueLauncher` 要檢查「狀態不允許開 Issue」（`components.md` 錯誤表，FR5.2、FR5.3），並共用 `VulnStatus` 列舉；`components.md` 共同約定把 `VulnStatus` 放在 StatusWorkflow（Dev 2）。team-plan 的 #15 明確依賴 #8（U6），但 U13 沒有依賴 U6，也沒說明為什麼可以不依賴。這可能是 U1 先定義 `VulnStatus`，但文件沒寫。 | 加上 U13 依賴 U6；或在文件中寫明 `VulnStatus` 列舉由 U1 定義，U13 只用列舉、不用 StatusWorkflow 的規則，並說明為何與 team-plan 的 #15 依賴不同。 | Resolved (reviewer) |
| R-05 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/unit-of-work.md > U14 負責；unit-of-work-dependency.md > U14 列 | U14 的「同步全有或全無」要涵蓋整個同步（含 U11 的審查意見匯入與 U12 的回寫，ADR-004 先全取回再一次寫入），但 U14 只依賴 U10、U13。U11、U12 先合併時，全有或全無的行為沒有在 U14 範圍內被驗證。 | 說明全有或全無在 U11、U12 加入後如何維持，例如各 Unit 的測試各自守住，或 U14 加依賴 U11、U12。 | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/unit-of-work-dependency.md > 整合點表最後一列；unit-of-work-story-map.md > US7.2 列 | 依賴表寫 U14 等未依賴 U2 的 Unit 用 U1 的最小版面，但沒寫 U1 的最小版面是否含 `NoticeBanner` 與 `notice` 代碼顯示。US7.2 的 Reached through 卻寫經 U2 的訊息區。U1 的 S1-b 同步成功訊息需要某種訊息顯示。 | 寫明 U1 最小版面提供的訊息顯示範圍，並讓 US7.2 的 Reached through 與依賴一致。 | Resolved (reviewer) |
| R-07 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/unit-of-work.md > U8 負責；refined-mockups/mockups.md > S5 總覽 | S5 的數字是連到套好篩選（`overdue=1`、優先級）的列表連結，那些篩選是 U4 提供的，U8 沒有依賴 U4。在沒有 U4 的副本中連結可以產生但落到未篩選列表。 | 記錄為已知限制，或在 U8 驗收中只驗連結網址。 | Resolved (reviewer) |
| R-08 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/traceability.json > coverage US1.1 | US1.1 在故事對照表由 U1 與 U10 兩個 Unit 承擔，traceability 只列 U1。 | traceability 補列 U10，或在對照表說明主要承擔者。 | Resolved (reviewer) |
| R-09 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/unit-of-work-dependency.md > 可以同時進行的 Unit；unit-of-work-story-map.md > 各 Unit 內的實作順序 | 「U1 合併後：U2、U3、U5、U9」這類分組讀起來像先後與批次安排，這屬於 Delivery Planning。各 Unit 內的層次順序也是做法而非 Unit 邊界。文件開頭已聲明不建議順序，內文仍有排程味道。 | 把「可以同時進行」改成只陳述哪些 Unit 彼此沒有依賴，刪除批次式描述；層次順序留給各 Unit 的 Functional Design。 | Resolved (reviewer) |
| R-10 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/unit-of-work-dependency.md > 彼此沒有依賴的 Unit，最後一個項目 | 最後一行「U2 與 U1 以外的任何 Unit 都沒有依賴；U8 與 U9～U16 都沒有依賴」語意不清，前半句容易被讀成 U2 與其他 Unit 都沒有關係。實際上 U2 只依賴 U1，且沒有 Unit 依賴 U2；U8 與 U9～U16 之間也確實互不依賴。 | 改寫成明確句子，例如「U2 只依賴 U1，沒有任何 Unit 依賴 U2；U8 與 U9～U16 互不依賴」，或刪除這一行。 | New |
| R-11 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/unit-of-work.md > U14 實作備註（整體測試） | 整體測試的範圍是「開發 U14 時 main 上已有的同步步驟」，在隔離副本中只含 U10 與 U13 的依賴，U11、U12 是否在內取決於合併時機。若 U14 先於 U11/U12 合併，U11/U12 的「這一步失敗不寫入」測試仍由各自 Unit 守住，所以不是缺口，但整體測試的涵蓋範圍會因時機而變。 | 在 U14 備註補一句：U14 的整體測試只保證合併當下已存在的步驟，之後加入的步驟靠各自 Unit 的測試。 | New |
| R-12 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/unit-of-work-dependency.md > Unit 之間的整合點，`StatusWorkflow` 列 | 使用者欄列 U8，但 U8 只讀 U6 寫入的狀態變更紀錄，並不呼叫 `StatusWorkflow` 規則；U8 對 U6 的依賴理由（文字表）是正確的。 | 把該列使用者的 U8 移除，或在性質欄註明 U8 讀的是狀態紀錄資料。 | New |

> R-01 Reviewer note: U7 已依賴 U6，文字表、mermaid、yaml 三處一致。

> R-02 Reviewer note: U5 已依賴 U3，U5 負責把 OverdueTag 放進詳細頁，三處一致。

> R-03 Reviewer note: VulnRegistry 操作已分到 U8、U10、U12，元件對照表已更新。

> R-04 Reviewer note: U13 已依賴 U6；共用列舉定義在 U1。

> R-05 Reviewer note: 不加依賴，改由 U10 建結構、U11/U12 各自測、U14 整體測；已寫在 U14 備註與依賴文件。

> R-06 Reviewer note: U1 最小訊息區已寫明，US7.2 Reached through 一致。

> R-07 Reviewer note: 已記為已知限制，驗收只驗連結網址。

> R-08 Reviewer note: US1.1、US5.1 主要承擔者 U1 已寫明，與 traceability.json 一致。

> R-09 Reviewer note: 已改為列出彼此無依賴的 Unit 組；Unit 內層次標為草案。

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 手動檢查 DAG（含傳遞閉包） | 無循環；U1 為唯一根，所有 Unit 直接或間接依賴 U1 | 符合文件宣稱 |
| mermaid、文字表、yaml 邊清單比對 | 16 個 Unit 的依賴三處完全一致 | 通過 |
| 「彼此沒有依賴」五組逐組檢查（含間接依賴） | 五組內任兩個 Unit 皆無直接或間接依賴（例如 U5 與 U6 都依賴 U3 但互不依賴；U12、U14 依賴 U6、U10、U13 但與 U11、U15、U16 互不依賴） | 通過；僅最後一行文字不清（見 Minor） |
| 隔離副本可通過性 | 每個 Unit 需要的資料表欄位（含 `issueNumber`、`issueUrl`，屬 `Vulnerability` 實體，在 U1）、假 client、共用列舉、`StatusChange`（U6）皆在其依賴閉包內；U12 可用測試資料設定已關聯 Issue，不需要 U13 | 通過 |
| traceability.json 對照 | 27 個故事全有目標，與故事對照表一致 | 通過 |

### Summary

上一輪 R-01～R-09 全部已解決，修改沒有引入循環或三處不一致，彼此無依賴的各組經傳遞閉包確認互不依賴，各 Unit 在隔離副本中都有足夠的依賴。只剩三個不阻擋的文字層面小問題，可在核准時順手修正。
