# U1 骨架：業務規則（rules）

> Unit：`u1-walking-skeleton`。依據：`requirements.md`（FR2.1、FR2.2、FR2.4、FR4.1、FR4.4、FR4.6、FR4.8、FR6.1、FR7.1、FR8.1、NFR1、NFR3、NFR4、NFR6、NFR9，假設 A3、A4、A12、A13）、`stories.md`（US1.1、US2.1、US2.2、US5.1、US6.4）、`unit-of-work.md` U1、`components.md` 共同約定、`contract-summary.md`（C2、C3、C5、C7、C10、C14、C15）、`functional-design-questions.md` Q1～Q4。
> 下面的 yaml 是本 Unit 規則的正式內容。

```yaml
rules:
  # ---- 第 1 組：優先級（TriageRules.computePriority，#6，Dev 2）----
  - id: BR1.1
    statement: 任一分級欄位缺值時沒有優先級（待分級）
    category: calculation
    applies_to: TriageRules.computePriority
    trigger: VulnRegistry 每次寫入漏洞
    logic: IF severity 為空 OR exposure = unknown OR exploitAvailable = unknown THEN priority = null
    violation: 不適用（計算規則）
    source: FR2.1、FR2.4、AC2.1.6
  - id: BR1.2
    statement: Critical 或 High、對外曝露、已有公開攻擊程式時為 P1
    category: calculation
    applies_to: TriageRules.computePriority
    trigger: 同 BR1.1，且三個欄位都有值
    logic: IF severity ∈ {critical, high} AND exposure = yes AND exploitAvailable = yes THEN P1
    violation: 不適用
    source: FR2.1、AC2.1.1、AC2.1.7
  - id: BR1.3
    statement: 不符合 P1 的 Critical，或 High 且曝露與攻擊程式至少一項為「是」時為 P2
    category: calculation
    applies_to: TriageRules.computePriority
    trigger: BR1.2 不成立
    logic: IF severity = critical OR (severity = high AND (exposure = yes OR exploitAvailable = yes)) THEN P2
    violation: 不適用
    source: FR2.1、AC2.1.2、AC2.1.3、AC2.1.7
  - id: BR1.4
    statement: 其他 High，或 Medium 且對外曝露時為 P3
    category: calculation
    applies_to: TriageRules.computePriority
    trigger: BR1.2、BR1.3 都不成立
    logic: IF severity = high OR (severity = medium AND exposure = yes) THEN P3
    violation: 不適用
    source: FR2.1、AC2.1.4
  - id: BR1.5
    statement: 其餘一律 P4
    category: calculation
    applies_to: TriageRules.computePriority
    trigger: BR1.2～BR1.4 都不成立
    logic: THEN P4（Medium 不曝露、任何 Low）
    violation: 不適用
    source: FR2.1、AC2.1.5

  # ---- 第 2 組：修補期限與日期（TriageRules.computeDueDate）----
  - id: BR2.1
    statement: 修補期限 = 發現日期 + 優先級天數；待分級沒有期限
    category: calculation
    applies_to: TriageRules.computeDueDate
    trigger: VulnRegistry 每次寫入漏洞，在 BR1.x 之後
    logic: "IF priority = null THEN dueDate = null ELSE dueDate = discoveredOn + {P1: 3, P2: 14, P3: 60, P4: 180} 個日曆日"
    violation: 不適用
    source: FR2.2、AC2.2.1
  - id: BR2.2
    statement: 每次寫入都重算優先級與期限，期限一律從發現日期起算，不從變更日起算
    category: policy
    applies_to: VulnRegistry 的所有寫入操作（U1 的新增；U7 之後的編輯沿用）
    trigger: 寫入 Vulnerability
    logic: IF 寫入 THEN priority = computePriority(分級欄位)；dueDate = computeDueDate(discoveredOn, priority)；呼叫端給的 priority、dueDate 一律忽略
    violation: 不適用（由 VulnRegistry 強制）
    source: FR2.2、AC2.2.2、ADR-008
  - id: BR2.3
    statement: 日期是本機時區的日曆日，「今天」一律由 Clock 提供
    category: policy
    applies_to: TriageRules、VulnRegistry、SeedData、骨架同步
    trigger: 任何需要今天或日期相減的計算
    logic: IF 需要今天 THEN 由呼叫端傳入或從 Clock.today() 取得；規則函式不讀系統時間；日期存成 YYYY-MM-DD
    violation: 不適用
    source: NFR1、A4

  # ---- 第 3 組：漏洞登錄（VulnRegistry，Dev 1）----
  - id: BR3.1
    statement: 新增漏洞時檢查必要內容
    category: validation
    applies_to: VulnRegistry.create
    trigger: 新增漏洞（骨架同步、種子資料；U7 的表單沿用）
    logic: IF title 或 affectedSystem 去掉空白後為空 THEN 拒絕（required）；IF discoveredOn > 今天 THEN 拒絕（discovered_after_today）；IF source 不在 SourceCatalog THEN 拒絕（invalid_source）
    violation: 回傳 { ok: false, reason }，不寫入任何資料
    source: FR1.1、A3、C7
  - id: BR3.2
    statement: 新增的漏洞狀態為「新發現」；只有種子資料可以一開始就是「處理中」
    category: policy
    applies_to: VulnRegistry.create
    trigger: 新增漏洞
    logic: THEN status = new；IF 呼叫端是 SeedData 且指定初始狀態 in_progress THEN status = in_progress（其他初始狀態一律拒絕，其他呼叫端不能指定）；issueNumber、issueUrl 為空；createdAt = 寫入當下
    violation: 不適用
    source: FR1.1、FR4.2
  - id: BR3.3
    statement: 同一來源的同一個來源鍵只能有一筆漏洞
    category: constraint
    applies_to: vulnerabilities 資料表、VulnRegistry.existsBySourceKey
    trigger: 寫入有 sourceKey 的漏洞
    logic: IF 已有相同 (source, sourceKey) 的漏洞 THEN 不再建立；sourceKey 為空（手動新增）不受限制
    violation: 呼叫端應先以 existsBySourceKey 檢查；資料庫的唯一限制是最後防線
    source: FR4.4、C3
  - id: BR3.4
    statement: 列表預設依優先級、期限、建立順序排序
    category: policy
    applies_to: VulnRegistry.list
    trigger: 讀取列表
    logic: 依 priority P1→P4，待分級（null）排最後；同優先級依 dueDate 由近到遠；再相同依 id（建立順序）由小到大
    violation: 不適用
    source: FR6.1、A12、AC5.1.1
  - id: BR3.5
    statement: 只有 VulnRegistry 讀寫資料表，且一律用參數化查詢
    category: constraint
    applies_to: 所有元件
    trigger: 任何資料存取
    logic: IF 其他元件需要資料 THEN 經 VulnRegistry 的操作；SQL 不以字串拼接組成
    violation: 程式審查時退回（ESLint 與 PR 審查）
    source: NFR4、ADR-002、C3

  # ---- 第 4 組：啟動與資料表 ----
  - id: BR4.1
    statement: 啟動時自動建立或補齊資料表，不刪除、不改名、不改型別
    category: policy
    applies_to: 資料表建立流程（啟動與每個測試共用）
    trigger: 程式啟動、測試建立記憶體資料庫
    logic: IF data 目錄或資料庫檔不存在 THEN 建立；IF 表不存在 THEN 建立；IF 表存在但缺欄位 THEN 補上該欄位（新欄位必須可為空或有預設值）；既有表與欄位一律不動
    violation: 補欄位失敗屬於程式錯誤，啟動失敗並在終端機顯示中文原因
    source: FR8.1、AC6.4.1、C3
  - id: BR4.2
    statement: 伺服器只監聽 127.0.0.1 的 3000 port
    category: constraint
    applies_to: 伺服器啟動
    trigger: npm run dev
    logic: THEN 只綁定 127.0.0.1:3000；IF port 已被占用 THEN 不改用其他 port，在終端機顯示中文原因後結束
    violation: 啟動失敗
    source: NFR6、FR8.1、AC6.4.1、AC6.4.4

  # ---- 第 5 組：種子資料（SeedData，Dev 1）----
  - id: BR5.1
    statement: 只有資料庫沒有任何漏洞時才載入種子資料
    category: policy
    applies_to: SeedData
    trigger: 程式啟動，資料表就緒之後
    logic: IF VulnRegistry.isEmpty() THEN 載入；ELSE 不做任何事
    violation: 不適用
    source: FR7.1、AC6.4.2、AC6.4.3
  - id: BR5.2
    statement: 種子資料是 10 筆虛構的手動漏洞，P1～P4 都有、至少 2 筆逾期，只用「新發現」與「處理中」
    category: policy
    applies_to: SeedData
    trigger: BR5.1 成立
    logic: 每筆以「今天往前推的天數」決定發現日期（不用固定日期）；經 VulnRegistry.create 寫入（所以優先級與期限依 BR1.x、BR2.1 算出）；「處理中」的筆數以 BR3.2 的種子初始狀態寫入，不產生狀態變更紀錄（U1 沒有該表，見 Q3）；組成見 functional-spec.md「種子資料內容」
    violation: 不適用
    source: FR7.1、A13、AC6.4.2、Q3

  # ---- 第 6 組：骨架同步（skeletonSync，GitHubSync 的 U1 版本）----
  - id: BR6.1
    statement: 只有按下「同步 GitHub」才同步
    category: policy
    applies_to: POST /sync
    trigger: 使用者按按鈕
    logic: 沒有排程、沒有 webhook；GET 請求不觸發同步
    violation: 不適用
    source: FR4.1、AC1.1.4
  - id: BR6.2
    statement: GitHub token 或 repo 沒設定時不同步
    category: authorization
    applies_to: skeletonSync
    trigger: 同步開始時
    logic: IF AppSettings.github() 回傳 github_not_configured（GITHUB_TOKEN 或 GITHUB_REPO 任一空白）THEN 不呼叫 GitHubClient，結果為 github_not_configured；ELSE 只向設定的 repo 取資料
    violation: 重導 /?notice=no_token，不回 500
    source: FR4.1、FR4.7、AC1.1.1、C10、Q2
  - id: BR6.3
    statement: 骨架同步只匯入 GitHubClient 回傳的第一則 Dependabot 警示
    category: policy
    applies_to: skeletonSync
    trigger: BR6.2 通過
    logic: 呼叫 listOpenDependabotAlerts()；IF 回傳失敗 THEN 結果為該 GitHubErrorKind，不寫入；IF 回傳空清單 THEN added = 0；ELSE 只處理第一則（U10 改為全部）
    violation: 失敗時重導 /?notice=sync_error&reason=<401|403|404|timeout|other>，不回 500
    source: FR4.8、C10、Q4
  - id: BR6.4
    statement: 已匯入過的警示不重複建立
    category: constraint
    applies_to: skeletonSync
    trigger: BR6.3 取得第一則警示
    logic: IF VulnRegistry.existsBySourceKey(dependabot, 警示網址) THEN 略過，added = 0；ELSE 建立，added = 1
    violation: 不適用（略過不算錯誤）
    source: FR4.4、Q1
  - id: BR6.5
    statement: Dependabot 警示對應成待分級漏洞
    category: calculation
    applies_to: skeletonSync（U10 的 DependabotConnector 沿用或調整）
    trigger: BR6.4 判定要建立
    logic: "source = dependabot；sourceKey = sourceUrl = 警示網址；title = summary（超過 200 字截斷）；affectedSystem = 套件名稱（manifest 路徑）；severity = 警示嚴重度一對一對應，對不上則為空；exposure = exploitAvailable = unknown；discoveredOn = 警示建立時間的本機日期"
    violation: 不適用
    source: FR4.2、FR2.4、A1
  - id: BR6.6
    statement: 同步成功後回到列表並顯示結果
    category: policy
    applies_to: POST /sync
    trigger: 同步成功
    logic: 重導 /?notice=sync&added=<N>&fixed=0；IF AWS Security Agent 帳號名稱仍是佔位值 THEN 再加 sa_unset=1
    violation: 不適用
    source: FR4.6、AC1.1.1、AC1.1.2、AC1.1.3、C15

  # ---- 第 7 組：畫面與錯誤 ----
  - id: BR7.1
    statement: 結果訊息只依代碼顯示預先寫好的中文
    category: policy
    applies_to: 列表頁的最小訊息區
    trigger: 網址帶 notice 參數
    logic: IF notice 是已知代碼 THEN 顯示對應訊息，數字參數只接受非負整數；IF 代碼未知或參數不合法 THEN 忽略、不顯示，不回錯誤
    violation: 不適用
    source: NFR4、C15
  - id: BR7.2
    statement: 外部與使用者輸入的文字一律跳脫後顯示
    category: constraint
    applies_to: 所有頁面
    trigger: 顯示漏洞內容
    logic: 不使用原始 HTML 輸出；匯入的文字當成資料
    violation: 程式審查時退回
    source: NFR4、ADR-003
  - id: BR7.3
    statement: 預期中的失敗回傳結果物件，GitHub 錯誤不回 500
    category: policy
    applies_to: 所有元件與路由
    trigger: 被規則拒絕、找不到、GitHub 錯誤
    logic: 回傳 { ok: false, reason }；只有程式錯誤（資料庫壞掉、bug）才 throw，由錯誤處理回 500 並顯示一般的中文錯誤頁
    violation: 不適用
    source: NFR1、C2
  - id: BR7.4
    statement: token 與匯入內容不出現在畫面、錯誤或 log
    category: constraint
    applies_to: AppSettings、GitHubClient、錯誤處理、log
    trigger: 任何輸出
    logic: token 只交給 GitHubClient 建構；log 只寫事件與代碼，不寫個資、token、匯入的文字
    violation: 程式審查時退回
    source: NFR3、NFR9
```

