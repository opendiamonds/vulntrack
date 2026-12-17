## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261214-dev2-priority-rules/inception/contract-design/contract-summary.md > C3 `isOverdue`、`OverdueInput`、C1 `RuleField`、待決問題 OQ-C3 | OQ-C3 要處理「today 早於發現日」，但 `OverdueInput` 只有 `dueDate` 與 `status`，沒有 `discoveredOn`，簽名無法表達這個失敗。`dueDate` 不合法時也沒有對應的 `RuleField`（只有 `discoveredOn`、`today` 等），錯誤無法指到欄位。契約表面上已定成 `RuleResult<boolean>`，實際上失敗模式還沒定。 | 在契約中決定 `isOverdue` 的失敗範圍：若要檢查「today 早於發現日」就把 `discoveredOn` 納入輸入，否則把這一項從 OQ-C3 移除。同時決定 `dueDate` 不合法時指向哪個 `RuleField`，必要時新增 `'dueDate'`。 | New |
| R-02 | Major | aidlc/spaces/default/intents/261214-dev2-priority-rules/inception/contract-design/contract-summary.md > C1 `RuleError`、C4 `validateStatusChange`、ADR-004 | `RuleError` 只有 `field?` 與中文 `message`，沒有穩定的錯誤代碼。ADR-004 要求 GitHubSync 看到拒絕就略過，並說明想區分「略過」與「真正錯誤」時要看拒絕原因。但契約又把「改變錯誤訊息的意義」列為破壞性變更，等於要金泓比對中文字串。這是脆弱的耦合，改一個字就會讓同步的略過邏輯失效。 | 在 `RuleError` 新增穩定的可選 `code`（例如 `'unchanged'`、`'closedTerminal'`、`'notAllowed'`、`'p1NoAcceptRisk'`），列為契約的一部分，並讓同步依 `code` 判斷。也可以在契約中明說「不提供代碼，同步一律略過所有拒絕」。 | New |
| R-03 | Minor | aidlc/spaces/default/intents/261214-dev2-priority-rules/inception/contract-design/contract-summary.md > C2、C3、C4 的 `import type { Vuln } from '<共用型別檔，見 OQ-C1>'`、C5 | 型別檔路徑是佔位符，`Vuln['status']` 與 `Pick<Vuln, ...>` 又取決於 OQ5（缺值與「未判斷」是否同值、中文字串或英文代碼）。簽名在目前狀態下無法編譯，也無法決定 `classify` 的缺值判斷。upstream 已把骨架 PR 列為開工前提，所以這是已知相依，不是遺漏。 | 在骨架 PR 定案後、Code Generation 之前，把佔位符與 OQ5 填成實際路徑與欄位表示法。確認 Unit 開工前提的檢查涵蓋這一項。 | New |
| R-04 | Minor | aidlc/spaces/default/intents/261214-dev2-priority-rules/inception/contract-design/contract-summary.md > 契約擁有權規則「新增」、待決問題 OQ-C2、C4 `allowedNextStatuses` | 擁有權規則說「`RuleField` 新增值」可以直接做，OQ-C2 也說清單附上不可選原因「屬於新增」。但 `allowedNextStatuses` 目前回傳 `Vuln['status'][]`，附上原因會改變回傳形狀，屬於破壞性變更。另外呼叫端若對 `RuleField` 做窮盡 `switch`，新增成員會讓 `tsc` 失敗。兩者都與「新增不會壞掉」的主張不符。 | 若 OQ-C2 的答案是要附原因，現在就把新函式（例如 `describeNextStatuses`）當成新增，保留現有函式；並在契約中說明呼叫端處理 `RuleField` 必須有預設分支。 | New |
| R-05 | Minor | aidlc/spaces/default/intents/261214-dev2-priority-rules/inception/contract-design/contract-summary.md > C4 `StatusChangeRequest.reason`、`ChangeSource`、C5 `changeSource` | requirements A25 說同步來源「呼叫端不必、也不能另傳理由」，契約卻讓 `reason?` 在 `'sync'` 時被靜默忽略。`ChangeSource` 用 `'user' \| 'sync'`，requirements FR3.4 的值是「使用者」「同步」，是否採英文代碼要由 OQ5 決定，但契約沒把這件事列入待決。`RuleResult` 的「至少一項」也沒有在型別上強制。 | 把 `StatusChangeRequest` 寫成以 `source` 區分的聯集，讓 `'sync'` 的分支沒有 `reason`；把 `changeSource` 的值表示法加入 OQ5；必要時讓 `errors` 的型別為非空元組。 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 無（本階段未列驗證工具） | 不適用 | 以人工逐項對照 DAG 邊、ADR-002～ADR-005、A22～A25 與驗收條件。DAG 的兩條邊（U2→U1、U3→U1）由 C1、C2 涵蓋；外部使用者 VulnWeb、GitHubSync 與 VulnData 都有對應契約；四個必要區段（契約表、各契約規格、擁有權規則、待決問題表）齊全。 |

### Summary

契約結構完整、與 ADR-002～ADR-005 及 A22～A25 沒有矛盾，所有 DAG 邊與外部呼叫端都有契約。需要在核准前權衡的是兩個失敗模式還沒定好的地方：`isOverdue` 的簽名無法表達 OQ-C3 要處理的失敗，以及同步缺少穩定的錯誤代碼可判斷略過。OQ5 的佔位符是已知的開工前提，不阻擋核准。
