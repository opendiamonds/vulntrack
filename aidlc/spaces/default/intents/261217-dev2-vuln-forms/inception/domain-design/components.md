# 元件目錄：新增與編輯漏洞表單（Issue #12）

本工作沿用主線的元件切分（`aidlc/spaces/default/intents/261214-vulntrack-build/inception/domain-design/components.md`），不新增元件。下面只列出本工作會用到或修改的元件，並寫明本工作在每個元件裡加的東西。程式位置依 `main` 現況（codekb `component-inventory.md`）。

## Part A：機器可讀目錄

```yaml
components:
  - name: WebUI
    summary: 網頁介面；本工作新增 S3 編輯、S4 新增兩個畫面與其路由，並在導覽列與詳細頁加入口
    behaviour: >
      新增 GET /vulns/new、POST /vulns、GET /vulns/:id/edit、POST /vulns/:id 四條路由（src/web/routes/vulnForm.tsx），
      /vulns/new 註冊在詳細頁之前，編輯路由註冊在 404 路由之前。表單輸入在伺服器端以 zod 驗證（欄位必填、字元上限、
      列舉值、發現日期不晚於今天、來源連結 http(s)），驗證失敗與規則擋下一律 HTTP 400 重新顯示表單、保留輸入、錯誤摘要連到欄位；
      成功 303 導向 /vulns/:id?notice=created|updated。編輯時忽略送來的 source、sourceUrl；編輯時 zod 允許嚴重度空白，
      「原本有值不可清空」由 VulnRegistry.update 依目前資料把關。已關閉的判斷直接比對 vuln.status === "closed"
      （GET 編輯頁與 POST 都先做），訊息取 statusWorkflowMessages.closed_locked，不另設 StatusWorkflow 函式；已關閉時 400、不顯示表單。
      不存在的漏洞回 404。業務規則（優先級、狀態限制）不寫在畫面裡，只把 VulnRegistry 或 StatusWorkflow 回傳的原因代碼轉成繁中訊息。
      導覽列加「新增漏洞」（NavItem 新增 new），詳細頁預留位置加「編輯」／「補齊分級」按鈕與「仍待分級，尚缺：…」提示。
      成功通知：src/contracts/notices.ts 的 noticeCodes 只新增 created、updated 與繁中訊息「已新增漏洞」「已儲存變更」，
      詳細頁在 NoticeArea 預留位置讀 ?notice= 並以 role="status" 顯示，不認得的值忽略。
      畫面把 update 回傳的全部 reasons 與 fields 轉成錯誤摘要並標出欄位。不寫前端 JavaScript。
    responsibilities:
      - 表單路由與 HTTP 回應（200／303／400／404）
      - 表單輸入驗證（zod）與錯誤顯示
      - 新增、編輯畫面與入口（導覽列、詳細頁按鈕）
      - 詳細頁的成功通知（notice created、updated）
    depends_on:
      - component: VulnRegistry
        interaction: 讀取一筆漏洞、新增、編輯存檔
        style: sync
      - component: StatusWorkflow
        interaction: 取得拒絕原因的繁中訊息（已關閉以 status 比對判斷，不呼叫新函式）
        style: sync
      - component: TriageRules
        interaction: 列出還缺的分級欄位（仍待分級提示）
        style: sync
      - component: SourceCatalog
        interaction: 新增時可選的來源與來源名稱
        style: sync
      - component: AppSettings
        interaction: 取得今天（發現日期上限、預設值）
        style: sync
    dependents: []
    external_dependencies:
      - name: Hono 與 Hono JSX
        kind: other
        purpose: 路由與伺服器端渲染
      - name: zod
        kind: other
        purpose: 表單輸入驗證
    entities: []

  - name: VulnRegistry
    summary: 漏洞登錄；本工作新增 update（編輯存檔）
    behaviour: >
      新增 update(id, input, today)：input 為 EditVulnInput（主線契約 C7），欄位只有 title、affectedSystem、severity（可為 null）、
      exposure、exploitAvailable、discoveredOn、assignee；不含 source、sourceUrl、sourceKey、initialStatus。先讀出目前漏洞，找不到回 not_found；
      若目前嚴重度有值而輸入為 null，回 required 並標出 severity 欄位（FR3.3、AC2.3.2、AC6.2.2；原本空白可維持空白）；
      用 TriageRules 依編輯後的欄位重算優先級與期限（期限一律以發現日起算）；呼叫 StatusWorkflow.checkEdit（帶入目前的曝露、攻擊程式作為 previous 值），
      拒絕時不寫入，並把 checkEdit 的 failAll 結果（reasons 全部原因與 fields 欄位）原樣回傳；
      允許時一次更新所有可編輯欄位與 priority、dueDate，不改 status、source、sourceUrl、Issue 欄位，也不寫狀態變更紀錄。
      只透過 Drizzle 參數化查詢。既有 create、list、getById 等方法不變。
    responsibilities:
      - 漏洞的唯一寫入者（新增、編輯）
      - 寫入時重算優先級與期限
      - 依目前資料的輸入規則（嚴重度原本有值不可清空）
    depends_on:
      - component: TriageRules
        interaction: 寫入時重算優先級與期限
        style: sync
      - component: StatusWorkflow
        interaction: 編輯存檔前檢查是否允許
        style: sync
      - component: SourceCatalog
        interaction: 驗證來源代碼（新增）
        style: sync
    dependents:
      - component: WebUI
        interaction: 讀取、新增、編輯存檔
    external_dependencies:
      - name: SQLite（better-sqlite3）與 Drizzle ORM
        kind: database
        purpose: 保存漏洞；測試用記憶體資料庫
    entities:
      - name: Vulnerability
        identifier: id
        attributes: [title, affectedSystem, severity, exposure, exploitAvailable, discoveredOn, assignee, source, sourceUrl, sourceKey, status, priority, dueDate, issueNumber, issueUrl, createdAt]

  - name: StatusWorkflow
    summary: 狀態規則；本工作新增 checkEdit（編輯是否允許）
    behaviour: >
      新增 checkEdit({ current, priorityAfterEdit, exposure, exploitAvailable, previousExposure, previousExploitAvailable })（主線契約 C6），
      依序檢查並收集原因：已關閉 → closed_locked；已修復或接受風險且把曝露或攻擊程式從已判斷改回「未判斷」→ cannot_revert_to_unknown
      （標出欄位）；接受風險且編輯後為 P1 → accepted_risk_edit_would_be_p1。已關閉時只回 closed_locked。純函式，不碰資料庫、不寫 log。
      accepted_risk_edit_would_be_p1 的繁中訊息改為「P1 漏洞不允許接受風險，請先重新開啟」。既有 checkTransition、listAllowedTargets 不變。
    responsibilities:
      - 編輯與狀態的一致性規則
      - 拒絕原因代碼與繁中訊息
    depends_on: []
    dependents:
      - component: VulnRegistry
        interaction: 編輯存檔前檢查
      - component: WebUI
        interaction: 判斷已關閉、取得訊息
    external_dependencies: []
    entities: []

  - name: TriageRules
    summary: 分級規則（既有，不改行為）；提供優先級、期限與缺少的分級欄位
    behaviour: >
      依嚴重度、曝露、攻擊程式算出優先級與期限（期限以發現日起算）；任一欄為「未判斷」或嚴重度空白時為待分級，沒有優先級與期限。
      missingTriageFields 列出還缺的欄位。本工作只呼叫，不修改。
    responsibilities:
      - 優先級與期限計算
      - 判斷待分級與缺少的欄位
    depends_on: []
    dependents:
      - component: VulnRegistry
        interaction: 寫入時重算
      - component: WebUI
        interaction: 仍待分級提示列出缺少的欄位
    external_dependencies: []
    entities: []

  - name: SourceCatalog
    summary: 來源目錄（既有，不改）；來源代碼與顯示名稱
    behaviour: >
      提供 manual、dependabot、aws_security_agent 的顯示名稱；手動新增只允許 manual 與 aws_security_agent。本工作只呼叫。
    responsibilities:
      - 來源代碼與名稱
    depends_on: []
    dependents:
      - component: WebUI
        interaction: 新增表單的來源選項
      - component: VulnRegistry
        interaction: 驗證來源代碼
    external_dependencies: []
    entities: []

  - name: AppSettings
    summary: 設定與時鐘（既有，不改）；提供可注入的「今天」
    behaviour: >
      提供今天的日期，測試可注入固定日期。本工作只呼叫。
    responsibilities:
      - 今天的日期
    depends_on: []
    dependents:
      - component: WebUI
        interaction: 發現日期上限與預設值
    external_dependencies: []
    entities: []
```

