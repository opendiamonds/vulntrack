# VulnTrack 介面約定（Contract Design）

> 依據：`unit-of-work.md`、`unit-of-work-dependency.md`（16 個 Unit 與依賴圖）、`components.md`「共同約定」、`decisions.md`（ADR-002、ADR-004、ADR-005、ADR-006、ADR-008）、`requirements.md`（NFR1、NFR3～NFR5、NFR7）、`mockups.md` 路徑表、`interaction-spec.md` 結果訊息代碼表，以及 `contract-design-questions.md` Q1～Q9 的回答。
> 整個 VulnTrack 是同一個程式、同一個 Hono app（ADR-007），Unit 之間沒有網路呼叫或訊息佇列。所以這裡的約定分三種：程式內的 TypeScript 介面（Q1）、共用的 SQLite 資料表（Q7～Q9）、瀏覽器看到的網頁路由（Q2）。另外記錄程式對外呼叫 GitHub 的方式。
> 下面的 yaml 區塊是給人看的約定；正式的約定是骨架 U1 的 PR 在 `src/contracts/` 寫出的 TypeScript 型別（Q1），兩者要一致。欄位的詳細允許值由各 Unit 的 Functional Design 補齊，只能「新增」，不能改掉這裡定的東西（Q4）。

## 約定總表

| # | Provider Unit | Consumer | Mechanism | Owner |
|---|---------------|----------|-----------|-------|
| C1 | U1 | 全部 Unit | shared schema：共用型別與列舉（`src/contracts/domain.ts`） | 檔案 U1（Dev 1）；分級與狀態列舉 Dev 2；來源代碼 Dev 3（Q3） |
| C2 | U1 | 全部 Unit | shared schema：結果物件與原因代碼（`src/contracts/result.ts`） | U1（Dev 1）；各元件的原因代碼歸該元件的負責人 |
| C3 | U1（漏洞表）、U6（`status_changes` 表） | 全部 Unit（只經 `VulnRegistry`） | shared database：SQLite 資料表與自動補欄位 | 漏洞表 U1（Dev 1）；`status_changes` U6（Dev 2） |
| C4 | U1（介面、假 client）、U9（Octokit 實作） | U10、U11、U12、U13、U14、QA #19 | in-process interface：`GitHubClient` | Dev 3 |
| C5 | U1（`computePriority`、`computeDueDate`）；U5（`isOverdue`） | 優先級與期限：U1、U3、U7、U10、U15 等任何 Unit；逾期：只有 U4、U8，以及 U5 自己的 `OverdueTag` | in-process function：`TriageRules` | Dev 2 |
| C6 | U6 | U7、U12、U13、WebUI | in-process function：`StatusWorkflow` | Dev 2 |
| C7 | U1、U3、U4、U6、U7、U8、U10、U12、U13 | 全部 Unit | in-process interface：`VulnRegistry`（唯一寫入口，ADR-002） | Dev 1；各操作由加入它的 Unit 負責人維護 |
| C8 | U1（最小清單）、U15（擴充方式） | U7、U10、U11、U16、WebUI | in-process function：`SourceCatalog` | Dev 3 |
| C9 | U10（已修復回寫欄位由 U12 加入） | U11、U12、U15、U16 | in-process interface：`ImportCandidate` 與 `VulnImport` | Dev 3 |
| C10 | U1（介面與最小實作）；U10（正式實作，U11、U12、U14 擴充） | WebUI（`POST /sync`） | in-process interface：`GitHubSync` | Dev 3（U1 的最小實作由 Dev 1 寫） |
| C11 | U13 | WebUI（`POST /vulns/:id/issue`） | in-process interface：`IssueLauncher` | Dev 3 |
| C12 | U16 | WebUI（`POST /security-agent/run`、列表） | in-process interface：`SecurityAgentReview` 與 `ReviewRunner` | Dev 3 |
| C13 | U8 | WebUI（`GET /overview`） | in-process function：`OverviewStats` | Dev 2 |
| C14 | U1（`AppSettings` 含 token 與 repo 是否已設定、`Clock`、組裝處） | 全部 Unit | in-process interface：設定、可注入的今天、依賴組裝 | Dev 1 |
| C15 | U1、U2～U8、U13、U14、U16 | External: 本機瀏覽器（使用者） | HTTP（HTML 頁面與表單，OpenAPI） | 路由註冊處 U1（Dev 1）；各路由歸建立它的 Unit |
| C16 | External: GitHub REST API | U9 | HTTPS（`@octokit/rest`，外部提供，我們只呼叫） | Dev 3（呼叫端） |

