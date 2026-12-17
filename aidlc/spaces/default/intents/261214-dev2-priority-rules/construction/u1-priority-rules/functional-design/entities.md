# U1 u1-priority-rules 的資料形狀（Functional Design）

> 來源：
> - `inception/units-generation/unit-of-work.md`（U1）、`unit-of-work-story-map.md`（US2.1、US2.2、US2.5、US2.3 的規則部分）。
> - `inception/user-stories/stories.md`：AC2.1.1～AC2.1.9、AC2.2.1～AC2.2.5、AC2.5.1～AC2.5.5。
> - `inception/requirements-analysis/requirements.md`：FR2.1、FR2.2、FR2.4、NFR1、NFR2、NFR7、NFR8、A21～A23。
> - `inception/domain-design/components.md`：PriorityRules。
> - `inception/contract-design/contract-summary.md`：C1、C2、C5。
> - `functional-design-questions.md`：Q1～Q8。
>
> U1 是規則模組（library），不擁有任何會存進資料庫的實體。下面列的是規則的輸入、輸出與錯誤形狀（值物件），以及規則會讀取、但由彥志擁有的 `Vulnerability`。
> 依 Q4，名稱以 `main` 上已合併的程式為準（`src/contracts/domain.ts`、`src/contracts/triage.ts`、`src/contracts/result.ts`），不另用契約 C1、C2 原本的 `classify`、`RuleResult`。兩者的對照見 `functional-spec.md` §5。

```yaml
entities:
  - name: Vulnerability
    kind: entity
    owner: VulnRegistry（彥志，骨架 U1 已合併）
    description: 一筆要追蹤修補的漏洞。U1 只讀取下列分級相關欄位，不寫入。
    attributes:
      - name: severity
        type: enum
        required: false
        allowed_values: [critical, high, medium, low]
        default: null
        constraints: null 表示缺值（待分級）；沒有「未判斷」這個值（Q2、Q7）
      - name: exposure
        type: enum
        required: true
        allowed_values: [unknown, yes, no]
        default: unknown
        constraints: unknown 表示缺值（Q2）
      - name: exploitAvailable
        type: enum
        required: true
        allowed_values: [unknown, yes, no]
        default: unknown
        constraints: unknown 表示缺值（Q2）
      - name: discoveredOn
        type: date
        required: true
        constraints: YYYY-MM-DD 日曆日（A21）
      - name: priority
        type: enum
        required: false
        allowed_values: [P1, P2, P3, P4]
        constraints: null 表示待分級；寫入時由 U1 的優先級規則算出
      - name: dueDate
        type: date
        required: false
        constraints: null 表示沒有期限；寫入時由 U1 的期限規則算出
    relationships: []

  - name: PriorityInput
    kind: value-object
    owner: U1
    description: 優先級規則與缺值欄位清單的輸入，只含三個分級欄位。
    attributes:
      - name: severity
        type: enum
        required: false
        allowed_values: [critical, high, medium, low]
        default: null
      - name: exposure
        type: enum
        required: true
        allowed_values: [unknown, yes, no]
      - name: exploitAvailable
        type: enum
        required: true
        allowed_values: [unknown, yes, no]
    constraints:
      - 空字串不是合法值；呼叫端（表單的 zod 驗證）在進入規則前轉成 null（Q7）
    relationships:
      - target: Vulnerability
        cardinality: many-to-one
        direction: PriorityInput 取自 Vulnerability 的三個欄位

  - name: DueDateInput
    kind: value-object
    owner: U1
    description: 期限規則的輸入。
    attributes:
      - name: discoveredOn
        type: string
        required: true
        constraints: 預期為 YYYY-MM-DD 日曆日；不合法時回傳錯誤結果（BR2.4）
      - name: priority
        type: enum
        required: false
        allowed_values: [P1, P2, P3, P4]
        constraints: null 表示待分級
    relationships:
      - target: Vulnerability
        cardinality: many-to-one
        direction: DueDateInput 取自 Vulnerability 的發現日期與算出的優先級

  - name: TriageField
    kind: value-object
    owner: U1
    description: 分級欄位的識別字，用於缺值欄位清單與畫面標示。
    attributes:
      - name: value
        type: enum
        required: true
        allowed_values: [severity, exposure, exploitAvailable]
    constraints:
      - 清單一律依 severity、exposure、exploitAvailable 的固定順序（BR1.6）
    display_labels:
      severity: 嚴重度
      exposure: 是否對外曝露
      exploitAvailable: 是否已有公開攻擊程式

  - name: TriageReason
    kind: value-object
    owner: U1
    description: U1 的固定英文原因代碼（Q1）。呼叫端依代碼判斷，中文訊息只用來顯示。
    attributes:
      - name: value
        type: enum
        required: true
        allowed_values: [invalid_date]
    display_messages:
      invalid_date: 發現日期不是有效的日期
    constraints:
      - 只能新增代碼，不改既有代碼的意義（contract-summary.md 契約擁有權規則）

  - name: DueDateResult
    kind: value-object
    owner: U1
    description: 期限規則的輸出，沿用 main 的結果物件形狀（src/contracts/result.ts 的 Result）。
    attributes:
      - name: ok
        type: boolean
        required: true
      - name: value
        type: date
        required: false
        constraints: ok 為 true 時存在；待分級時為 null
      - name: reason
        type: enum
        required: false
        allowed_values: [invalid_date]
        constraints: ok 為 false 時存在
      - name: fields
        type: map
        required: false
        constraints: ok 為 false 時為 { discoveredOn: invalid_date }
    relationships: []
```

## 摘要

| 名稱 | 種類 | 擁有者 | 用途 |
|------|------|--------|------|
| Vulnerability | 實體 | VulnRegistry（彥志） | U1 只讀分級欄位與發現日期；`priority`、`dueDate` 由 U1 算出後由 VulnRegistry 存下 |
| PriorityInput | 值物件 | U1 | 優先級與缺值欄位清單的輸入 |
| DueDateInput | 值物件 | U1 | 期限的輸入 |
| TriageField | 值物件 | U1 | 分級欄位識別字，依固定順序列出 |
| TriageReason | 值物件 | U1 | 固定英文原因代碼，目前只有 `invalid_date` |
| DueDateResult | 值物件 | U1 | 期限結果：成功時是日期或 `null`，失敗時是 `invalid_date` |

- 缺值的定義照 `main` 的型別：`severity` 為 `null`，或 `exposure`、`exploitAvailable` 為 `unknown`（Q2、Q7）。
- U1 不新增資料表，也不改 `Vulnerability` 的欄位。
