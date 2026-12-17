## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-17T03:50:10Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261214-dev2-priority-rules/construction/u3-status-rules/functional-design/functional-spec.md > 第 1 節「對已核准需求的調整」與 W10；traceability.json > AC4.6.1、AC4.6.2、AC4.6.3、AC4.2.1、AC4.6.6 | 本設計把「產生 StatusChange 內容」和「同步固定理由」從規則模組移給寫入端（Q4 B、Q8 A），已核准的 FR3.4、A25 和 `unit-of-work.md` 的 U3 範圍（「紀錄內容：依 StatusChange 形狀產生」）都沒有同步更新。5 條 AC 標成 N/A，理由是「由寫入端驗收」。但 W10 的約定（使用 `syncFixedReason`、日期為今天、同一交易寫入、拒絕時不寫）沒有寫進任何共用契約：主線 C6 沒有 `syncFixedReason`，主線 `changeStatus` 與 `markFixedBySync` 的簽章也沒提。主線 U6、U12 的負責人可能不知道要遵守，這 5 條 AC 之後可能沒有任何 Unit 驗收。 | 把 W10 的約定列為給主線 U6（`changeStatus`）與 U12（`markFixedBySync`）的明確待辦，並註明負責人（彥志、金泓）。同時更新或標註 FR3.4、A25、`unit-of-work.md` 的 U3 邊界，說明已改由寫入端產生。在 N/A 的 AC 上寫明哪個 Unit 驗收。 | New |
| R-02 | Minor | .../u3-status-rules/functional-design/functional-spec.md > 第 8 節測試要點（同步）對照 W8 步驟 1～3 與 rules.md > BR7.1、BR7.3 | 測試要點寫「同步從 `fixed`／`closed`／`risk_accepted` 改已修復」要拒絕（Q5），BR7.3 對應 `transition_not_allowed`。但依 W8 順序，`closed→fixed` 會先回 `closed_locked`，`fixed→fixed` 會先回 `status_unchanged`，只有 `risk_accepted→fixed` 才是 `transition_not_allowed`。`unit-of-work.md` 也寫同步一律是「一般拒絕」。測試與規則對這三種情況的預期原因代碼互相矛盾。 | 在 BR7.3 與測試要點寫清楚同步在這三種起點各回哪個代碼，或讓同步先判斷再套用 BR7.1。 | New |
| R-03 | Minor | .../u3-status-rules/functional-design/entities.md > TransitionResult 與「摘要」；src/contracts/result.ts 的 `Result`、`ok()`、`fail()` | 現有 `Result<void, R>` 成功分支是 `{ ok: true; value: void }`，`fail()` 也不能帶 `reasons`。規格寫成功是 `{ ok: true }`，失敗是 `{ ok: false, reason, reasons, fields }`，沒說 `ok()`、`fail()` 要不要一起改。Result 是共用型別，這項改動會影響所有元件。 | 在 `result.ts` 的變更範圍中寫明：失敗分支新增可選的 `reasons`，`fail()` 新增能帶 `reasons` 的寫法或另一個輔助函式，成功用 `ok(undefined)`。並確認這個改動不會破壞其他元件現有的 `Result` 用法，再通知彥志。 | New |
| R-04 | Minor | .../u3-status-rules/functional-design/entities.md > TransitionInput（`priority` 與 `triage`）；rules.md > BR7.4 | `priority` 與可選的 `triage` 是兩個來源，規格沒說兩者不一致時怎麼辦。例如 `priority` 為 `null`，但 `triage` 三欄都有值：此時仍回 `untriaged_cannot_accept_risk`，`fields` 卻是空的。 | 寫明以 `priority` 為準；`triage` 只用來標欄位，三欄都有值時不加欄位。並補一個測試案例。 | New |
| R-05 | Minor | .../u3-status-rules/functional-design/functional-spec.md > 第 2 節介面 | U3 只宣告 `checkTransition` 與 `listAllowedTargets`，但主線 C6 的 `StatusWorkflow` 還有 `checkEdit`（#9）與 `canOpenIssue`（#15）。在 #9、#15 完成前，主線 U7、U13 依 C6 全形狀呼叫會編譯失敗。規格也沒說後續怎麼擴充同一個介面與 `statusWorkflow` 物件。 | 寫明 #9、#15 會在同一個介面與物件上新增方法，並通知依賴它們的主線 Unit，在補上之前先不要呼叫。 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| aidlc engine sensor-traceability（functional-design，U3 traceability.json） | PASS：沒有 gaps、orphans 或 invalid entries | 36 條 AC 都有對應或有 N/A 理由；但 N/A 的 5 條沒有指定驗收的 Unit（見 Major 項）。 |
| 既有 BR 編號檢查（u1 的 rules.md） | U1 用 BR1.x～BR4.x，U3 用 BR6.x～BR9.x | 沒有編號衝突（BR5.x 屬於 U2）。 |

### Summary

U3 的規則面完整且可實作：轉換表、判斷順序、一次回報全部違反、允許的下一步清單，都能從文件直接推出，狀態機也沒有死路。主要風險在邊界：「產生紀錄內容」改由寫入端負責，這項約定沒有寫進主線契約，也沒有指名驗收的 Unit。其餘為可在 Code Generation 前順手補的小項。
