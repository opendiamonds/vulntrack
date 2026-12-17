# VulnTrack 元件設計（Domain Design）

> 依據：`requirements.md`（FR1～FR8、NFR1～NFR10）、`stories.md`（US1.1～US7.3）、`team-practices.md`，以及 `domain-design-questions.md` 的回答（Q1～Q7）。
> 「元件」是我們自己寫的程式模組；SQLite、GitHub、Claude Code CLI 是元件使用的外部依賴，不是元件。部署方式（單一程式或拆開）留給 Units Generation；資料型別、驗證細節與欄位允許值留給 Functional Design。
> 元件名稱用英文 PascalCase（程式識別字），括號內是中文名稱。

## Part A：元件目錄（機器可讀）

```yaml
components:
  - name: AppSettings
    summary: 執行設定：讀取 .env 與 src/config.ts，並提供「今天」的日期
    behaviour: >
      啟動時讀取 .env 的 GITHUB_TOKEN、GITHUB_REPO、SECURITY_AGENT_ENABLED、SECURITY_AGENT_TARGET_DIR，
      以及 src/config.ts 的 AWS Security Agent 帳號名稱常數。回報「GitHub 是否已設定」「AWS Security Agent
      帳號是否仍是佔位值」「plugin 審查是否啟用」三個狀態，讓其他元件決定按鈕是否停用（FR4.7、AC1.1.3、AC1.6.1）。
      提供可注入的時鐘（今天的本機日曆日，YYYY-MM-DD），測試時可指定任意日期（NFR1、A4）。
      token 只交給 GitHubGateway，不提供給畫面、錯誤訊息或 log（NFR3、NFR9）。
    responsibilities:
      - 讀取並驗證環境設定（.env、src/config.ts）
      - 判斷 GitHub 與 plugin 審查功能是否可用
      - 提供可注入的「今天」
    depends_on: []
    dependents:
      - component: VulnRegistry
        interaction: 取得今天，檢查發現日期不晚於今天
      - component: GitHubGateway
        interaction: 取得 token 與 repo
      - component: DependabotConnector
        interaction: 取得 repo 名稱作為受影響系統
      - component: SecurityAgentCommentConnector
        interaction: 取得 AWS Security Agent 帳號名稱
      - component: GitHubSync
        interaction: 檢查 GitHub 是否已設定、帳號是否為佔位值
      - component: IssueLauncher
        interaction: 檢查 GitHub 是否已設定
      - component: SecurityAgentReview
        interaction: 檢查 plugin 審查是否啟用、取得審查目錄
      - component: OverviewStats
        interaction: 取得今天以判斷逾期
      - component: SeedData
        interaction: 取得今天以計算種子資料的相對日期
      - component: WebUI
        interaction: 取得功能可用狀態以停用按鈕並顯示原因
    external_dependencies:
      - name: .env 檔案
        kind: other
        purpose: GitHub token、repo 與 plugin 審查設定
    entities: []

  - name: SourceCatalog
    summary: 來源清單：集中定義所有漏洞來源與畫面名稱
    behaviour: >
      定義來源代碼與畫面顯示名稱：manual「手動」、dependabot「Dependabot」、awsSecurityAgent「AWS Security Agent」（FR1.4）。
      記錄每個來源匯入時缺哪些分級欄位（Dependabot 缺曝露與攻擊程式；AWS Security Agent 另缺嚴重度，FR2.4），
      以及手動新增時可選的來源（手動、AWS Security Agent，AC6.1.6）。
      加新來源（例如 CodeMender）只需在這裡加一筆並寫一個連接器，分級、期限、逾期、狀態流程與總覽不需修改（NFR7、AC1.5.2）。
    responsibilities:
      - 來源代碼與繁體中文名稱的唯一出處
      - 手動新增可選來源的清單
    depends_on: []
    dependents:
      - component: VulnRegistry
        interaction: 驗證漏洞的來源代碼
      - component: VulnImport
        interaction: 確認匯入候選的來源合法
      - component: DependabotConnector
        interaction: 取得 Dependabot 來源代碼
      - component: SecurityAgentCommentConnector
        interaction: 取得 AWS Security Agent 來源代碼
      - component: SecurityAgentReview
        interaction: 取得 AWS Security Agent 來源代碼
      - component: WebUI
        interaction: 顯示來源名稱、來源篩選與新增表單的來源選項
    external_dependencies: []
    entities: []

  - name: TriageRules
    summary: 分級規則：算出優先級、修補期限與是否逾期的純函式
    behaviour: >
      優先級依 FR2.1 表由上往下比對：P1 = Critical/High 且對外曝露且已有公開攻擊程式；P2 = 其他 Critical，或 High
      且（曝露或攻擊程式）；P3 = 其他 High，或 Medium 且曝露；P4 = 其餘。任一分級欄位為空白或「未判斷」時沒有優先級（待分級，
      AC2.1.6）。期限 = 發現日 + 3／14／60／180 天，優先級改變時仍從發現日起算（FR2.2）。逾期 = 今天大於期限，且狀態不是
      「已關閉」「接受風險」，待分級不算逾期（FR2.3、A5）。「今天」一律由呼叫端傳入；不碰資料庫、不依來源分支（NFR7）。
    responsibilities:
      - 優先級計算
      - 修補期限計算
      - 逾期判斷
    depends_on: []
    dependents:
      - component: VulnRegistry
        interaction: 每次寫入漏洞時重算優先級與期限
      - component: OverviewStats
        interaction: 判斷逾期筆數
      - component: WebUI
        interaction: 在列表與詳細頁顯示是否逾期
    external_dependencies: []
    entities: []

  - name: StatusWorkflow
    summary: 狀態流程：判斷一次狀態變更是否允許，並產生要記錄的內容
    behaviour: >
      只允許 FR3.1 狀態表中的變更：新發現→處理中；處理中→已修復；新發現→已修復只限同步回寫；已修復→已關閉須填複測方式；
      新發現／處理中／已修復→接受風險須優先級為 P2～P4 且填理由；接受風險→處理中須填重新開啟理由（FR3.1～FR3.3）。
      P1 與待分級漏洞不能接受風險（FR3.2、A6）。「已關閉」是最終狀態，不能再變更或編輯（S1）。「接受風險」的漏洞編輯後若會變成
      P1 則拒絕（AC6.2.4）；已修復、接受風險的漏洞不能把分級欄位改回「未判斷」（AC2.3.5）。拒絕時回傳原因代碼，讓畫面顯示
      對應的中文訊息。提供「目前狀態允許的變更」清單給狀態選單（AC4.1.4）。變更來源分「人」與「同步」兩種。不碰資料庫。
    responsibilities:
      - 狀態變更規則
      - 狀態與分級一致性檢查（接受風險 vs P1、已關閉不可編輯）
      - 列出目前允許的變更
    depends_on: []
    dependents:
      - component: VulnRegistry
        interaction: 改狀態或編輯前檢查是否允許
      - component: WebUI
        interaction: 取得狀態選單要列出的允許變更
    external_dependencies: []
    entities: []

  - name: VulnRegistry
    summary: 漏洞登錄：漏洞與狀態變更紀錄的唯一擁有者，所有寫入都經過它
    behaviour: >
      新增、編輯、改狀態、連結 Issue、同步回寫「已修復」都透過它完成。每次寫入漏洞都呼叫 TriageRules 重算優先級與期限；
      改狀態與編輯前呼叫 StatusWorkflow 檢查，允許時在同一個資料庫交易中寫入漏洞與狀態變更紀錄（FR3.4）。
      提供「在一個交易中執行一批寫入」給 VulnImport，讓同步全有或全無（A10）。以來源連結（或 plugin finding 識別碼）
      作為唯一鍵查詢是否已存在（FR4.4）。發現日期不能晚於今天（A3）。來源與來源連結建立後不能編輯（AC6.2.3）。
      Issue 編號與網址是漏洞的欄位，已有 Issue 時不再寫入新的（FR5.2）。找不到漏洞時回傳「不存在」，由畫面回 404（FR1.3）。
      啟動時建立資料表（不做 migration，FR8.1）。一律經 Drizzle 參數化查詢（NFR4）；每個測試可用獨立的記憶體 SQLite（NFR1）。
    responsibilities:
      - 漏洞與狀態變更紀錄的存取與一致性
      - 建立資料表
      - 提供交易給批次匯入
      - 列表查詢（篩選、排序）與詳細頁查詢
    depends_on:
      - component: TriageRules
        interaction: 寫入時重算優先級與期限
        style: sync
      - component: StatusWorkflow
        interaction: 改狀態與編輯前檢查是否允許
        style: sync
      - component: SourceCatalog
        interaction: 驗證來源代碼
        style: sync
      - component: AppSettings
        interaction: 取得今天
        style: sync
    dependents:
      - component: VulnImport
        interaction: 查詢來源鍵是否已存在、在交易中新增漏洞
      - component: GitHubSync
        interaction: 列出已關聯 Issue 的漏洞、回寫已修復
      - component: IssueLauncher
        interaction: 讀取漏洞、存回 Issue 編號與網址
      - component: OverviewStats
        interaction: 讀取統計所需的漏洞與關閉紀錄
      - component: SeedData
        interaction: 檢查是否為空、寫入種子漏洞
      - component: WebUI
        interaction: 列表、詳細頁、新增、編輯、改狀態
    external_dependencies:
      - name: SQLite（better-sqlite3，data/app.db）
        kind: database
        purpose: 保存漏洞與狀態變更紀錄；測試用記憶體資料庫
      - name: Drizzle ORM
        kind: other
        purpose: 參數化查詢與資料表定義
    entities:
      - name: Vulnerability
        identifier: id
        attributes: [title, affectedSystem, severity, exposure, exploitAvailable, discoveredOn, assignee, source, sourceUrl, sourceKey, status, priority, dueDate, issueNumber, issueUrl, createdAt]
      - name: StatusChange
        identifier: id
        attributes: [vulnerabilityId, fromStatus, toStatus, changedOn, reason, retestMethod, changedBy]

  - name: VulnImport
    summary: 匯入：把各連接器送來的匯入候選去重後寫成待分級漏洞
    behaviour: >
      接收統一格式的「匯入候選」（標題、受影響系統、嚴重度或空白、發現日、來源、來源連結或 finding 識別碼）與同步要做的
      「已修復」回寫清單，在 VulnRegistry 的一個交易中處理：來源鍵已存在的候選略過，既有資料與人補的欄位不覆蓋（FR4.4）；
      新的候選建立為狀態「新發現」、曝露與攻擊程式「未判斷」的待分級漏洞（FR2.4）。任何一筆失敗就整批回滾（A10）。
      回傳新增筆數與回寫筆數（FR4.6）。不依來源分支，只檢查來源代碼存在於 SourceCatalog（NFR7）。
    responsibilities:
      - 去重
      - 建立待分級漏洞
      - 整批寫入的全有或全無
    depends_on:
      - component: VulnRegistry
        interaction: 在一個交易中查詢來源鍵、新增漏洞、回寫已修復
        style: sync
      - component: SourceCatalog
        interaction: 確認來源代碼合法
        style: sync
    dependents:
      - component: GitHubSync
        interaction: 送出這次同步取回的全部候選與回寫清單
      - component: SecurityAgentReview
        interaction: 送出 plugin 審查得到的 finding
    external_dependencies: []
    entities: []

  - name: GitHubGateway
    summary: GitHub 存取：GitHubClient 介面、Octokit 實作與測試用假 client
    behaviour: >
      定義 GitHubClient 介面（取 Dependabot 警示、取 PR 與審查意見、查 Issue 關閉事件與關閉它的 PR 是否已合併、建立 label、
      開 Issue），所有分頁都取回（AC1.2.3、AC1.3.2）。真實實作用 @octokit/rest，只對 GITHUB_REPO 一個 repo；每次呼叫逾時 10 秒（NFR5）。
      把錯誤分類成 token 無效（401）、權限不足（403）、找不到 repo（404）、逾時、其他（AC7.2.2），不把 token 放進錯誤訊息或 log（NFR3）。
      測試一律注入假 client，不呼叫真的 GitHub（NFR1）。
    responsibilities:
      - GitHubClient 介面（團隊共同約定，骨架 PR 定好後不各自改）
      - Octokit 實作與假 client
      - 逾時與錯誤分類
    depends_on:
      - component: AppSettings
        interaction: 取得 token 與 repo
        style: sync
    dependents:
      - component: DependabotConnector
        interaction: 取 Dependabot 警示
      - component: SecurityAgentCommentConnector
        interaction: 取 PR 審查意見
      - component: GitHubSync
        interaction: 查關聯 Issue 是否被已合併的 PR 關閉
      - component: IssueLauncher
        interaction: 建立 label 與開 Issue
    external_dependencies:
      - name: GitHub REST API
        kind: third-party-api
        purpose: Dependabot 警示、PR 審查意見、Issue 與 label
    entities: []

  - name: DependabotConnector
    summary: Dependabot 連接器：把開啟的 Dependabot 警示轉成匯入候選
    behaviour: >
      只取「開啟」的警示，已忽略與已修好的不取（AC1.2.2）。標題 = 套件名稱：警示摘要，超過 200 字截斷加「…」；受影響系統 =
      repo 名稱；嚴重度一對一對應；發現日 = 警示建立時間的本機日曆日；來源連結 = 警示網址（AC1.2.4）。警示文字當成資料，不寫進 log（NFR4、NFR9）。
    responsibilities:
      - Dependabot 警示到匯入候選的欄位對應
    depends_on:
      - component: GitHubGateway
        interaction: 取開啟的警示（所有分頁）
        style: sync
      - component: SourceCatalog
        interaction: 取得 Dependabot 來源代碼
        style: sync
      - component: AppSettings
        interaction: 取得 repo 名稱
        style: sync
    dependents:
      - component: GitHubSync
        interaction: 同步時取得 Dependabot 候選
    external_dependencies: []
    entities: []

  - name: SecurityAgentCommentConnector
    summary: AWS Security Agent 留言連接器：把設定帳號在 PR 上的審查意見轉成匯入候選
    behaviour: >
      掃描所有 PR（開啟與已關閉），只取作者等於 src/config.ts 設定帳號的 PR review 本文（非空白）與程式碼行 review comment，
      回覆也各算一則（AC1.3.2、S4）。帳號仍是佔位值時不取任何留言（A8）。標題 = 第一行非空白文字去掉 Markdown 記號，超過 200 字
      截斷；空白時用「AWS Security Agent 審查意見（PR #<編號>）」；嚴重度空白；來源連結 = 留言網址（AC1.3.3）。留言內容不寫進 log（AC1.3.5）。
    responsibilities:
      - PR 審查意見到匯入候選的欄位對應
    depends_on:
      - component: GitHubGateway
        interaction: 取所有 PR 的審查意見（所有分頁）
        style: sync
      - component: SourceCatalog
        interaction: 取得 AWS Security Agent 來源代碼
        style: sync
      - component: AppSettings
        interaction: 取得帳號名稱
        style: sync
    dependents:
      - component: GitHubSync
        interaction: 同步時取得 AWS Security Agent 候選
    external_dependencies: []
    entities: []

  - name: GitHubSync
    summary: GitHub 同步：按下「同步 GitHub」時，先取回全部資料，再一次寫入
    behaviour: >
      只在使用者按按鈕時執行（AC1.1.4）。GitHub 未設定時拒絕並回報原因（FR4.7）。依序向兩個連接器取候選，並對每筆已關聯
      Issue、狀態為新發現或處理中的漏洞查 Issue 是否被已合併的 PR 關閉（只是人手動關閉的不算，FR4.5）；全部成功後才把候選與
      「已修復」回寫交給 VulnImport 在一個交易中寫入（Q4、A10）。任何一次 GitHub 呼叫失敗就結束、不寫入，回傳錯誤分類，
      畫面顯示「GitHub 同步失敗：請確認 token」，不回 500（FR4.8）。回寫的狀態變更理由為「關聯 Issue 已由合併的 PR 關閉」，
      已是已修復的不重複記錄（AC4.2.4）。回傳新增筆數、回寫筆數與「帳號尚未設定」提示（AC1.1.2、AC1.1.3）。
    responsibilities:
      - 同步流程協調
      - 判斷哪些漏洞要回寫已修復
      - 同步結果統計
    depends_on:
      - component: AppSettings
        interaction: 檢查 GitHub 是否已設定、帳號是否為佔位值
        style: sync
      - component: DependabotConnector
        interaction: 取得 Dependabot 候選
        style: sync
      - component: SecurityAgentCommentConnector
        interaction: 取得 AWS Security Agent 候選
        style: sync
      - component: GitHubGateway
        interaction: 查關聯 Issue 的關閉事件
        style: sync
      - component: VulnRegistry
        interaction: 列出已關聯 Issue 的漏洞
        style: sync
      - component: VulnImport
        interaction: 一次寫入全部候選與回寫
        style: sync
    dependents:
      - component: WebUI
        interaction: 「同步 GitHub」按鈕觸發同步並顯示結果
    external_dependencies: []
    entities: []

  - name: IssueLauncher
    summary: 開 Issue：在示範 repo 開一則帶優先級 label 的 Issue 並存回漏洞
    behaviour: >
      只有已分級、狀態為新發現或處理中、還沒有 Issue 的漏洞可以開（FR5.2、FR5.3）；已有 Issue 時不開新的，回傳既有連結（AC3.2.1）。
      repo 沒有 P1～P4 label 時先建立（AC3.1.2）。Issue 內容含說明、修補期限與 http://127.0.0.1:3000/vulns/<id> 連結（A11）。
      同一筆漏洞同時只能有一個開 Issue 請求，用只存在記憶體的「建立中」鎖，請求結束即解除（AC3.2.2）。GitHub 錯誤時回傳原因分類、
      不存 Issue 連結、不回 500（FR5.4）；Issue 已開成功但存回失敗時回傳該 Issue 連結讓人不要重開（AC7.3.3）。
    responsibilities:
      - 開 Issue 的前提檢查
      - label 準備與開 Issue
      - 「建立中」記憶體鎖與部分失敗處理
    depends_on:
      - component: AppSettings
        interaction: 檢查 GitHub 是否已設定
        style: sync
      - component: GitHubGateway
        interaction: 建立 label、開 Issue
        style: sync
      - component: VulnRegistry
        interaction: 讀取漏洞、存回 Issue 編號與網址
        style: sync
    dependents:
      - component: WebUI
        interaction: 詳細頁「開 GitHub Issue」按鈕
    external_dependencies: []
    entities: []

  - name: SecurityAgentReview
    summary: AWS Security Agent plugin 審查（實驗功能）：在背景呼叫 Claude Code 審查並匯入 finding
    behaviour: >
      預設關閉，SECURITY_AGENT_ENABLED=true 且有 SECURITY_AGENT_TARGET_DIR 才可用（AC1.6.1）。定義 runner 介面：真實實作以子程序呼叫
      Claude Code CLI 非互動模式，參數由程式固定組成、不含使用者輸入，只審查設定的目錄，限制可用工具（A17）；測試注入假 runner（AC1.6.6）。
      審查在背景執行，進行中狀態、開始時間與上次結果只存在記憶體，重啟清空（Q6）；進行中再按一次不啟動第二次（AC1.6.3）。
      逾時 15 分鐘。輸出以 zod 驗證，失敗、逾時或格式不符時不寫入任何資料並記下原因類別（AC1.6.4）。finding 轉成匯入候選
      （有識別碼用識別碼，否則用「檔案 + 行號 + 標題」作來源鍵）交給 VulnImport 去重寫入（AC1.6.2）。log 不寫 finding 內容（NFR9）。
    responsibilities:
      - runner 介面、Claude Code 實作與假 runner
      - 背景執行與記憶體中的進行中狀態
      - 輸出驗證與 finding 到匯入候選的對應
    depends_on:
      - component: AppSettings
        interaction: 檢查是否啟用、取得審查目錄
        style: sync
      - component: SourceCatalog
        interaction: 取得 AWS Security Agent 來源代碼
        style: sync
      - component: VulnImport
        interaction: 寫入 finding
        style: async
    dependents:
      - component: WebUI
        interaction: 「執行 AWS Security Agent 審查」按鈕與進行中狀態顯示
    external_dependencies:
      - name: Claude Code CLI（aws-agents-for-devsecops plugin）
        kind: other
        purpose: 在本機以非互動模式執行 AWS Security Agent 審查
    entities: []

  - name: OverviewStats
    summary: 總覽統計：計算總覽頁的數字（只讀）
    behaviour: >
      計算 P1～P4 各自的未關閉數與逾期數、待分級數；「未關閉」不含已關閉與接受風險（AC5.2.1、AC5.2.3）。平均修補天數 = 每筆已關閉漏洞
      從發現日到改成已關閉那天（取自狀態變更紀錄）的天數平均，四捨五入到小數一位，沒有已關閉漏洞時為「—」（AC5.2.2）。
      逾期用 TriageRules 判斷，今天由 AppSettings 提供。不依來源分支（NFR7）。1,000 筆內 1 秒回應（NFR10）。
    responsibilities:
      - 總覽數字計算
    depends_on:
      - component: VulnRegistry
        interaction: 讀取漏洞與已關閉的狀態變更紀錄
        style: sync
      - component: TriageRules
        interaction: 判斷逾期
        style: sync
      - component: AppSettings
        interaction: 取得今天
        style: sync
    dependents:
      - component: WebUI
        interaction: 總覽頁顯示統計
    external_dependencies: []
    entities: []

  - name: SeedData
    summary: 種子資料：資料庫沒有漏洞時載入 10 筆虛構手動漏洞
    behaviour: >
      啟動時若沒有任何漏洞，載入 10 筆來源「手動」的虛構漏洞：P1～P4 都有、至少 2 筆逾期；發現日期以「今天往前推幾天」計算，
      任何日期啟動都成立（FR7.1、A13）。已有資料就不載入（AC6.4.3）。資料全部虛構，不含公司資料。
    responsibilities:
      - 首次啟動的示範資料
    depends_on:
      - component: VulnRegistry
        interaction: 檢查是否為空並寫入種子漏洞
        style: sync
      - component: AppSettings
        interaction: 取得今天
        style: sync
    dependents:
      - component: WebUI
        interaction: 建立 app 與啟動時呼叫
    external_dependencies: []
    entities: []

  - name: WebUI
    summary: 網頁介面：一個 Hono app，依畫面分檔的路由與 Hono JSX 畫面
    behaviour: >
      建立唯一的 Hono app（讓 app.request() 能測全部路由），只監聽 127.0.0.1:3000（NFR6），啟動時呼叫 SeedData。依畫面分檔：
      S1 列表、S2 詳細頁、S3／S4 編輯與新增、S5 總覽、S6 404、共同版面（導覽、訊息區、優先級標籤），樣式在 public/style.css。
      不寫前端 JavaScript：成功時 POST → 303 → GET，驗證失敗時 HTTP 400 重顯表單並保留輸入（mockups 共同前提）。表單輸入以 zod 驗證
      （NFR4、AC6.1.5）。網址參數只放固定代碼與數字（如 notice=sa_done&added=N），頁面依代碼顯示預先寫好的中文訊息。
      Hono JSX 預設跳脫，不輸出原始 HTML，匯入文字一律純文字顯示（AC1.2.5、AC1.3.6）。不存在的漏洞回 404「找不到這筆漏洞」（AC6.3.2）。
      GitHub 或 plugin 審查不可用時停用按鈕並說明原因，直接送出也拒絕且不回 500（AC7.1.1）。業務規則不寫在畫面裡。
    responsibilities:
      - 路由與 HTTP 回應
      - 畫面與共用版面
      - 表單輸入驗證與錯誤顯示
    depends_on:
      - component: AppSettings
        interaction: 取得功能可用狀態
        style: sync
      - component: SourceCatalog
        interaction: 來源名稱與選項
        style: sync
      - component: TriageRules
        interaction: 顯示是否逾期
        style: sync
      - component: StatusWorkflow
        interaction: 狀態選單的允許變更
        style: sync
      - component: VulnRegistry
        interaction: 列表、詳細、新增、編輯、改狀態
        style: sync
      - component: GitHubSync
        interaction: 同步 GitHub
        style: sync
      - component: IssueLauncher
        interaction: 開 GitHub Issue
        style: sync
      - component: SecurityAgentReview
        interaction: 啟動 plugin 審查、查詢進行中狀態
        style: sync
      - component: OverviewStats
        interaction: 總覽數字
        style: sync
      - component: SeedData
        interaction: 啟動時載入種子資料
        style: sync
    dependents: []
    external_dependencies:
      - name: Hono（@hono/node-server）與 Hono JSX
        kind: other
        purpose: HTTP 伺服器與伺服器端渲染
    entities: []
```

