# U1 骨架：資料模型（entities）

> Unit：`u1-walking-skeleton`（#1、#2、#6），kind `service`。
> 依據：`unit-of-work.md`（U1 負責範圍）、`components.md`（資料擁有者、共同約定）、`contract-summary.md`（C1 共用型別、C3 資料表、C4 `GitHubClient`、C8 `SourceCatalog`、C14 `AppSettings`）、`requirements.md`（FR1.4、FR2.1、FR2.2、FR2.4、FR4.2、FR7.1）、`functional-design-questions.md` Q1～Q4。
> 下面的 yaml 是本 Unit 資料模型的正式內容；與 `contract-summary.md` C1、C3 一致，只補上允許值、預設值與限制（約定只能「新增」）。型別與欄位名稱用英文，說明用中文。

```yaml
enums:
  Severity:
    values: [critical, high, medium, low]
    labels: { critical: Critical, high: High, medium: Medium, low: Low }
    owner: TriageRules（Dev 2）
  TriState:
    values: [unknown, yes, no]
    labels: { unknown: 未判斷, yes: 是, no: 否 }
    owner: TriageRules（Dev 2）
  Priority:
    values: [P1, P2, P3, P4]
    note: 待分級以 priority = null 表示，不另設列舉值
    owner: TriageRules（Dev 2）
  VulnStatus:
    values: [new, in_progress, fixed, closed, risk_accepted]
    labels: { new: 新發現, in_progress: 處理中, fixed: 已修復, closed: 已關閉, risk_accepted: 接受風險 }
    note: U1 只定義列舉；哪些狀態之間能轉換由 U6 StatusWorkflow 決定。U1 只會產生 new（新增、同步）與 in_progress（種子資料）
    owner: StatusWorkflow（Dev 2）
  SourceCode:
    values: [manual, dependabot, aws_security_agent]
    note: 新增來源只加值，不改既有值（NFR7）
    owner: SourceCatalog（Dev 3）
  ChangedBy:
    values: [person, sync]
    note: U1 只宣告型別，StatusChange 資料表由 U6 建立

entities:
  Vulnerability:
    description: 一筆要追蹤修補的漏洞。資料只由 VulnRegistry 讀寫（ADR-002）。
    owner: VulnRegistry（Dev 1）
    persisted: true            # 資料表 vulnerabilities，U1 建立
    attributes:
      - { name: id, type: integer, required: true, unique: true, constraints: 由資料庫自動遞增，同時代表建立順序 }
      - { name: title, type: string, required: true, constraints: "去掉前後空白後不可為空；匯入時超過 200 字截斷（stories.md S3）" }
      - { name: affectedSystem, type: string, required: true, constraints: 去掉前後空白後不可為空 }
      - { name: severity, type: Severity, required: false, default: null, constraints: 可為空（待分級的匯入漏洞） }
      - { name: exposure, type: TriState, required: true, default: unknown }
      - { name: exploitAvailable, type: TriState, required: true, default: unknown }
      - { name: discoveredOn, type: date, required: true, constraints: "YYYY-MM-DD 本機日曆日（A4）；不可晚於今天（A3）" }
      - { name: assignee, type: string, required: false, default: null }
      - { name: source, type: SourceCode, required: true, constraints: 必須是 SourceCatalog 中的代碼 }
      - { name: sourceUrl, type: string, required: false, default: null, constraints: "http:// 或 https:// 開頭" }
      - { name: sourceKey, type: string, required: false, default: null, constraints: "去重用；手動新增為 null；Dependabot 匯入為警示網址（FR4.4 以來源連結去重）" }
      - { name: status, type: VulnStatus, required: true, default: new }
      - { name: priority, type: Priority, required: false, default: null, constraints: 每次寫入由 TriageRules 算好存下，不接受外部直接指定（ADR-008） }
      - { name: dueDate, type: date, required: false, default: null, constraints: 同上；priority 為 null 時一定是 null }
      - { name: issueNumber, type: integer, required: false, default: null, constraints: U1 不寫入（U13 使用） }
      - { name: issueUrl, type: string, required: false, default: null, constraints: U1 不寫入（U13 使用） }
      - { name: createdAt, type: datetime, required: true, constraints: 寫入當下的時間，只用於顯示與排序的備援 }
    entity_constraints:
      - "(source, sourceKey) 唯一；sourceKey 為 null 的列不受此限制"
      - priority 為 null 時 dueDate 必為 null；priority 有值時 dueDate = discoveredOn + 該優先級天數
      - 「是否逾期」不存，每次讀取時由 U5 依今天計算（ADR-008）
    indexes: [priority, dueDate, status, source]

  StatusChange:
    description: 狀態變更紀錄。U1 只宣告型別（給共用約定用），不建資料表、不寫入。
    owner: VulnRegistry（Dev 1；資料表由 U6 的 Dev 2 建立）
    persisted: false           # U1 階段
    attributes:
      - { name: id, type: integer, required: true, unique: true }
      - { name: vulnerabilityId, type: integer, required: true, references: Vulnerability.id }
      - { name: fromStatus, type: VulnStatus, required: true }
      - { name: toStatus, type: VulnStatus, required: true }
      - { name: changedOn, type: date, required: true }
      - { name: reason, type: string, required: false, default: null }
      - { name: retestMethod, type: string, required: false, default: null }
      - { name: changedBy, type: ChangedBy, required: true }

value_objects:
  SourceDefinition:
    description: SourceCatalog 的一筆來源定義；畫面上的來源名稱只從這裡取（FR1.4）。
    attributes:
      - { name: code, type: SourceCode, required: true, unique: true }
      - { name: label, type: string, required: true }
      - { name: manualEntryAllowed, type: boolean, required: true }
      - { name: missingTriageFields, type: "list of (severity | exposure | exploitAvailable)", required: true }
    instances:
      - { code: manual, label: 手動, manualEntryAllowed: true, missingTriageFields: [] }
      - { code: dependabot, label: Dependabot, manualEntryAllowed: false, missingTriageFields: [exposure, exploitAvailable] }
      - { code: aws_security_agent, label: AWS Security Agent, manualEntryAllowed: true, missingTriageFields: [severity, exposure, exploitAvailable] }

  DependabotAlert:
    description: GitHubClient 回傳的一則開啟中的 Dependabot 警示（外部資料，內容不受信任，ADR-003）。
    attributes:
      - { name: number, type: integer, required: true }
      - { name: url, type: string, required: true }
      - { name: summary, type: string, required: true }
      - { name: severity, type: string, required: true, constraints: "GitHub 給的字串；critical/high/medium/low 以外的值視為未知" }
      - { name: packageName, type: string, required: true }
      - { name: manifestPath, type: string, required: true }
      - { name: createdAt, type: datetime, required: true }

  GitHubSettings:
    description: AppSettings.github() 成功時回傳的內容；只含 repo 名稱，token 不外露（NFR3）。
    attributes:
      - { name: repo, type: string, required: true, constraints: "owner/name 格式" }

  SecurityAgentAccount:
    description: AppSettings.securityAgentAccount() 的回傳；正式值由 Issue #23 填入。
    attributes:
      - { name: name, type: string, required: true }
      - { name: isPlaceholder, type: boolean, required: true }

  SyncOutcome:
    description: GitHubSync.run 成功時的結果（C10）。
    attributes:
      - { name: added, type: integer, required: true, min: 0 }
      - { name: fixed, type: integer, required: true, min: 0, constraints: U1 固定為 0（U12 起才有意義） }
      - { name: securityAgentAccountUnset, type: boolean, required: true }

  ListQuery:
    description: U1 的列表查詢條件（C7 ListFilters 的 U1 版本）。U1 只提供「全部」，篩選欄位由 U4 填入。
    attributes:
      - { name: priority, type: "Priority | untriaged", required: false }
      - { name: status, type: VulnStatus, required: false }
      - { name: source, type: SourceCode, required: false }
      - { name: untriaged, type: boolean, required: true, default: false }

  NoticeCode:
    description: 重導網址上的結果訊息代碼；畫面只依代碼查預先寫好的中文訊息，未知代碼不顯示（interaction-spec 代碼表、C15）。
    allowed_values_in_u1: [sync, no_token, sync_error]
    extra_params_in_u1:
      - { name: added, type: integer, min: 0 }
      - { name: fixed, type: integer, min: 0 }
      - { name: reason, type: "401 | 403 | 404 | timeout | other" }
      - { name: sa_unset, type: "\"1\"" }

relationships:
  - { from: StatusChange, to: Vulnerability, cardinality: "many-to-one", direction: StatusChange → Vulnerability, note: U6 才實際存在 }
  - { from: Vulnerability, to: SourceDefinition, cardinality: "many-to-one", direction: Vulnerability.source → SourceDefinition.code }
  - { from: DependabotAlert, to: Vulnerability, cardinality: "one-to-zero-or-one", direction: 匯入時依 sourceKey（警示網址）對應 }
```

## 摘要

- **唯一會存進資料庫的實體是 `Vulnerability`**（資料表 `vulnerabilities`）。`priority` 與 `dueDate` 是寫入時算好存下的結果，「是否逾期」不存。
- **`StatusChange` 在 U1 只宣告型別**，資料表由 U6 建立；所以 U1 的種子資料只用「新發現」與「處理中」（Q3）。
- **列舉的值是程式識別字，中文名稱另外對照**。待分級不是一個列舉值，而是 `priority = null`。
- **`SourceDefinition` 是來源清單的三筆固定資料**，同時記下每種來源匯入時缺哪些分級欄位（FR2.4）。之後加來源只在這裡加一筆（NFR7）。
- **外部資料（`DependabotAlert`）只當成資料**：欄位對應後才寫入，不寫進 log。
- **`NoticeCode` 決定畫面顯示的結果訊息**：U1 只用 `sync`、`no_token`、`sync_error` 三個代碼，其他 Unit 各自新增。
