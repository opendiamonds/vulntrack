# U3 u3-status-rules 的業務規則（Functional Design）

> 來源：`inception/requirements-analysis/requirements.md`（FR3.1～FR3.4、NFR1、NFR7、NFR8、A24、A25）、`inception/user-stories/stories.md`（US4.3～US4.7）、`inception/units-generation/unit-of-work.md`（U3）、`inception/domain-design/components.md`（StatusRules）、`inception/contract-design/contract-summary.md`（C4）、主線契約 C2、C6、主線 FR4.5、`entities.md`、`functional-design-questions.md` Q1～Q8。

```yaml
rules:
  - id: BR6.1
    statement: 人（person）只能做主線 FR3.1 表內的五種變更
    category: policy
    applies_to: checkTransition、listAllowedTargets
    trigger: changedBy = person
    logic: "允許的 (current → target)：new→in_progress、in_progress→fixed、fixed→closed、new/in_progress/fixed→risk_accepted、risk_accepted→in_progress；其他都不在表內"
    violation: 見 BR7.2
    source: FR3.1
  - id: BR6.2
    statement: 同步（sync）只能把新發現、處理中改成已修復，且沒有其他條件
    category: policy
    applies_to: checkTransition
    trigger: changedBy = sync
    logic: "IF target = fixed AND current ∈ {new, in_progress} THEN 允許；理由與複測方式即使有傳也忽略"
    violation: 見 BR7.3
    source: FR3.1、主線 FR4.5、Q5
  - id: BR6.3
    statement: 改成已關閉必須填複測方式
    category: validation
    applies_to: fixed→closed
    trigger: changedBy = person
    logic: "IF retestMethod 為 null 或只含空白字元 THEN 違反 retest_method_required（欄位 retestMethod）"
    violation: 拒絕
    source: FR3.1
  - id: BR6.4
    statement: 改成接受風險必須填理由，且優先級為 P2～P4
    category: validation
    applies_to: new/in_progress/fixed→risk_accepted
    trigger: changedBy = person
    logic: "IF priority = P1 THEN 違反 p1_cannot_accept_risk；IF priority = null THEN 違反 untriaged_cannot_accept_risk；IF reason 為 null 或只含空白 THEN 違反 reason_required（欄位 reason）"
    violation: 拒絕，依 BR7.4 一次回報全部
    source: FR3.1、FR3.2
  - id: BR6.5
    statement: 重新開啟接受風險必須填理由
    category: validation
    applies_to: risk_accepted→in_progress
    trigger: changedBy = person
    logic: "IF reason 為 null 或只含空白 THEN 違反 reason_required（欄位 reason）"
    violation: 拒絕
    source: FR3.3
  - id: BR6.6
    statement: 只含空白字元（空格、Tab、換行、全形空白）的理由或複測方式視為未填
    category: validation
    applies_to: BR6.3、BR6.4、BR6.5
    trigger: 檢查必填文字
    logic: "IF 去掉前後空白字元（含 U+3000）後為空字串 THEN 視為未填"
    violation: 對應欄位必填
    source: FR3.1
  - id: BR7.1
    statement: 已關閉或狀態沒有改變時只回報一個原因
    category: policy
    applies_to: checkTransition
    trigger: 判斷第一步
    logic: "IF current = closed THEN closed_locked（含 target 也是 closed）；ELSE IF target = current THEN status_unchanged"
    violation: 拒絕，reasons 只有一項，沒有 fields
    source: FR3.1、A24、Q3
  - id: BR7.2
    statement: 人的變更不在表內時只回報一個原因
    category: policy
    applies_to: checkTransition
    trigger: changedBy = person 且不符合 BR6.1
    logic: "new→closed → must_pass_in_progress_and_fixed；new→fixed → must_be_in_progress_first；其他 → transition_not_allowed"
    violation: 拒絕，reasons 只有一項，不檢查理由、複測方式等欄位
    source: FR3.1、A24
  - id: BR7.3
    statement: 同步的變更不符合 BR6.2 時是一般拒絕
    category: policy
    applies_to: checkTransition
    trigger: changedBy = sync
    logic: "BR7.1 之後：target ≠ fixed → transition_not_allowed；current = risk_accepted → transition_not_allowed"
    violation: 拒絕；同步看到拒絕就略過，不寫紀錄
    source: Q5、ADR-004
  - id: BR7.4
    statement: 表內的變更一次回報所有違反的條件
    category: policy
    applies_to: checkTransition
    trigger: 符合 BR6.1 的轉換
    logic: "收集 BR6.3～BR6.5 的違反；順序為優先級相關（p1／untriaged）在前、必填欄位在後；reason = reasons[0]；fields 放每個有問題的欄位；待分級且有傳 triage 時，缺值的分級欄位各標 untriaged_cannot_accept_risk"
    violation: "{ ok: false, reason, reasons, fields }"
    source: FR3.1、FR3.2、A24、AC4.4.6、Q2
  - id: BR7.5
    statement: 允許時回傳 ok，不產生紀錄；寫入端只有在 ok 時才寫狀態與紀錄
    category: constraint
    applies_to: checkTransition 與寫入端
    trigger: 驗證完成
    logic: "IF 沒有違反 THEN { ok: true }；拒絕時沒有任何可寫的內容"
    violation: —
    source: FR3.4、AC4.6.4、Q4
  - id: BR8.1
    statement: 允許的下一步清單與 checkTransition 使用同一張轉換表
    category: calculation
    applies_to: listAllowedTargets
    trigger: 詳細頁取得狀態選單
    logic: "列出 BR6.1 中 current 的每個目標，依 vulnStatuses 的順序；closed 回空清單；只限同步的 new→fixed 不列"
    violation: —
    source: FR3.1、AC4.7.5、Q6
  - id: BR8.2
    statement: 不可選的接受風險列出但停用並附原因
    category: calculation
    applies_to: listAllowedTargets
    trigger: target = risk_accepted
    logic: "IF priority = P1 THEN enabled=false、disabledReason=p1_cannot_accept_risk；IF priority = null THEN enabled=false、disabledReason=untriaged_cannot_accept_risk；其他 enabled=true。必填欄位不影響清單"
    violation: —
    source: FR3.2、AC4.7.5、Q6
  - id: BR9.1
    statement: 同步改成已修復的固定理由由規則模組匯出，寫入端一律使用它
    category: policy
    applies_to: syncFixedReason 常數
    trigger: 寫入端寫同步紀錄
    logic: "syncFixedReason = 「關聯 Issue 已由合併的 PR 關閉」；寫入端不得另寫文字"
    violation: —
    source: FR3.4、A25、Q8
  - id: BR9.2
    statement: 原因代碼是英文識別字，繁體中文訊息另外對照
    category: policy
    applies_to: statusWorkflowMessages
    trigger: 畫面顯示拒絕原因
    logic: "每個 StatusWorkflowReason 對應一段繁中訊息（例如 p1_cannot_accept_risk → 「P1 漏洞不允許接受風險」）；欄位以識別字標出"
    violation: —
    source: NFR8、AC4.7.7
  - id: BR9.3
    statement: 純函式，不讀時鐘、不存取資料庫與網路，不依漏洞來源分支，不寫 log
    category: constraint
    applies_to: StatusWorkflow 全部
    trigger: 一律
    logic: 輸入相同結果就相同
    violation: —
    source: NFR1、NFR7、A22
```