## Part B：給人看的說明

### 元件圖

```mermaid
graph TD
  WebUI["WebUI 網頁介面"]
  GitHubSync["GitHubSync GitHub 同步"]
  IssueLauncher["IssueLauncher 開 Issue"]
  SecurityAgentReview["SecurityAgentReview plugin 審查（實驗）"]
  OverviewStats["OverviewStats 總覽統計"]
  SeedData["SeedData 種子資料"]
  DependabotConnector["DependabotConnector Dependabot 連接器"]
  SecurityAgentCommentConnector["SecurityAgentCommentConnector 留言連接器"]
  VulnImport["VulnImport 匯入"]
  GitHubGateway["GitHubGateway GitHub 存取"]
  VulnRegistry["VulnRegistry 漏洞登錄"]
  TriageRules["TriageRules 分級規則"]
  StatusWorkflow["StatusWorkflow 狀態流程"]
  SourceCatalog["SourceCatalog 來源清單"]
  AppSettings["AppSettings 執行設定"]

  WebUI -->|"功能可用狀態"| AppSettings
  WebUI -->|"來源名稱"| SourceCatalog
  WebUI -->|"顯示逾期"| TriageRules
  WebUI -->|"允許的狀態變更"| StatusWorkflow
  WebUI -->|"列表、詳細、新增、編輯、改狀態"| VulnRegistry
  WebUI -->|"同步"| GitHubSync
  WebUI -->|"開 Issue"| IssueLauncher
  WebUI -->|"啟動審查"| SecurityAgentReview
  WebUI -->|"總覽數字"| OverviewStats
  WebUI -->|"啟動時載入"| SeedData
  GitHubSync -->|"檢查設定"| AppSettings
  GitHubSync -->|"Dependabot 候選"| DependabotConnector
  GitHubSync -->|"留言候選"| SecurityAgentCommentConnector
  GitHubSync -->|"Issue 關閉事件"| GitHubGateway
  GitHubSync -->|"已關聯 Issue 的漏洞"| VulnRegistry
  GitHubSync -->|"一次寫入"| VulnImport
  DependabotConnector -->|"取警示"| GitHubGateway
  DependabotConnector -->|"來源代碼"| SourceCatalog
  DependabotConnector -->|"repo 名稱"| AppSettings
  SecurityAgentCommentConnector -->|"取審查意見"| GitHubGateway
  SecurityAgentCommentConnector -->|"來源代碼"| SourceCatalog
  SecurityAgentCommentConnector -->|"帳號名稱"| AppSettings
  IssueLauncher -->|"檢查設定"| AppSettings
  IssueLauncher -->|"label 與 Issue"| GitHubGateway
  IssueLauncher -->|"存回 Issue"| VulnRegistry
  SecurityAgentReview -->|"是否啟用"| AppSettings
  SecurityAgentReview -->|"來源代碼"| SourceCatalog
  SecurityAgentReview -.->|"寫入 finding（背景）"| VulnImport
  OverviewStats -->|"讀取資料"| VulnRegistry
  OverviewStats -->|"判斷逾期"| TriageRules
  OverviewStats -->|"今天"| AppSettings
  SeedData -->|"寫入種子"| VulnRegistry
  SeedData -->|"今天"| AppSettings
  VulnImport -->|"交易內寫入"| VulnRegistry
  VulnImport -->|"驗證來源"| SourceCatalog
  GitHubGateway -->|"token 與 repo"| AppSettings
  VulnRegistry -->|"重算優先級與期限"| TriageRules
  VulnRegistry -->|"檢查狀態變更"| StatusWorkflow
  VulnRegistry -->|"驗證來源"| SourceCatalog
  VulnRegistry -->|"今天"| AppSettings
```