## Part B：給人看的說明

### 元件圖

```mermaid
graph LR
  WebUI -->|讀取、新增、編輯存檔| VulnRegistry
  WebUI -->|已關閉判斷、訊息| StatusWorkflow
  WebUI -->|缺少的分級欄位| TriageRules
  WebUI -->|來源選項| SourceCatalog
  WebUI -->|今天| AppSettings
  VulnRegistry -->|重算優先級與期限| TriageRules
  VulnRegistry -->|編輯前檢查| StatusWorkflow
  VulnRegistry -->|驗證來源| SourceCatalog
```

文字版：畫面（WebUI）呼叫漏洞登錄（VulnRegistry）讀寫資料，登錄在寫入前用分級規則重算、用狀態規則檢查；畫面另外直接用狀態規則、分級規則、來源目錄與時鐘來決定顯示內容。沒有循環相依。

### 元件摘要

| 元件 | 用途 | 依賴 | 被誰依賴 | 擁有的實體 |
|---|---|---|---|---|
| WebUI | 新增與編輯畫面、路由、表單驗證、入口、成功通知 | VulnRegistry、StatusWorkflow、TriageRules、SourceCatalog、AppSettings | — | — |
| VulnRegistry | 漏洞唯一寫入者；新增 update（含嚴重度不可清空） | TriageRules、StatusWorkflow、SourceCatalog | WebUI | Vulnerability |
| StatusWorkflow | 編輯一致性規則；新增 checkEdit | — | VulnRegistry、WebUI | — |
| TriageRules | 優先級、期限、缺少欄位（不改） | — | VulnRegistry、WebUI | — |
| SourceCatalog | 來源代碼與名稱（不改） | — | WebUI、VulnRegistry | — |
| AppSettings | 今天（不改） | — | WebUI | — |