## 共通規則（所有程式內介面都適用）

- **預期中的失敗回傳結果物件**（Q5）：成功 `{ ok: true, ... }`，失敗 `{ ok: false, reason: <原因代碼> }`。被規則拒絕、找不到、GitHub 錯誤都屬於預期中的失敗。`throw` 只用在程式錯誤（bug、資料庫壞掉），由 Hono 的錯誤處理回 500，log 不寫個資、token、匯入的文字（NFR9）。
- **不自動重試**（Q6）：GitHub 呼叫失敗就結束這次同步或開 Issue，回傳原因，由人再按一次。
- **逾時**：每次 GitHub 呼叫 10 秒（NFR5），逾時回 `GitHubErrorKind = timeout`。
- **「今天」一律由呼叫端傳入或從 `Clock` 取得**，規則函式自己不讀系統時間（NFR1）。
- **畫面只依代碼查訊息**：WebUI 不自己判斷規則，只把原因代碼對應到預先寫好的繁體中文訊息（`components.md` 共同約定）。

## C1 共用型別與列舉

```yaml
# shared-schema: src/contracts/domain.ts（U1 建立，Q3 的權責）
Severity: [critical, high, medium, low]            # 顯示 Critical／High／Medium／Low
TriState: [unknown, yes, no]                        # 未判斷／是／否
Priority: [P1, P2, P3, P4]                          # 待分級以 priority = null 表示
VulnStatus: [new, in_progress, fixed, closed, risk_accepted]   # 新發現／處理中／已修復／已關閉／接受風險（FR3.1）
SourceCode: [manual, dependabot, aws_security_agent]          # 手動／Dependabot／AWS Security Agent（FR1.4）；新增來源只加值，不改既有值（NFR7）
ChangedBy: [person, sync]                           # 狀態變更來源：人／同步
Vulnerability:
  id: integer
  title: string
  affectedSystem: string
  severity: Severity | null                         # AWS Security Agent 匯入時可為空（待分級）
  exposure: TriState
  exploitAvailable: TriState
  discoveredOn: date (YYYY-MM-DD)
  assignee: string | null
  source: SourceCode
  sourceUrl: string | null                          # http:// 或 https://
  sourceKey: string | null                          # 去重用；手動新增為 null（Domain Design R-03）
  status: VulnStatus
  priority: Priority | null                         # 寫入時由 TriageRules 算好存下（ADR-008）
  dueDate: date | null                              # 同上；待分級為 null
  issueNumber: integer | null                       # ADR-005
  issueUrl: string | null
  createdAt: datetime
StatusChange:                                       # 型別在 U1 先宣告，資料表由 U6 建立（Q7）
  id: integer
  vulnerabilityId: integer
  fromStatus: VulnStatus
  toStatus: VulnStatus
  changedOn: date
  reason: string | null                             # 接受風險、重新開啟時必填
  retestMethod: string | null                       # 改成已關閉時必填
  changedBy: ChangedBy
```

## C2 結果物件與原因代碼

```yaml
# shared-schema: src/contracts/result.ts（U1 建立）
Result<T, R>:
  oneOf:
    - { ok: true, value: T }
    - { ok: false, reason: R, fields?: "Record<string, R>" }   # fields 用在表單欄位錯誤
ReasonCodes:                                        # 名稱在骨架 PR 定案；各元件只能新增自己的代碼
  GitHubSync: [sync_busy]                                                       # 同步進行中（C10）
  StatusWorkflow: [transition_not_allowed, must_pass_in_progress_and_fixed, must_be_in_progress_first,
                   retest_method_required, reason_required, p1_cannot_accept_risk, untriaged_cannot_accept_risk,
                   accepted_risk_edit_would_be_p1, closed_locked, cannot_revert_to_unknown]
  VulnRegistry: [not_found, discovered_after_today, invalid_source, source_not_editable]
  IssueLauncher: [untriaged, status_not_allowed, issue_exists, issue_busy, issue_unsaved]
  AppSettings: [github_not_configured, security_agent_review_disabled]
  GitHubErrorKind: [unauthorized, forbidden, repo_not_found, timeout, other]
  SecurityAgentReview: [review_running, review_failed, review_timeout, review_output_invalid]
  Validation: [required, invalid_format, out_of_range]                         # zod 驗證的欄位錯誤（U7）
GitHubErrorKindInUrl:              # 網址的 reason 值沿用 interaction-spec.md 的寫法，程式內用 GitHubErrorKind；對照只在 src/contracts/notices.ts 一處
  unauthorized: "401"
  forbidden: "403"
  repo_not_found: "404"
  timeout: timeout
  other: other
```