<!-- Text fallback: WebUI 是最上層，呼叫所有業務元件。GitHubSync 呼叫兩個連接器（DependabotConnector、SecurityAgentCommentConnector）取候選，呼叫 GitHubGateway 查 Issue 關閉事件，最後交給 VulnImport 一次寫入。IssueLauncher 經 GitHubGateway 開 Issue 並經 VulnRegistry 存回。SecurityAgentReview 在背景把 finding 交給 VulnImport。OverviewStats 與 SeedData 經 VulnRegistry 讀寫。VulnImport 只經 VulnRegistry 寫入。VulnRegistry 呼叫 TriageRules、StatusWorkflow、SourceCatalog、AppSettings。最底層是 AppSettings、SourceCatalog、TriageRules、StatusWorkflow，它們不依賴任何元件。沒有循環依賴。 -->

文字版：資料只從一個入口寫進資料庫，也就是 `VulnRegistry`。所有漏洞來源都先變成「匯入候選」，經 `VulnImport` 去重後才寫入。分級規則和狀態流程放在最底層，不依賴任何元件，也不依來源分支，所以加新來源時這兩個元件不用改。

### 元件摘要

| 元件 | 用途 | 依賴 | 被誰呼叫 | 擁有的資料 |
|------|------|------|----------|------------|
| AppSettings 執行設定 | 讀 `.env`、`src/config.ts`，提供今天 | — | VulnRegistry、GitHubGateway、DependabotConnector、SecurityAgentCommentConnector、GitHubSync、IssueLauncher、SecurityAgentReview、OverviewStats、SeedData、WebUI | — |
| SourceCatalog 來源清單 | 來源代碼與中文名稱的唯一出處 | — | VulnRegistry、VulnImport、DependabotConnector、SecurityAgentCommentConnector、SecurityAgentReview、WebUI | — |
| TriageRules 分級規則 | 優先級、期限、逾期（純函式） | — | VulnRegistry、OverviewStats、WebUI | — |
| StatusWorkflow 狀態流程 | 狀態變更是否允許 | — | VulnRegistry、WebUI | — |
| VulnRegistry 漏洞登錄 | 漏洞與紀錄的唯一寫入口 | TriageRules、StatusWorkflow、SourceCatalog、AppSettings | VulnImport、GitHubSync、IssueLauncher、OverviewStats、SeedData、WebUI | Vulnerability、StatusChange |
| VulnImport 匯入 | 去重、建立待分級漏洞、整批全有或全無 | VulnRegistry、SourceCatalog | GitHubSync、SecurityAgentReview | — |
| GitHubGateway GitHub 存取 | `GitHubClient` 介面、Octokit、假 client、錯誤分類 | AppSettings | DependabotConnector、SecurityAgentCommentConnector、GitHubSync、IssueLauncher | — |
| DependabotConnector | Dependabot 警示 → 匯入候選 | GitHubGateway、SourceCatalog、AppSettings | GitHubSync | — |
| SecurityAgentCommentConnector | PR 審查意見 → 匯入候選 | GitHubGateway、SourceCatalog、AppSettings | GitHubSync | — |
| GitHubSync GitHub 同步 | 先取回全部、再一次寫入；回寫已修復 | AppSettings、DependabotConnector、SecurityAgentCommentConnector、GitHubGateway、VulnRegistry、VulnImport | WebUI | — |
| IssueLauncher 開 Issue | 前提檢查、label、開 Issue、建立中鎖 | AppSettings、GitHubGateway、VulnRegistry | WebUI | — |
| SecurityAgentReview plugin 審查 | 背景執行 Claude Code 審查並匯入 | AppSettings、SourceCatalog、VulnImport | WebUI | — |
| OverviewStats 總覽統計 | 總覽數字（只讀） | VulnRegistry、TriageRules、AppSettings | WebUI | — |
| SeedData 種子資料 | 空資料庫時載入 10 筆 | VulnRegistry、AppSettings | WebUI | — |
| WebUI 網頁介面 | Hono app、路由、畫面 | AppSettings、SourceCatalog、TriageRules、StatusWorkflow、VulnRegistry、GitHubSync、IssueLauncher、SecurityAgentReview、OverviewStats、SeedData | — | — |

