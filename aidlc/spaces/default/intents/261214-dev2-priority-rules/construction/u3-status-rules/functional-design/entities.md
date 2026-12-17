# U3 u3-status-rules 的實體（Functional Design）

> 來源：`inception/units-generation/unit-of-work.md`（U3）、`inception/units-generation/unit-of-work-story-map.md`、`inception/user-stories/stories.md`（US4.3～US4.7）、`inception/requirements-analysis/requirements.md`（FR3.1～FR3.4、A24、A25）、`inception/domain-design/components.md`（StatusRules）、`inception/contract-design/contract-summary.md`（C4）、主線契約 C2、C6（`261214-vulntrack-build/inception/contract-design/contract-summary.md`）、`src/contracts/domain.ts`、`src/contracts/result.ts`、`functional-design-questions.md` Q1～Q8。
>
> U3 不新增資料表或欄位。依 Q1，介面照主線契約 C6 `StatusWorkflow`，取代這份工作契約 C4 的 `validateStatusChange`、`RuleResult`。`Vulnerability`、`StatusChange`、`VulnStatus`、`ChangedBy`、`Priority` 沿用 `src/contracts/domain.ts`（彥志擁有）。

```yaml
entities:
  - name: TransitionInput
    description: checkTransition 的輸入；主線 C6 的欄位，加上一個可選的新增欄位 triage
    owner: StatusWorkflow（彥煒，Dev 2）
    file: src/contracts/statusWorkflow.ts
    attributes:
      - { name: current, type: VulnStatus, required: true, allowed: [new, in_progress, fixed, closed, risk_accepted] }
      - { name: target, type: VulnStatus, required: true, allowed: [new, in_progress, fixed, closed, risk_accepted] }
      - { name: priority, type: "Priority | null", required: true, note: "null 表示待分級（U1 computePriority 的結果）" }
      - { name: reason, type: "string | null", required: true, note: "只含空白字元（含全形空白、換行）視為未填；sync 來源忽略" }
      - { name: retestMethod, type: "string | null", required: true, note: "同上；sync 來源忽略" }
      - { name: changedBy, type: ChangedBy, required: true, allowed: [person, sync] }
      - { name: triage, type: "PriorityInput", required: false, note: "新增（Q3 契約規則允許）。有傳時，待分級拒絕會在 fields 標出缺值的分級欄位（U1 missingTriageFields）" }
    constraints:
      - 不含 source；型別上拿不到漏洞來源（NFR7）
      - 不含 today；U3 不產生紀錄，不需要日期（Q4）
  - name: TransitionResult
    description: checkTransition 的輸出
    type: "Result<void, StatusWorkflowReason>"
    attributes:
      - { name: ok, type: boolean, required: true }
      - { name: reason, type: StatusWorkflowReason, required: "失敗時", note: "等於 reasons[0]" }
      - { name: reasons, type: "StatusWorkflowReason[]", required: false, note: "新增（Q2 B）：失敗分支的可選欄位，依判斷順序列出全部違反，至少一項" }
      - { name: fields, type: "Record<string, StatusWorkflowReason>", required: false, note: "有問題的欄位 → 原因代碼，例如 reason → reason_required" }
  - name: AllowedTarget
    description: listAllowedTargets 清單的一項（主線 C6 形狀，Q6 A）
    owner: StatusWorkflow
    attributes:
      - { name: target, type: VulnStatus, required: true }
      - { name: enabled, type: boolean, required: true }
      - { name: disabledReason, type: StatusWorkflowReason, required: false, allowed: [p1_cannot_accept_risk, untriaged_cannot_accept_risk] }
  - name: StatusWorkflowReason
    description: 原因代碼（src/contracts/result.ts 已列）；U3 新增 status_unchanged（Q3）
    allowed: [transition_not_allowed, must_pass_in_progress_and_fixed, must_be_in_progress_first, retest_method_required, reason_required, p1_cannot_accept_risk, untriaged_cannot_accept_risk, accepted_risk_edit_would_be_p1, closed_locked, cannot_revert_to_unknown, status_unchanged]
    note: accepted_risk_edit_would_be_p1、cannot_revert_to_unknown 屬於 checkEdit（#9），U3 不產生（Q7）
  - name: syncFixedReason
    description: 同步改成已修復時的固定理由常數，值為「關聯 Issue 已由合併的 PR 關閉」；寫入端寫紀錄時使用（Q8 A）
    owner: StatusWorkflow
  - name: StatusChange
    description: 狀態變更紀錄（VulnRegistry 擁有）；U3 不產生、不寫入，只約定寫入端在 checkTransition 允許後才寫（Q4 B）
    owner: VulnRegistry（彥志）
    file: src/contracts/domain.ts
relationships:
  - { from: TransitionInput, to: TransitionResult, cardinality: "1 → 1" }
  - { from: AllowedTarget, to: VulnStatus, cardinality: "多 → 1" }
```

## 摘要

- U3 只有值型別，沒有自己的實體或資料表。
- 輸入照主線 C6；新增兩處，都是可選欄位：輸入的 `triage`、結果失敗分支的 `reasons`。
- 新增一個原因代碼 `status_unchanged` 與一個常數 `syncFixedReason`。
- `src/contracts/result.ts` 是彥志的共用檔；`reasons` 與 `status_unchanged` 在開 PR 前先告知彥志（團隊約定：改共用型別前先協調）。

## 與這份工作契約 C4 的差異

| C4（Contract Design） | 本設計（主線 C6，Q1） |
|---|---|
| `validateStatusChange(req)` 回傳 `RuleResult<StatusChangeDraft>` | `checkTransition(input)` 回傳 `Result<void, StatusWorkflowReason>`；紀錄內容由寫入端產生（Q4 B、Q8 A） |
| `RuleError { field?, message }` 帶中文訊息 | 原因代碼；中文訊息由 `statusWorkflowMessages` 對照（同 U1 的 `triageMessages`） |
| `source: 'user' \| 'sync'` | `changedBy: 'person' \| 'sync'` |
| `allowedNextStatuses(vuln, source)` | `listAllowedTargets({ current, priority })`，附停用與原因（Q6 A） |
| `src/domain/status.ts` | `src/contracts/statusWorkflow.ts`、`src/status/statusWorkflow.ts` |