## 規則摘要

| ID | 規則 | 種類 | 來源 |
|----|------|------|------|
| BR1.1 | 任一分級欄位缺值 → 待分級 | calculation | FR2.4、AC2.1.6 |
| BR1.2 | Critical／High＋曝露＋攻擊程式 → P1 | calculation | AC2.1.1、AC2.1.7 |
| BR1.3 | 其他 Critical；High＋曝露或攻擊程式 → P2 | calculation | AC2.1.2、AC2.1.3、AC2.1.7 |
| BR1.4 | 其他 High；Medium＋曝露 → P3 | calculation | AC2.1.4 |
| BR1.5 | 其餘 → P4 | calculation | AC2.1.5 |
| BR2.1 | 期限 = 發現日 + 3／14／60／180 天 | calculation | AC2.2.1 |
| BR2.2 | 每次寫入重算，從發現日起算 | policy | AC2.2.2 |
| BR2.3 | 本機日曆日，今天由 Clock 提供 | policy | NFR1、A4 |
| BR3.1 | 新增時檢查標題、受影響系統、發現日期、來源 | validation | FR1.1、A3 |
| BR3.2 | 新增為「新發現」；種子可為「處理中」 | policy | FR1.1 |
| BR3.3 | 同來源同來源鍵只有一筆 | constraint | FR4.4 |
| BR3.4 | 列表依優先級、期限、建立順序 | policy | AC5.1.1 |
| BR3.5 | 只有 VulnRegistry 讀寫資料表，參數化查詢 | constraint | NFR4 |
| BR4.1 | 啟動時建表、補欄位，不刪不改 | policy | AC6.4.1 |
| BR4.2 | 只聽 127.0.0.1:3000，占用時結束 | constraint | AC6.4.4 |
| BR5.1 | 空資料庫才載入種子 | policy | AC6.4.2、AC6.4.3 |
| BR5.2 | 10 筆、P1～P4、至少 2 筆逾期、只用新發現與處理中 | policy | AC6.4.2、Q3 |
| BR6.1 | 只有按按鈕才同步 | policy | AC1.1.4 |
| BR6.2 | 沒設定 token 或 repo 不同步 | authorization | AC1.1.1、Q2 |
| BR6.3 | 只匯入第一則警示；失敗不寫入 | policy | FR4.8、Q4 |
| BR6.4 | 已匯入的不重複 | constraint | FR4.4、Q1 |
| BR6.5 | 警示 → 待分級漏洞的欄位對應 | calculation | FR4.2 |
| BR6.6 | 成功後顯示新增筆數 | policy | AC1.1.2、AC1.1.3 |
| BR7.1 | 訊息只依代碼顯示 | policy | NFR4 |
| BR7.2 | 文字一律跳脫 | constraint | NFR4 |
| BR7.3 | 預期失敗回結果物件，不回 500 | policy | NFR1 |
| BR7.4 | token 與匯入內容不外流 | constraint | NFR3、NFR9 |