### 資料擁有者

| 資料 | 擁有元件 | 識別 | 欄位 | 參照 |
|------|----------|------|------|------|
| Vulnerability 漏洞 | VulnRegistry | id | title、affectedSystem、severity、exposure、exploitAvailable、discoveredOn、assignee、source、sourceUrl、sourceKey、status、priority、dueDate、issueNumber、issueUrl、createdAt | — |
| StatusChange 狀態變更紀錄 | VulnRegistry | id | vulnerabilityId、fromStatus、toStatus、changedOn、reason、retestMethod、changedBy | 每筆紀錄屬於一筆漏洞（同元件內） |

說明：
- `priority`、`dueDate` 是 TriageRules 算出的結果，VulnRegistry 每次寫入時重算並存下，方便列表依優先級與期限排序（NFR10）。「是否逾期」跟今天有關，不存，每次讀取時再算。
- `sourceKey` 是去重用的唯一鍵：GitHub 來源用來源連結；plugin finding 用識別碼，沒有識別碼時用「檔案 + 行號 + 標題」。
- 「Issue 建立中」鎖（IssueLauncher）與 plugin 審查的進行中狀態（SecurityAgentReview）只存在記憶體，不是資料庫裡的資料（Q5、Q6）。

### 外部依賴

| 元件 | 依賴 | 種類 | 用途 |
|------|------|------|------|
| AppSettings | `.env` 檔案 | other | token、repo、plugin 審查設定 |
| VulnRegistry | SQLite（better-sqlite3，`data/app.db`） | database | 保存漏洞與狀態變更紀錄；測試用記憶體資料庫 |
| VulnRegistry | Drizzle ORM | other | 參數化查詢與資料表定義 |
| GitHubGateway | GitHub REST API（`@octokit/rest`） | third-party-api | Dependabot 警示、PR 審查意見、Issue、label |
| SecurityAgentReview | Claude Code CLI（`aws-agents-for-devsecops` plugin） | other | 本機非互動模式審查 |
| WebUI | Hono（`@hono/node-server`）與 Hono JSX | other | HTTP 伺服器與伺服器端渲染 |