## C3 SQLite 資料表與自動補欄位

```yaml
# shared-schema: Drizzle schema（src/db/schema/），better-sqlite3，data/app.db
tables:
  vulnerabilities:                 # U1 建立；欄位對應 C1 Vulnerability，含 issue_number、issue_url（Q8）
    owner: U1
    unique: [source, source_key]   # source_key 為 null 時不受限制（手動新增）
    indexes: [priority, due_date, status, source]   # 列表排序與篩選（NFR10）
  status_changes:                  # U6 建立（Q7）；對應 C1 StatusChange
    owner: U6
    foreign_key: vulnerability_id -> vulnerabilities.id
rules:
  - 只有 VulnRegistry 讀寫這些表；其他元件經 C7 的操作存取（ADR-002）
  - SQL 一律經 Drizzle 或參數化查詢，不用字串拼接（NFR4）
  - 只有單一 Unit 用到的表或欄位，由那個 Unit 自己加（Q7）；兩個以上 Unit 用到的放在 U1（Q8）
  - 每個 Unit 的表放在自己的 schema 檔（例如 src/db/schema/statusChanges.ts），在 src/db/schema/index.ts 註冊，減少合併衝突
schema_upgrade:                    # Q9，由 U1 提供
  on_startup:
    - 表不存在就建立
    - 表存在但缺欄位，就以 ALTER TABLE ADD COLUMN 補上
    - 不刪除、不改名、不改型別任何既有的表或欄位
  constraints:
    - 後來新增的欄位必須可為空值或有預設值（SQLite ADD COLUMN 的限制）
    - 需要刪除、改名或改型別時，屬於破壞性變更（Q4）：PR 說明寫明「合併後請刪除 data/app.db」，程式重建表格與種子資料
  tests: 每個測試使用獨立的記憶體 SQLite，經同一個建表與補欄位流程（NFR1）
```

## C4 `GitHubClient`

```yaml
# shared-schema: src/contracts/github.ts（U1 定義介面與假 client；U9 實作）
GitHubClient:
  listOpenDependabotAlerts():                      # 取回所有分頁，只回開啟中的
    returns: Result<DependabotAlert[], GitHubErrorKind>
  listPullRequestReviewComments():                 # 取回所有分頁（U11 依帳號名稱篩選）
    returns: Result<ReviewComment[], GitHubErrorKind>
  getIssueClosure(issueNumber: integer):           # U12：Issue 是否被已合併的 PR 關閉
    returns: Result<{ state: open | closed, closedByMergedPr: boolean }, GitHubErrorKind>
  createIssue(input: { title: string, body: string, labels: string[] }):   # U13
    returns: Result<{ number: integer, url: string }, GitHubErrorKind>
    note: label 隨建立 Issue 一起送出；repo 中還沒有的 P1～P4 label 由 GitHub 在建立 Issue 時自動建立，不另設「建立 label」操作（U9 實作時驗證，見 Open questions）
DependabotAlert: { number: integer, url: string, summary: string, severity: string, packageName: string, manifestPath: string, createdAt: datetime }
ReviewComment: { id: integer, url: string, author: string, body: string, pullRequestNumber: integer, createdAt: datetime }
rules:
  - 每次呼叫逾時 10 秒（NFR5）；HTTP 401／403／404 對應 unauthorized／forbidden／repo_not_found，其他對應 other
  - token 與 repo 由建構時注入（C14），不出現在回傳值、錯誤或 log（NFR3）
  - 假 client（test/fakes/fakeGitHubClient.ts）實作同一個介面，可設定每個操作的回傳資料或錯誤；QA #19 在這裡補資料
  - 測試一律用假 client，不呼叫真正的 GitHub（NFR1）
```

## C5 `TriageRules`

