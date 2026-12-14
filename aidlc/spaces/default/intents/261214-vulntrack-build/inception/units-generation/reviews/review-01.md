## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14T00:00:00Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/unit-of-work-dependency.md > 機器可讀的依賴清單 u7-vuln-forms 與文字表 U7 列 | U7 只依賴 U1、U3，但 U7 的編輯會呼叫 `StatusWorkflow` 的「檢查編輯」（已關閉不能編輯、接受風險的漏洞編輯後變 P1 會被拒，AC6.2.4、AC6.2.5、AC2.3.5）。`unit-of-work.md` U7 實作備註也寫這條規則由 U6 判斷。在只有 main、U1、U3 的隔離副本裡沒有 `StatusWorkflow`，U7 的程式與測試無法通過。 | 在 U7 的 depends_on 加上 u6-status-workflow（文字表與 yaml 都改），並確認仍無循環（U6 不依賴 U7，目前不成環）。或明確說明 U7 不做這些拒絕規則，並把它們指給別的 Unit。 | New |
| R-02 | Major | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/unit-of-work-dependency.md > 依賴圖（U5、U3 之間沒有邊）；unit-of-work-story-map.md > US2.4 列 | U5 要把 `OverdueTag` 顯示在 S2 詳細頁（US2.4），但 S2 是 U3 建立的，U5 只依賴 U1。U5 的隔離副本裡沒有詳細頁，U5 在詳細頁的驗收條件無處實作；U3 也沒有依賴 U5。 | 擇一：U5 加依賴 U3；或 U3 加依賴 U5，由 U3 負責詳細頁上的逾期標籤。同步更新 `unit-of-work.md` 的 U3、U5 負責項目、依賴表與 yaml。 | New |
| R-03 | Major | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/unit-of-work.md > 元件與 Unit 的對照 VulnRegistry 列、U10 與 U12 負責項目 | `components.md` 列出的 VulnRegistry 操作中，下列沒有任何 Unit 認領：依來源鍵查是否已存在、一個交易中執行一批寫入（U10 的 `VulnImport` 需要）、列出已關聯 Issue 且狀態為新發現或處理中的漏洞、同步回寫已修復（U12 需要）、列出總覽需要的漏洞與已關閉紀錄（U8 需要）。對照表的 VulnRegistry 列沒有 U8、U10、U12。VulnRegistry 是唯一寫入口，沒人認領就會有 Unit 越界改共用檔，或各自做出不相容的版本。 | 在 VulnRegistry 列與 U8、U10、U12 的負責項目中，指定每個操作由哪個 Unit 加入。 | New |
| R-04 | Major | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/unit-of-work-dependency.md > U13 列（依賴 U3、U9）；docs/team-plan.md > Issue #15 依賴 #8、#11 | U13 的 `IssueLauncher` 要檢查「狀態不允許開 Issue」（`components.md` 錯誤表，FR5.2、FR5.3），並共用 `VulnStatus` 列舉；`components.md` 共同約定把 `VulnStatus` 放在 StatusWorkflow（Dev 2）。team-plan 的 #15 明確依賴 #8（U6），但 U13 沒有依賴 U6，也沒說明為什麼可以不依賴。這可能是 U1 先定義 `VulnStatus`，但文件沒寫。 | 加上 U13 依賴 U6；或在文件中寫明 `VulnStatus` 列舉由 U1 定義，U13 只用列舉、不用 StatusWorkflow 的規則，並說明為何與 team-plan 的 #15 依賴不同。 | New |
| R-05 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/unit-of-work.md > U14 負責；unit-of-work-dependency.md > U14 列 | U14 的「同步全有或全無」要涵蓋整個同步（含 U11 的審查意見匯入與 U12 的回寫，ADR-004 先全取回再一次寫入），但 U14 只依賴 U10、U13。U11、U12 先合併時，全有或全無的行為沒有在 U14 範圍內被驗證。 | 說明全有或全無在 U11、U12 加入後如何維持，例如各 Unit 的測試各自守住，或 U14 加依賴 U11、U12。 | New |
| R-06 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/unit-of-work-dependency.md > 整合點表最後一列；unit-of-work-story-map.md > US7.2 列 | 依賴表寫 U14 等未依賴 U2 的 Unit 用 U1 的最小版面，但沒寫 U1 的最小版面是否含 `NoticeBanner` 與 `notice` 代碼顯示。US7.2 的 Reached through 卻寫經 U2 的訊息區。U1 的 S1-b 同步成功訊息需要某種訊息顯示。 | 寫明 U1 最小版面提供的訊息顯示範圍，並讓 US7.2 的 Reached through 與依賴一致。 | New |
| R-07 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/unit-of-work.md > U8 負責；refined-mockups/mockups.md > S5 總覽 | S5 的數字是連到套好篩選（`overdue=1`、優先級）的列表連結，那些篩選是 U4 提供的，U8 沒有依賴 U4。在沒有 U4 的副本中連結可以產生但落到未篩選列表。 | 記錄為已知限制，或在 U8 驗收中只驗連結網址。 | New |
| R-08 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/traceability.json > coverage US1.1 | US1.1 在故事對照表由 U1 與 U10 兩個 Unit 承擔，traceability 只列 U1。 | traceability 補列 U10，或在對照表說明主要承擔者。 | New |
| R-09 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/inception/units-generation/unit-of-work-dependency.md > 可以同時進行的 Unit；unit-of-work-story-map.md > 各 Unit 內的實作順序 | 「U1 合併後：U2、U3、U5、U9」這類分組讀起來像先後與批次安排，這屬於 Delivery Planning。各 Unit 內的層次順序也是做法而非 Unit 邊界。文件開頭已聲明不建議順序，內文仍有排程味道。 | 把「可以同時進行」改成只陳述哪些 Unit 彼此沒有依賴，刪除批次式描述；層次順序留給各 Unit 的 Functional Design。 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 人工檢查 DAG | 無循環；U1 為唯一根 | 圖、文字表、yaml 的邊一致（U8 的 U1 為傳遞依賴） |
| 故事覆蓋 | 27 個故事皆有 Unit；traceability 27 筆 | 只有 US1.1 的目標欄比對照表少 U10 |
| 畫面與控制項歸屬 | mockups 的每個畫面都有 Unit | 問題在依賴而非歸屬 |
| 未執行 | 未執行任何 validate 指令 | 這次只有文件比對，沒有執行驗證工具 |

### Summary

DAG 無循環，yaml 與文字表一致，故事與畫面都有 Unit，骨架 U1 能單獨執行。但有 4 項 Major：U7 缺 U6、U5 與 U3 之間缺邊、VulnRegistry 的部分操作沒人認領、U13 與 U6 的關係沒交代。這些會讓某些 Unit 在隔離副本中編譯或測試失敗，因此 NOT-READY。