### 為什麼這樣切

| 元件 | 獨立的理由 |
|------|------------|
| AppSettings | 設定與時鐘是所有元件的共同前提；集中後測試只要換一個地方就能指定「今天」與「沒有 token」 |
| SourceCatalog | NFR7 要求來源集中定義；加 CodeMender 時只改這裡與新連接器 |
| TriageRules | 純規則、改變原因是分級政策；不碰資料庫，可用表格式測試涵蓋四級（Q1） |
| StatusWorkflow | 改變原因是狀態政策，和分級政策不同；拒絕原因要清楚回報給畫面（Q1） |
| VulnRegistry | 資料只有一個擁有者；同步回寫「已修復」也一定經過狀態流程（Q2） |
| VulnImport | 三種匯入來源（兩個 GitHub 連接器與 plugin 審查）共用去重與全有或全無，不各寫一份（Q3） |
| GitHubGateway | 外部服務一律經介面隔離，測試換假 client；`GitHubClient` 是團隊共同約定 |
| DependabotConnector、SecurityAgentCommentConnector | 每個來源一個連接器，欄位對應規則各自不同、會各自改（例如 OQ1 看到實際留言後調整標題規則）（Q3） |
| GitHubSync | 同步的取資料順序與「先取完再寫」是自己的流程，不屬於任何一個來源（Q4） |
| IssueLauncher | 開 Issue 的前提、label、部分失敗處理與建立中鎖是一套獨立的流程（Q5） |
| SecurityAgentReview | 實驗功能、預設關閉，有自己的安全邊界（A17）與背景執行；隔離後關閉或移除都不影響其他元件（Q6） |
| OverviewStats | 總覽有自己的計算規則（平均修補天數、未關閉的定義），與畫面分開才能單獨測試（Q7） |
| SeedData | 只在首次啟動執行，資料內容會獨立調整 |
| WebUI | 畫面很薄，只轉接表單與顯示；共用一個 Hono app 讓 `app.request()` 測全部路由（Q7） |