```yaml
# shared-schema: src/contracts/triage.ts（純函式，不碰資料庫）
TriageRules:
  computePriority(input: { severity: Severity | null, exposure: TriState, exploitAvailable: TriState }):
    returns: Priority | null                       # 任一項未判斷或 severity 為空 → null（待分級）（FR2.1）
  computeDueDate(input: { discoveredOn: date, priority: Priority | null }):
    returns: date | null                           # FR2.2
  isOverdue(input: { dueDate: date | null, status: VulnStatus, today: date }):    # U5
    returns: boolean                               # 已關閉、接受風險、沒有期限 → false（FR2.3）
rules:
  - 不依來源分支（NFR7）；「今天」由呼叫端傳入
  - computePriority、computeDueDate 在 U1，任何 Unit 都可以用
  - isOverdue 在 U5；只有依賴 U5 的 Unit（U4、U8）可以呼叫。U3 不呼叫它：詳細頁上的逾期標籤由 U5 放進 U3 的頁面（Units Generation R-02）
```

## C6 `StatusWorkflow`

```yaml
# shared-schema: src/contracts/statusWorkflow.ts（U6，純函式）
StatusWorkflow:
  checkTransition(input: { current: VulnStatus, target: VulnStatus, priority: Priority | null,
                           reason: string | null, retestMethod: string | null, changedBy: ChangedBy }):
    returns: Result<void, StatusWorkflowReason>
  checkEdit(input: { current: VulnStatus, priorityAfterEdit: Priority | null, exposure: TriState, exploitAvailable: TriState }):
    returns: Result<void, StatusWorkflowReason>    # U7 編輯前呼叫（AC6.2.4、AC6.2.5、AC2.3.5）
  listAllowedTargets(input: { current: VulnStatus, priority: Priority | null }):
    returns: "{ target: VulnStatus, enabled: boolean, disabledReason?: StatusWorkflowReason }[]"   # StatusChangeForm 用
  canOpenIssue(input: { status: VulnStatus, priority: Priority | null }):          # U13 用
    returns: Result<void, untriaged | status_not_allowed>
```

## C7 `VulnRegistry`

```yaml
# shared-schema: src/contracts/vulnRegistry.ts（每個操作由括號中的 Unit 加入）
VulnRegistry:
  create(input: NewVulnInput, today: date): Result<Vulnerability, VulnRegistryReason | Validation>        # U1（U7 擴充表單欄位）
  list(filters: ListFilters, page: integer, today: date): "{ items: Vulnerability[], total: integer }"      # U1 預設排序；U4 篩選與分頁（每頁 50 筆）
  getById(id: integer): Result<{ vuln: Vulnerability, changes: StatusChange[] }, not_found>               # U3 先回傳空的 changes；U6 建立 status_changes 表後改成讀表
  update(id: integer, input: EditVulnInput, today: date): Result<Vulnerability, VulnRegistryReason | StatusWorkflowReason | Validation>   # U7
  changeStatus(id: integer, input: { target: VulnStatus, reason?: string, retestMethod?: string }, today: date): Result<Vulnerability, not_found | StatusWorkflowReason>   # U6
  linkIssue(id: integer, issue: { number: integer, url: string }): Result<void, not_found>               # U13
  existsBySourceKey(source: SourceCode, sourceKey: string): boolean                                       # U10
  runInTransaction(work: "(tx) => T"): T                                                                  # U10；work 內 throw 就整批回滾；不支援巢狀，只有 VulnImport.importBatch 呼叫它
  listLinkedOpen(): "Vulnerability[]"                                  # U12：有 Issue 且狀態為新發現或處理中
  markFixedBySync(id: integer, today: date): Result<void, not_found | StatusWorkflowReason>               # U12；寫入時再確認一次狀態（Domain Design R-04），在 importBatch 的交易內呼叫
  listForOverview(): "{ vulns: Vulnerability[], closedChanges: StatusChange[] }"                          # U8
  isEmpty(): boolean                                                                                      # U1（SeedData）
ListFilters: { priority?: Priority | untriaged, status?: VulnStatus, source?: SourceCode, untriaged: boolean }   # U1 版本
  # U4 新增 overdue: boolean（依賴 U5 的 isOverdue 定義：due_date < today 且狀態不是已關閉、接受風險），並加 page；U1 版本沒有逾期篩選
NewVulnInput: { title, affectedSystem, severity, exposure, exploitAvailable, discoveredOn, assignee?, source: manual | aws_security_agent, sourceUrl? }
EditVulnInput: NewVulnInput 去掉 source、sourceUrl（AC6.2.3）
rules:
  - 每次寫入都呼叫 TriageRules 重算 priority 與 dueDate 並存下（ADR-008）
  - 改狀態與編輯前一律呼叫 StatusWorkflow，允許時在同一交易寫入漏洞與 StatusChange（ADR-002）
```

