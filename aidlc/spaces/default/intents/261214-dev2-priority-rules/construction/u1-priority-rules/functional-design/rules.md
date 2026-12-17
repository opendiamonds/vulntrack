# U1 u1-priority-rules 的業務規則（Functional Design）

> 來源：`inception/requirements-analysis/requirements.md`（FR2.1、FR2.2、FR2.4、NFR1、NFR2、NFR7、NFR8、A21～A23）、`inception/user-stories/stories.md`（US2.1、US2.2、US2.5）、`inception/units-generation/unit-of-work.md`（U1）、`inception/domain-design/components.md`（PriorityRules）、`inception/contract-design/contract-summary.md`（C1、C2）、`functional-design-questions.md` Q1～Q8。
> 規則編號 BR1.1～BR1.5 與 `main` 上 `src/triage/triageRules.ts` 註解的編號一致。

```yaml
rules:
  - id: BR1.1
    statement: 三個分級欄位任一缺值時，漏洞為待分級，沒有優先級。
    category: validation
    applies_to: PriorityInput
    trigger: 計算優先級
    logic: IF severity 為 null，或 exposure 為 unknown，或 exploitAvailable 為 unknown THEN 優先級為 null（待分級）
    violation: 不是錯誤；回傳 null
    source: FR2.4

  - id: BR1.2
    statement: Critical 或 High，且對外曝露，且已有公開攻擊程式，為 P1。
    category: calculation
    applies_to: PriorityInput
    trigger: 計算優先級（三欄都有值）
    logic: IF severity 為 critical 或 high AND exposure 為 yes AND exploitAvailable 為 yes THEN P1
    violation: 不適用
    source: FR2.1

  - id: BR1.3
    statement: 其他 Critical；或 High 且（對外曝露或已有公開攻擊程式），為 P2。
    category: calculation
    applies_to: PriorityInput
    trigger: BR1.2 不符合
    logic: IF severity 為 critical，或 severity 為 high AND（exposure 為 yes OR exploitAvailable 為 yes）THEN P2
    violation: 不適用
    source: FR2.1

  - id: BR1.4
    statement: 其他 High；或 Medium 且對外曝露，為 P3。
    category: calculation
    applies_to: PriorityInput
    trigger: BR1.2、BR1.3 都不符合
    logic: IF severity 為 high，或 severity 為 medium AND exposure 為 yes THEN P3
    violation: 不適用
    source: FR2.1

  - id: BR1.5
    statement: 其餘為 P4。
    category: calculation
    applies_to: PriorityInput
    trigger: BR1.2～BR1.4 都不符合
    logic: OTHERWISE P4（含 Medium 未對外曝露、所有 Low）
    violation: 不適用
    source: FR2.1

  - id: BR1.6
    statement: 缺值欄位清單依嚴重度、是否對外曝露、是否已有公開攻擊程式的固定順序，列出 BR1.1 判定為缺值的欄位。
    category: calculation
    applies_to: PriorityInput、TriageField
    trigger: 呼叫端要標出缺值欄位（列表頁、U3 拒絕待分級漏洞接受風險）
    logic: 依序檢查 severity、exposure、exploitAvailable；符合 BR1.1 缺值定義的就加入清單。三欄都有值時回傳空清單
    violation: 不適用
    source: FR2.4

  - id: BR2.1
    statement: 各優先級的修補天數固定為 P1 3 天、P2 14 天、P3 60 天、P4 180 天。
    category: policy
    applies_to: Priority
    trigger: 計算期限
    logic: 依優先級查表取得天數
    violation: 不適用
    source: FR2.2

  - id: BR2.2
    statement: 期限等於發現日期加上該優先級的天數；優先級改變時照新優先級重算，仍從發現日起算。
    category: calculation
    applies_to: DueDateInput
    trigger: 計算期限（優先級不為 null、發現日期合法）
    logic: dueDate = discoveredOn + 天數（BR2.1）
    violation: 不適用
    source: FR2.2

  - id: BR2.3
    statement: 日期只以日曆日加減，跨月、跨年、閏年 2 月 29 日都要正確，不處理時分秒與時區。
    category: constraint
    applies_to: DueDateInput
    trigger: 計算期限
    logic: 以 YYYY-MM-DD 日曆日相加，例如 2028-02-28 + 3 天 = 2028-03-02
    violation: 不適用
    source: FR2.2

  - id: BR2.4
    statement: 發現日期不是合法的 YYYY-MM-DD 日曆日時，不算出期限，回傳錯誤結果，不丟例外。
    category: validation
    applies_to: DueDateInput
    trigger: 計算期限
    logic: IF discoveredOn 格式不是 YYYY-MM-DD，或不是存在的日期（例如 2026-02-30）THEN 回傳 { ok: false, reason: invalid_date, fields: { discoveredOn: invalid_date } }
    violation: 呼叫端以代碼 invalid_date 判斷，顯示「發現日期不是有效的日期」
    source: FR2.2

  - id: BR2.5
    statement: 待分級的漏洞沒有期限。
    category: calculation
    applies_to: DueDateInput
    trigger: 計算期限且優先級為 null
    logic: IF priority 為 null AND discoveredOn 合法 THEN 回傳成功結果，期限為 null
    violation: 不適用
    source: FR2.4

  - id: BR3.1
    statement: 規則的可預期失敗一律帶固定的英文原因代碼；呼叫端依代碼判斷，中文訊息只用來顯示。
    category: policy
    applies_to: TriageReason、DueDateResult
    trigger: 規則回傳失敗
    logic: 失敗結果帶 reason（例如 invalid_date）；中文訊息由代碼對照表產生，不讓呼叫端比對中文字串
    violation: 不適用
    source: NFR8

  - id: BR3.2
    statement: 規則是純函式：不讀系統時鐘、不存取資料庫、不呼叫網路，也不依漏洞來源分支。
    category: constraint
    applies_to: 全部 U1 規則
    trigger: 任何呼叫
    logic: 輸出只由輸入決定；同一組輸入在表單、同步或任何新來源呼叫，結果都相同
    violation: 不適用
    source: NFR7

  - id: BR4.1
    statement: 列表頁在待分級的列，於「待分級」標示旁列出缺值的分級欄位。
    category: policy
    applies_to: 列表頁（彥志的檔案，經他同意後在 U1 的 PR 修改）
    trigger: 顯示待分級漏洞
    logic: IF priority 為 null THEN 顯示「待分級」與「缺：」加上 BR1.6 清單的中文名稱，以「、」分隔
    violation: 不適用
    source: FR2.4
```