**不採用的切法**：
- 分級與狀態流程合成一個「漏洞規則」元件（Q1 選項 B）：兩種規則改變的原因不同，合在一起測試會互相牽動。
- 各功能直接寫資料表（Q2 選項 C）：回寫「已修復」可能繞過狀態規則，違反 `team-plan.md` 第 3 步的要求。
- 每個連接器自己去重寫入（Q3 選項 B）：三份重複的去重與交易邏輯；所有來源寫在同一個同步元件（Q3 選項 C）：加來源要改既有程式，違反 NFR7。
- 依分工把畫面拆成三個元件（Q7 選項 B）：畫面會各自有自己的 app，`app.request()` 無法一次測全部路由。

### 分工歸屬（依 `docs/team-plan.md`）

Units Generation 才正式決定 Unit；這張表只記下 Q7 的回答：同一個元件內，檔案依分工歸屬到不同 Dev。

| 元件 | 負責人 |
|------|--------|
| AppSettings、VulnRegistry（含資料表）、SeedData | Dev 1 |
| WebUI：共同版面、S1 列表、S2 詳細頁、S6 404、Hono app 本身 | Dev 1 |
| TriageRules、StatusWorkflow、OverviewStats | Dev 2 |
| WebUI：S3／S4 新增與編輯表單、S5 總覽畫面 | Dev 2 |
| SourceCatalog、VulnImport、GitHubGateway、DependabotConnector、SecurityAgentCommentConnector、GitHubSync、IssueLauncher、SecurityAgentReview | Dev 3 |
| WebUI：同步、開 Issue、AWS Security Agent 審查的路由與按鈕 | Dev 3 |