## C8 `SourceCatalog`

```yaml
# shared-schema: src/contracts/sources.ts
SourceCatalog:
  listSources(): "{ code: SourceCode, label: string }[]"            # 畫面名稱的唯一來源（FR1.4、AC1.5.1）
  getSource(code: SourceCode): "{ code, label } | undefined"
  listManualSources(): "[manual, aws_security_agent]"               # 新增表單可選（AC6.1.6）
  missingTriageFields(code: SourceCode): "(severity | exposure | exploitAvailable)[]"   # 匯入時缺哪些分級欄位
rules:
  - 新增來源只在這裡加一筆並寫一個連接器，其他規則不改（NFR7，U15 以假來源測試驗證）
```

## C9 `ImportCandidate` 與 `VulnImport`

```yaml
# shared-schema: src/contracts/import.ts（U10）
ImportCandidate:
  source: SourceCode
  sourceKey: string                # 去重鍵，例如 Dependabot 警示編號、留言 id、plugin finding 的穩定雜湊
  sourceUrl: string
  title: string
  affectedSystem: string
  severity: Severity | null
  exposure: TriState               # 未知時 unknown，匯入後為待分級
  exploitAvailable: TriState
  discoveredOn: date
VulnImport:
  importBatch(input: { candidates: ImportCandidate[], today: date }):              # U10 版本
    returns: "{ added: integer }"
  # U12 新增（不改 U10 已有的欄位，屬於 Q4 的新增）：
  #   input.fixed?: FixedWriteback[]
  #   returns.fixed: integer, returns.fixedSkipped: integer
FixedWriteback: { vulnerabilityId: integer }      # U12 加入
rules:
  - importBatch 內部用 VulnRegistry.runInTransaction 包住整批；呼叫端不得自己再包交易
  - 已存在的 sourceKey 略過，不算錯誤
  - 回寫時 markFixedBySync 回傳 ok: false（狀態已被人改掉、找不到）是預期中的失敗：該筆略過、計入 fixedSkipped，不 throw、不回滾
  - 只有程式錯誤（資料庫錯誤、bug）才 throw，整批回滾
  - 匯入的文字一律當成不受信任的資料，只做欄位對應；不寫進 log（ADR-003、NFR9）
```

## C10 `GitHubSync`

```yaml
# shared-schema: src/contracts/sync.ts（介面與最小實作 U1；正式實作 U10；U11、U12、U14 擴充）
GitHubSync:
  run(today: date):
    returns: Result<{ added: integer, fixed: integer, securityAgentAccountUnset: boolean }, GitHubErrorKind | github_not_configured | sync_busy>
versions:
  U1: 最小實作 skeletonSync：呼叫假 client 的 listOpenDependabotAlerts，取第一筆，經 VulnRegistry.create 寫入一筆待分級漏洞；fixed 固定 0
  U10: 換成正式實作（DependabotConnector → VulnImport），介面不變；刪除 skeletonSync
  U11: 加入留言取回；securityAgentAccountUnset 由此起有意義（U10 版本固定 false）
  U12: 加入 Issue 關閉原因取回與 fixed
rules:
  - 先把所有 GitHub 資料取回到記憶體；任何一次呼叫失敗就結束、不寫入（ADR-004）
  - 全部成功後才呼叫一次 VulnImport.importBatch
  - 每個新增的取回步驟（U11 留言、U12 Issue 關閉原因）都要有「這一步失敗時不寫入任何資料」的測試（Units Generation R-05）
  - 開始前先查 AppSettings.github()；未設定回 github_not_configured（U1 起就有，U10 沿用）
  - 同步鎖（U10）：同時只允許一個同步，進行中再呼叫回 sync_busy；鎖只存在記憶體，以 try／finally 釋放，成功、失敗或 throw 都會釋放
  - 不設同步整體時間上限：每次呼叫 10 秒，同步由人手動觸發、示範 repo 資料量小（NFR10 的 1,000 筆量級）；鎖一定在 finally 釋放，不會永久卡住
```

## C11 `IssueLauncher`