## 規則摘要

| ID | 種類 | 規則 | 來源 |
|----|------|------|------|
| BR1.1 | validation | 任一分級欄位缺值 → 待分級（`null`） | FR2.4 |
| BR1.2 | calculation | Critical/High＋曝露＋攻擊程式 → P1 | FR2.1 |
| BR1.3 | calculation | 其他 Critical；High 且（曝露或攻擊程式）→ P2 | FR2.1 |
| BR1.4 | calculation | 其他 High；Medium 且曝露 → P3 | FR2.1 |
| BR1.5 | calculation | 其餘 → P4 | FR2.1 |
| BR1.6 | calculation | 缺值欄位依固定順序列出 | FR2.4 |
| BR2.1 | policy | 天數：P1 3、P2 14、P3 60、P4 180 | FR2.2 |
| BR2.2 | calculation | 期限 = 發現日 + 天數，改優先級仍從發現日起算 | FR2.2 |
| BR2.3 | constraint | 只以日曆日計算，跨月、跨年、閏年正確 | FR2.2 |
| BR2.4 | validation | 非法發現日期 → `invalid_date` 錯誤結果，不丟例外 | FR2.2 |
| BR2.5 | calculation | 待分級沒有期限 | FR2.4 |
| BR3.1 | policy | 失敗帶固定英文代碼，中文只用來顯示 | NFR8 |
| BR3.2 | constraint | 純函式，不依來源分支 | NFR7 |
| BR4.1 | policy | 列表頁待分級列顯示缺哪些欄位 | FR2.4 |

BR1.2～BR1.5 由上往下比對，第一個符合的就是結果；FR2.1 的 16 列對照表是它們的完整展開，每列各有一個表格式測試（AC2.1.8）。