### 共同約定（跨 Dev 的對外介面）

骨架 PR 中由 Dev 1～3 一起定好，之後不各自改；要改時先和呼叫端的負責人說好，並寫在 PR 說明中（`docs/team-roles.md`「範圍」）。這裡只定「有哪些操作、輸入輸出是什麼資料」；參數型別與欄位允許值由 Functional Design 補齊，並在骨架 PR 中寫成 TypeScript 型別。

**共用資料型別**

| 型別 | 擁有元件（負責人） | 用途 |
|------|--------------------|------|
| `Vulnerability`、`StatusChange` 與資料表欄位 | VulnRegistry（Dev 1） | 所有元件讀到的漏洞資料 |
| `Severity`、`TriState`（未判斷／是／否）、`Priority`、`VulnStatus` 列舉 | TriageRules、StatusWorkflow（Dev 2） | 分級與狀態的共同用語 |
| `SourceCode` 與來源定義 | SourceCatalog（Dev 3） | 來源代碼與名稱 |
| `ImportCandidate`（匯入候選）、`FixedWriteback`（已修復回寫） | VulnImport（Dev 3） | 連接器、同步與 plugin 審查送進來的資料 |
| `GitHubClient` 介面與 `GitHubErrorKind`（token 無效、權限不足、找不到 repo、逾時、其他） | GitHubGateway（Dev 3） | GitHub 存取與錯誤分類 |
| `Clock`（今天） | AppSettings（Dev 1） | 可注入的日期 |