```yaml
# shared-schema: src/contracts/issue.ts（U13）
IssueLauncher:
  openIssue(vulnId: integer, today: date):
    returns:
      oneOf:
        - { ok: true, value: { kind: created, number: integer, url: string } }
        - { ok: true, value: { kind: existing, number: integer, url: string } }      # 已有 Issue 不重開（US3.2）
        - { ok: false, reason: not_found | untriaged | status_not_allowed | issue_busy | github_not_configured | GitHubErrorKind }
        - { ok: false, reason: issue_unsaved, issue: { number: integer, url: string } }   # 已開在 GitHub 但存回失敗
rules:
  - label 為 P1～P4；Issue 內容只含標題、說明、期限與本機連結，不含 token（ADR-005）
  - 「建立中」鎖只存在記憶體，同一筆漏洞同時只能有一個建立中的請求（AC3.2.2），以 try／finally 釋放
  - 開始前先查 AppSettings.github()；未設定回 github_not_configured（U13 自己處理，不等 U14）
  - createIssue 逾時（timeout）時，GitHub 端可能已建立 Issue：畫面的 issue_error&reason=timeout 訊息要提示「請先到 GitHub 確認是否已建立，再決定是否重試」，避免重複開（US3.2）；程式不自動查找或重試（Q6）
```

## C12 `SecurityAgentReview` 與 `ReviewRunner`

```yaml
# shared-schema: src/contracts/securityAgent.ts（U16，技術驗證 #25 通過才實作）
ReviewRunner:                                       # 以介面注入，測試用假 runner
  run(input: { targetDir: string, timeoutMs: 900000 }): Result<string, review_failed | review_timeout>   # 回傳原始輸出；15 分鐘逾時（FR4.9）
SecurityAgentReview:
  start(today: date): Result<{ startedAt: datetime }, review_running | security_agent_review_disabled>
  status(): "{ running: boolean, startedAt?: datetime, lastResult?: { added: integer } | { reason: review_failed | review_timeout | review_output_invalid } }"
rules:
  - 輸出以 zod 驗證，不符合回 review_output_invalid 且不寫入任何資料（AC1.6.4）
  - 進行中狀態只存在記憶體（ADR-006）；finding 經 VulnImport 匯入，來源為 aws_security_agent
  - 子程序參數固定、只審查設定的目錄、限制可用工具、log 不寫 finding 內容（A17）
```

## C13 `OverviewStats`

```yaml
# shared-schema: src/contracts/overview.ts（U8）
OverviewStats:
  compute(input: { vulns: Vulnerability[], closedChanges: StatusChange[], today: date }):
    returns:
      openByPriority: "Record<Priority, integer>"     # 未關閉：狀態不是已關閉也不是接受風險（FR6.2）
      overdueByPriority: "Record<Priority, integer>"
      untriaged: integer
      averageDaysToClose: "number | null"             # 四捨五入到小數一位；沒有已關閉漏洞時 null，畫面顯示「—」
```

## C14 `AppSettings` 與 `Clock`

```yaml
# shared-schema: src/contracts/settings.ts（U1；U14 補 token 判斷）
Clock:
  today(): date                                     # 測試注入固定日期（NFR1）
AppSettings:
  github(): Result<{ repo: string }, github_not_configured>   # U1 提供：判斷 GITHUB_TOKEN 與 GITHUB_REPO 是否都已設定；只回 repo 名稱，token 只交給 GitHubClient 建構，不外露（NFR3）
                                                             # U10、U13 各自用它回 github_not_configured；U14 只補按鈕停用與 no_token 畫面
  securityAgentAccount(): "{ name: string, isPlaceholder: boolean }"   # 正式值由 Issue #23 填入 src/config.ts
  securityAgentReview(): Result<{ targetDir: string }, security_agent_review_disabled>   # 預設關閉
sources: .env 的 GITHUB_TOKEN、GITHUB_REPO；.env 列入 .gitignore
CompositionRoot:                   # 組裝處，U1 建立（Units Generation R-02 的組裝點）
  createApp(deps: AppDeps): Hono   # src/app.ts；所有路由從 deps 取得服務，不自己 new
  AppDeps: { db, clock: Clock, settings: AppSettings, githubClient: GitHubClient, sync: GitHubSync, ... }   # 各 Unit 新增自己的服務欄位（Q4 的新增）
  src/server.ts: 讀 .env、建立真正的依賴後呼叫 createApp；U9 合併前 githubClient 用假 client，U9 合併後改用 Octokit client（U9 改這一行）
  tests: 以 createApp(fakeDeps) 建立 app，經 app.request() 測試（NFR1）
```

## C15 網頁路由（瀏覽器 ↔ 程式）