### 實體擁有權

| 實體 | 擁有元件 | 識別 | 屬性 | 參照 |
|---|---|---|---|---|
| Vulnerability | VulnRegistry | id | title、affectedSystem、severity、exposure、exploitAvailable、discoveredOn、assignee、source、sourceUrl、sourceKey、status、priority、dueDate、issueNumber、issueUrl、createdAt | — |

本工作不新增實體或欄位；`StatusChange` 不受影響（編輯不寫紀錄）。

### 本工作改動的共用檔（只新增，開 PR 前告知彥志）

| 檔案 | 改動 |
|---|---|
| `src/contracts/registry.ts` | 新增 `EditVulnInput` 與 `VulnRegistry.update` |
| `src/contracts/statusWorkflow.ts` | 新增 `checkEdit` 與其輸入型別（含 `previousExposure`、`previousExploitAvailable`） |
| `src/contracts/notices.ts` | `noticeCodes` 新增 `created`、`updated` 與訊息 |
| `src/registry/` | 實作 `update` |
| `src/web/layout.tsx` | `NavItem` 新增 `new` 與導覽連結 |
| `src/web/routes/detail.tsx` | 編輯／補齊分級按鈕、NoticeArea |
| `public/style.css` | 新增 `form-` 類別 |

### 外部依賴

| 元件 | 依賴 | 種類 | 用途 |
|---|---|---|---|
| WebUI | Hono、Hono JSX | other | 路由與渲染 |
| WebUI | zod | other | 表單驗證 |
| VulnRegistry | SQLite + Drizzle | database | 保存漏洞 |

### 理由

| 元件 | 為什麼是獨立的區塊 |
|---|---|
| WebUI | HTTP 與畫面的關注點，改動頻率最高；表單驗證屬於「輸入是否合格」，與業務規則分開 |
| VulnRegistry | 資料擁有權：所有寫入集中一處，保證每次寫入都重算與檢查（主線 ADR-002、ADR-008） |
| StatusWorkflow | 純規則，與資料庫無關，可用表格式測試；編輯與改狀態共用同一套一致性規則 |
| TriageRules、SourceCatalog、AppSettings | 既有元件，本工作只使用 |

只有一種可行切分：主線已定案上述元件與擁有權，本工作是在既有元件裡加功能。**Alternatives Rejected** 見 `decisions.md`。

## 來源

- 主線 `domain-design/components.md`（WebUI、VulnRegistry、StatusWorkflow、TriageRules）、`contract-design/contract-summary.md`（C6、C7）。
- codekb `architecture.md`、`component-inventory.md`（現有檔案位置、路由註冊順序）。
- 本工作 `requirements.md`（FR1～FR6、NFR1～NFR7）、`user-stories/stories.md`（US6.1、US6.2、US2.3）、`practices-discovery/team-practices.md`。