**對外操作**

| 元件（負責人） | 對外操作 | 主要呼叫端 |
|----------------|----------|------------|
| AppSettings（Dev 1） | 取得今天；GitHub 是否已設定（含不可用原因）；AWS Security Agent 帳號名稱與是否為佔位值；plugin 審查是否啟用與審查目錄；取得 repo 名稱 | 全部元件 |
| SourceCatalog（Dev 3） | 列出所有來源（代碼、中文名稱）；依代碼取來源；手動新增可選的來源；某來源匯入時缺哪些分級欄位 | VulnRegistry、VulnImport、連接器、WebUI |
| TriageRules（Dev 2） | 算優先級（嚴重度、曝露、攻擊程式 → 優先級或待分級）；算期限（發現日、優先級 → 期限）；判斷逾期（期限、狀態、今天 → 是否逾期） | VulnRegistry、OverviewStats、WebUI |
| StatusWorkflow（Dev 2） | 檢查狀態變更（目前狀態、目標狀態、優先級、理由、複測方式、變更來源「人／同步」 → 允許或拒絕原因代碼）；檢查編輯（目前狀態、編輯後的優先級與分級欄位 → 允許或拒絕原因代碼）；列出目前狀態允許的變更 | VulnRegistry、WebUI |
| VulnRegistry（Dev 1） | 新增；編輯；改狀態；連結 Issue；同步回寫已修復；依 id 取漏洞與狀態變更紀錄（找不到時回傳「不存在」）；列表查詢（篩選條件與排序）；依來源鍵查是否已存在；列出已關聯 Issue 且狀態為新發現或處理中的漏洞；列出總覽需要的漏洞與已關閉紀錄；是否沒有任何漏洞；在一個交易中執行一批寫入 | VulnImport、GitHubSync、IssueLauncher、OverviewStats、SeedData、WebUI |
| VulnImport（Dev 3） | 整批匯入（匯入候選清單、已修復回寫清單 → 新增筆數、回寫筆數；任一筆失敗整批回滾） | GitHubSync、SecurityAgentReview |
| GitHubSync（Dev 3） | 執行同步（→ 成功：新增筆數、回寫筆數、帳號未設定提示；失敗：`GitHubErrorKind`） | WebUI |
| IssueLauncher（Dev 3） | 開 Issue（漏洞 id → 成功：Issue 連結；已有 Issue：既有連結；建立中；前提不符原因；GitHub 錯誤分類；已開但存回失敗：Issue 連結） | WebUI |
| SecurityAgentReview（Dev 3） | 啟動審查（→ 已啟動／進行中／未啟用原因）；查詢狀態（是否進行中、開始時間、上次結果與原因類別） | WebUI |
| OverviewStats（Dev 2） | 取得總覽數字（P1～P4 未關閉數與逾期數、待分級數、平均修補天數或「—」） | WebUI |
| SeedData（Dev 1） | 資料庫為空時載入種子資料 | WebUI |

**拒絕與錯誤的原因代碼**：每個代碼對應一段預先寫好的繁體中文訊息，由 WebUI 顯示；代碼清單由擁有元件定義，WebUI 只依代碼查訊息，不自己判斷規則。

| 擁有元件 | 原因代碼（範例，名稱在骨架 PR 定案） | 對應的需求 |
|----------|--------------------------------------|------------|
| StatusWorkflow | 不允許的狀態變更、需先經過處理中與已修復、需先改成處理中、缺複測方式、缺理由、P1 不允許接受風險、待分級不能接受風險、接受風險的漏洞編輯後會變 P1、已關閉不能變更或編輯、已修復或接受風險不能改回未判斷 | FR3.1～FR3.3、AC4.1.3、AC4.1.6、AC6.2.4、AC6.2.5、AC2.3.5 |
| VulnRegistry | 不存在、發現日期晚於今天、來源不合法、來源與來源連結不能編輯 | FR1.3、A3、AC6.2.3 |
| IssueLauncher | 待分級、狀態不允許開 Issue、已有 Issue、建立中 | FR5.2、FR5.3、AC3.2.2 |
| AppSettings | 尚未設定 GitHub token 或 repo、plugin 審查未啟用 | FR4.7、AC1.6.1 |
| GitHubGateway | `GitHubErrorKind` 五類 | AC7.2.2、AC7.3.1 |
| SecurityAgentReview | 進行中、失敗、逾時、輸出格式不符 | AC1.6.3、AC1.6.4 |