## 規則摘要

| ID | 類別 | 規則 | 來源 |
|----|------|------|------|
| BR6.1 | policy | 人只能做 FR3.1 表內的變更 | FR3.1 |
| BR6.2 | policy | 同步只能把新發現、處理中改成已修復 | FR3.1、FR4.5、Q5 |
| BR6.3 | validation | 關閉必填複測方式 | FR3.1 |
| BR6.4 | validation | 接受風險：P2～P4 且必填理由 | FR3.1、FR3.2 |
| BR6.5 | validation | 重新開啟必填理由 | FR3.3 |
| BR6.6 | validation | 只含空白字元視為未填 | FR3.1 |
| BR7.1 | policy | 已關閉／沒有改變只回一個原因 | A24、Q3 |
| BR7.2 | policy | 人的變更不在表內只回一個原因 | A24 |
| BR7.3 | policy | 同步不符合 BR6.2 是一般拒絕 | Q5 |
| BR7.4 | policy | 表內變更一次回報全部違反 | A24、Q2 |
| BR7.5 | constraint | 允許才寫，拒絕不產生紀錄 | FR3.4、Q4 |
| BR8.1 | calculation | 下一步清單用同一張表 | AC4.7.5、Q6 |
| BR8.2 | calculation | P1／待分級的接受風險停用並附原因 | FR3.2、Q6 |
| BR9.1 | policy | 匯出同步固定理由常數 | A25、Q8 |
| BR9.2 | policy | 代碼英文、訊息繁中 | NFR8 |
| BR9.3 | constraint | 純函式、不依來源 | NFR1、NFR7 |

## 原因代碼與繁中訊息

| 代碼 | 訊息 | 規則 |
|------|------|------|
| `closed_locked` | 已關閉的漏洞不能再變更狀態 | BR7.1 |
| `status_unchanged`（新增） | 狀態沒有改變 | BR7.1 |
| `must_pass_in_progress_and_fixed` | 需先經過「處理中」「已修復」才能關閉 | BR7.2 |
| `must_be_in_progress_first` | 需先改成「處理中」才能改成「已修復」 | BR7.2 |
| `transition_not_allowed` | 不允許這個狀態變更，請從允許的下一步中選擇 | BR7.2、BR7.3 |
| `retest_method_required` | 請填寫複測方式 | BR6.3 |
| `reason_required` | 請填寫理由 | BR6.4、BR6.5 |
| `p1_cannot_accept_risk` | P1 漏洞不允許接受風險 | BR6.4 |
| `untriaged_cannot_accept_risk` | 待分級的漏洞要先補齊分級欄位，才能接受風險 | BR6.4 |
| `accepted_risk_edit_would_be_p1`、`cannot_revert_to_unknown` | checkEdit（#9）的代碼，U3 不產生；對照表要涵蓋全部代碼，所以先寫上「接受風險的漏洞編輯後會變成 P1」「已判斷的欄位不能改回未判斷」，#9 可調整 | Q7 |