```yaml
openapi: 3.1.0
info:
  title: VulnTrack 網頁路由
  version: "1"                       # 不設版本政策（Q4），此欄只為格式需要
  description: 只提供 HTML 頁面與表單，不提供 JSON API（Q2）。伺服器只監聽 127.0.0.1:3000（NFR6）。所有頁面以 Hono JSX 預設跳脫輸出（NFR4）。
paths:
  /:
    get:
      summary: S1 漏洞列表（U1；篩選、排序、分頁 U4）
      parameters:
        - { name: priority, in: query, schema: { enum: [P1, P2, P3, P4, untriaged] } }
        - { name: status, in: query, schema: { enum: [new, in_progress, fixed, closed, risk_accepted] } }
        - { name: source, in: query, schema: { type: string, description: SourceCode } }
        - { name: overdue, in: query, schema: { enum: ["1"] } }
        - { name: untriaged, in: query, schema: { enum: ["1"] } }
        - { name: page, in: query, schema: { type: integer, minimum: 1 } }
        - { name: notice, in: query, schema: { type: string, description: 結果訊息代碼（interaction-spec 代碼表） } }
        - { name: added, in: query, schema: { type: integer } }
        - { name: fixed, in: query, schema: { type: integer } }
        - { name: reason, in: query, schema: { enum: ["401", "403", "404", timeout, other], description: 由 GitHubErrorKind 對照（C2） } }
        - { name: sa_unset, in: query, schema: { enum: ["1"] } }
      description: 不合法的查詢值直接忽略（zod 驗證），不回錯誤
      responses: { "200": { description: HTML } }
  /sync:
    post:
      summary: 同步 GitHub（U1 經假 client；U10 起經 GitHubSync；錯誤 U14）
      responses:
        "303":
          description: |
            成功 → /?notice=sync&added=N&fixed=M（帳號未設定加 sa_unset=1）
            失敗 → /?notice=sync_error&reason=<401|403|404|timeout|other>
            未設定 token → /?notice=no_token；同步進行中 → /?notice=sync_busy
            GitHub 錯誤一律 303，不回 500（NFR1）
  /vulns/new:
    get: { summary: S4 新增漏洞（U7）, responses: { "200": { description: HTML } } }
  /vulns:
    post:
      summary: 新增漏洞（U7）
      requestBody:
        content:
          application/x-www-form-urlencoded:
            schema:
              required: [title, affectedSystem, severity, exposure, exploitAvailable, discoveredOn, source]
              properties:
                title: { type: string }
                affectedSystem: { type: string }
                severity: { enum: [critical, high, medium, low] }
                exposure: { enum: [yes, no] }
                exploitAvailable: { enum: [yes, no] }
                discoveredOn: { type: string, format: date, description: 不能晚於今天 }
                assignee: { type: string }
                source: { enum: [manual, aws_security_agent] }
                sourceUrl: { type: string, description: http:// 或 https:// 開頭 }
      responses:
        "303": { description: /vulns/:id?notice=created }
        "400": { description: 重新渲染表單，錯誤摘要與欄位錯誤，保留全部輸入 }
  /vulns/{id}:
    parameters: [{ name: id, in: path, required: true, schema: { type: integer } }]
    get:
      summary: S2 漏洞詳細頁（U3）
      responses:
        "200": { description: HTML }
        "404": { description: S6 找不到漏洞（id 不存在或不是數字） }
    post:
      summary: 儲存編輯（U7）
      requestBody:
        content:
          application/x-www-form-urlencoded:
            schema:
              description: 同新增，但沒有 source、sourceUrl；exposure、exploitAvailable 可為 unknown
      responses:
        "303": { description: "/vulns/:id?notice=updated；已關閉 → /vulns/:id?notice=closed_locked" }
        "400": { description: 驗證失敗或被狀態規則拒絕，重新渲染並保留輸入 }
        "404": { description: S6 }
  /vulns/{id}/edit:
    get:
      summary: S3 編輯漏洞（U7）
      responses: { "200": { description: HTML }, "404": { description: S6 } }
  /vulns/{id}/status:
    post:
      summary: 改狀態（U6）
      requestBody:
        content:
          application/x-www-form-urlencoded:
            schema:
              required: [target]
              properties:
                target: { enum: [in_progress, fixed, closed, risk_accepted, new] }
                reason: { type: string, description: 接受風險、重新開啟時必填 }
                retestMethod: { type: string, description: 改成已關閉時必填 }
      responses:
        "303": { description: "/vulns/:id?notice=status；已關閉 → /vulns/:id?notice=closed_locked" }
        "400": { description: 被規則拒絕，重新渲染詳細頁，錯誤在變更狀態區塊，保留已填文字 }
        "404": { description: S6 }
  /vulns/{id}/issue:
    post:
      summary: 開 GitHub Issue（U13；錯誤顯示 U14）
      responses:
        "303": { description: "notice=issue | issue_exists | issue_busy | issue_error&reason=<401|403|404|timeout|other> | no_token，都重導回 /vulns/:id；待分級、狀態不允許時按鈕本身停用，若仍送出則 303 回詳細頁不帶 notice" }
        "200": { description: issue_unsaved：直接渲染詳細頁並帶出 Issue 連結，不重導 }
        "404": { description: S6 }
  /overview:
    get: { summary: S5 總覽（U8）, responses: { "200": { description: HTML } } }
  /security-agent/run:
    post:
      summary: 執行 AWS Security Agent 審查（U16，實驗功能，預設關閉）
      responses:
        "303":
          description: |
            已啟動 → /?notice=sa_started
            進行中 → /?notice=sa_running；未啟用 → /?notice=sa_disabled
            完成後重新整理列表：成功 → notice=sa_done&added=N；失敗 → notice=sa_error&reason=<failed|timeout|output_invalid>
            （對應 C2 SecurityAgentReview 原因代碼；sa_* 代碼由 U16 加進 interaction-spec 代碼表與 src/contracts/notices.ts）
  /style.css:
    get: { summary: public/style.css（U2）, responses: { "200": { description: CSS } } }
```

規則：網址參數只放固定代碼與數字，不放任何使用者或 GitHub 的文字（NFR4）；每個 Unit 加的 `notice` 代碼要同時加進 `interaction-spec.md` 的結果訊息代碼表與 `src/contracts/notices.ts`。

## C16 GitHub REST API（外部，只呼叫）

- 由 U9 以 `@octokit/rest` 呼叫：Dependabot alerts（唯讀）、Pull request review comments（唯讀）、Issues（讀寫：查關閉原因、建立 Issue）。
- token 使用 fine-grained personal access token，只給示範 repo 這三種權限（NFR3）。
- GitHub 的回應格式由 GitHub 決定；U9 把它轉成 C4 的型別，外部格式的變動只影響 U9。

## 約定的擁有與變更規則

- **一份定義**：程式內約定的正式內容是 `src/contracts/` 的 TypeScript 型別，在骨架 U1 的 PR 中先寫好，由三位 Dev 一起審（Q1、Q3）。
- **擁有者**：每個約定的擁有者見總表 Owner 欄。共用列舉的檔案在 U1，但改 `Severity`、`TriState`、`Priority`、`VulnStatus` 需經 Dev 2 同意，改 `SourceCode` 需經 Dev 3 同意（Q3）。
- **新增是安全的**：新增欄位、新增操作、新增原因代碼或 `notice` 代碼可以直接做；呼叫端忽略不認得的欄位（Q4）。新增的資料表欄位必須可為空值或有預設值（Q9）。
- **破壞性變更**：改名、刪除、改語意（含資料表欄位的刪除、改名、改型別），要在同一個 PR 改完所有呼叫端與測試；PR 說明寫出影響的 Unit，並請該 Unit 的負責人審（Q4）。涉及資料表時，PR 說明加註「合併後請刪除 `data/app.db`」（Q9）。
- **不設版本號**：同一個 repo、同一個程式，`npx tsc --noEmit` 會抓出不符合約定的呼叫（Q4）。

## Open questions

| Contract | Question | Blocks |
|----------|----------|--------|
| C2 | 原因代碼的最終名稱（本文件為草案，骨架 PR 定案） | U1 |
| C4、C9 | AWS Security Agent 審查意見的辨識方式與帳號名稱（OQ1、OQ2，Issue #23）；先用佔位值 | U11 |
| C12 | Claude Code 非互動模式的輸出格式能否穩定解析（OQ4，Issue #25）；決定 `ReviewRunner` 的輸出 zod 結構 | U16 |
| C9 | plugin finding 的 `sourceKey` 要用什麼穩定值（finding id 或內容雜湊） | U16 |
| C4 | GitHub 建立 Issue 時帶不存在的 label 是否一定自動建立（以 fine-grained token 的權限）；若不會，U9 需在 C4 新增「確保 label 存在」操作 | U9、U13 |
