# U1 骨架：功能規格（functional-spec）

> Unit：`u1-walking-skeleton`（#1 專案初始化、#2 Hono 伺服器與資料表、#6 優先級與期限），kind `service`，standalone。
> 依據：`unit-of-work.md` U1、`unit-of-work-story-map.md`、`stories.md`（本 Unit 實作 US1.1、US2.1、US2.2、US5.1、US6.4 中屬於骨架的部分）、`requirements.md`、`components.md`、`contract-summary.md`、`functional-design-questions.md` Q1～Q4，以及本資料夾的 `entities.md`（資料形狀的正式內容）與 `rules.md`（判斷規則的正式內容）。
> 本文件是流程與狀態轉換的正式內容；最後的 ER 圖與規則摘要是從 `entities.md`、`rules.md` 整理出來的檢視，兩者不一致時以那兩份為準。

## 1. 骨架要證明什麼

`npm run dev` → 開 `http://127.0.0.1:3000` 看到繁體中文漏洞列表與 10 筆種子資料 → 按「同步 GitHub」→ 經注入的假 GitHub client 匯入一筆待分級漏洞 → 回到列表看到新的一筆與「同步完成」訊息（`team.md` Walking Skeleton）。路徑涵蓋：瀏覽器 → 路由 → 服務 → `VulnRegistry` → SQLite，以及 `POST /sync` → 骨架同步 → `GitHubClient` → 寫入。

## 2. 本 Unit 包含與不包含

| 包含（U1） | 不包含（之後的 Unit） |
|------------|------------------------|
| 專案設定（已在 `unit/project-init` 分支完成，併入） | 共同版面完整樣式、`NoticeBanner` 完整狀態（U2） |
| 組裝處 `createApp(deps)` 與伺服器啟動 | 詳細頁、404 頁（U3） |
| `src/contracts/` 全部共用約定的型別（C1～C14） | 篩選、分頁、排序以外的列表功能（U4） |
| 資料表 `vulnerabilities`、啟動時建表與補欄位 | 逾期判斷與逾期標籤（U5） |
| `VulnRegistry`：`create`、`list`（預設排序）、`isEmpty`、`existsBySourceKey`（Q1 提前加入） | 狀態流程與狀態變更紀錄表（U6） |
| `TriageRules`：`computePriority`、`computeDueDate`（#6） | 新增與編輯表單（U7）、總覽（U8） |
| `SourceCatalog` 三種來源 | 真實 Octokit client（U9） |
| `AppSettings`（讀 `.env`、github()、securityAgentAccount()）與 `Clock` | 正式同步、匯入去重、同步鎖（U10） |
| `GitHubClient` 介面、測試用假 client、開發用示範資料 | 錯誤原因分類畫面、按鈕停用（U14） |
| 骨架同步 `skeletonSync` 與 `POST /sync` | |
| `SeedData` 10 筆 | |
| 列表頁 S1-a 基本畫面與最小訊息區 | |

## 3. 流程

### W1 啟動（`npm run dev`）

1. 讀 `.env`（沒有檔案也繼續，視為全部未設定）。
2. 建立 `AppSettings` 與 `Clock`（正式執行時 `Clock.today()` 是本機今天）。
3. 開啟 `data/app.db`；`data` 目錄不存在就建立（BR4.1）。
4. 執行建表與補欄位流程（BR4.1）。
5. 若 `VulnRegistry.isEmpty()`，執行 W4 種子資料（BR5.1）。
6. 組裝依賴：資料庫、`Clock`、`AppSettings`、`GitHubClient`（U9 合併前是載入開發用示範資料的假 client）、`GitHubSync`（U1 為 `skeletonSync`）、`SourceCatalog`、`VulnRegistry`。
7. 呼叫 `createApp(deps)` 取得 app；所有路由只從 deps 取服務，不自己建立。
8. 只在 `127.0.0.1:3000` 監聽（BR4.2）；終端機印出「VulnTrack 已啟動：http://127.0.0.1:3000」。
9. 失敗處理：port 已被占用、資料庫檔無法開啟或補欄位失敗 → 終端機印出中文原因（不含 token）並以非 0 結束碼結束。

測試不走 W1：每個測試建立記憶體資料庫、執行同一個建表流程（步驟 4），注入固定的 `Clock` 與假 client，再呼叫 `createApp(fakeDeps)`，以 `app.request()` 送請求。

### W2 開啟列表（`GET /`）

1. 解析查詢參數（不合法的值忽略，不回錯誤，BR7.1）。U1 只使用 `notice`、`added`、`fixed`、`reason`、`sa_unset`；篩選參數（U4）在 U1 一律忽略。
2. 呼叫 `VulnRegistry.list(全部, 第 1 頁, 今天)`，依 BR3.4 排序。U1 不分頁，一次列出全部。
3. 每列顯示 8 欄（`mockups.md` S1-a）：優先級、標題（連到 `/vulns/:id`，詳細頁由 U3 提供）、受影響系統、嚴重度、狀態、修補期限、來源、處理人。
   - 優先級為空時顯示「待分級」；嚴重度、期限、處理人為空時顯示「—」。
   - 嚴重度、狀態、來源顯示中文名稱，來源名稱只從 `SourceCatalog` 取。
   - 標題超過 80 字截斷顯示（`interaction-spec.md` `VulnTable` partial）。
   - 所有文字跳脫輸出（BR7.2）。
4. 資料庫完全沒有漏洞時顯示空狀態文字（U1 只需「目前沒有漏洞」；完整空狀態與清除篩選由 U4 處理）。
5. 依 `notice` 代碼在最小訊息區顯示訊息（見第 5 節）。
6. 頁面有「同步 GitHub」按鈕：一個以 POST 送到 `/sync` 的表單。U1 不停用按鈕（停用由 U14 依設定處理）。
7. 回 HTTP 200。

### W3 同步 GitHub（`POST /sync` → `skeletonSync.run(今天)`）

1. 查 `AppSettings.github()`（BR6.2）。未設定 → 回傳 `github_not_configured` → 路由重導 `303 /?notice=no_token`。
2. 呼叫 `GitHubClient.listOpenDependabotAlerts()`（BR6.3）。
   - 失敗（`ok: false`）→ 回傳該 `GitHubErrorKind`，不寫入 → 路由重導 `303 /?notice=sync_error&reason=<對照值>`（對照只在 `src/contracts/notices.ts` 一處，C2）。
   - 成功但沒有警示 → `added = 0`，跳到步驟 5。
3. 取第一則警示，依 BR6.5 對應成待分級漏洞的新增內容。
4. `VulnRegistry.existsBySourceKey(dependabot, 警示網址)`（BR6.4）：
   - 已存在 → 略過，`added = 0`。
   - 不存在 → `VulnRegistry.create(...)`（BR3.1、BR3.2、BR2.2），`added = 1`。
5. `securityAgentAccountUnset = AppSettings.securityAgentAccount().isPlaceholder`。
6. 回傳 `{ ok: true, value: { added, fixed: 0, securityAgentAccountUnset } }` → 路由重導 `303 /?notice=sync&added=<added>&fixed=0`，帳號未設定時加 `&sa_unset=1`（BR6.6）。
7. 程式錯誤（例如資料庫寫入失敗）→ throw → 錯誤處理回 500 與一般的中文錯誤頁；log 只寫「同步時發生程式錯誤」與錯誤類別，不寫 token 或匯入內容（BR7.3、BR7.4）。

`GET /sync` 不存在（BR6.1）。U1 沒有同步鎖；同時連按兩次時兩次依序完成，第二次因 BR6.4 略過（同步鎖由 U10 加入）。

### W4 載入種子資料（`SeedData`）

1. 只有 `isEmpty()` 為真時執行（BR5.1）。
2. 依下表，以 `今天 − 往前天數` 為發現日期，逐筆經 `VulnRegistry.create` 寫入，來源一律「手動」（BR5.2）。
3. 任何一筆寫入失敗屬於程式錯誤，啟動失敗（種子資料是固定的，不應失敗）。

#### 種子資料內容

內容全部虛構。「期限相對今天」與「逾期」依 BR2.1 與 FR2.3 的定義（今天晚於期限、狀態不是已關閉或接受風險）計算，任何一天啟動都成立。

| # | 標題 | 受影響系統 | 嚴重度 | 曝露 | 攻擊程式 | 往前天數 | 狀態 | 優先級 | 期限相對今天 | 逾期 |
|---|------|------------|--------|------|----------|----------|------|--------|--------------|------|
| 1 | 會員登入 API 存在 SQL 注入 | 會員系統 | Critical | 是 | 是 | 7 | 處理中 | P1 | −4 天 | 是 |
| 2 | 檔案上傳未檢查副檔名 | 客服附件服務 | High | 是 | 是 | 1 | 新發現 | P1 | +2 天 | 否 |
| 3 | 內部排程主機的套件有遠端執行漏洞 | 排程主機 | Critical | 否 | 否 | 20 | 新發現 | P2 | −6 天 | 是 |
| 4 | 後台管理頁缺少 CSRF 防護 | 後台管理系統 | High | 是 | 否 | 5 | 處理中 | P2 | +9 天 | 否 |
| 5 | 報表匯出可讀取其他部門資料 | 報表服務 | High | 否 | 是 | 10 | 新發現 | P2 | +4 天 | 否 |
| 6 | 舊版加密函式庫仍在使用 | 帳務批次 | High | 否 | 否 | 30 | 新發現 | P3 | +30 天 | 否 |
| 7 | 錯誤頁面顯示伺服器版本 | 官網 | Medium | 是 | 否 | 70 | 處理中 | P3 | −10 天 | 是 |
| 8 | 內部 Wiki 的 session 逾時過長 | 內部 Wiki | Medium | 否 | 否 | 15 | 新發現 | P4 | +165 天 | 否 |
| 9 | 行銷活動頁的 cookie 未設 Secure | 活動網站 | Low | 是 | 是 | 40 | 新發現 | P4 | +140 天 | 否 |
| 10 | 測試環境的預設帳號未停用 | 測試環境 | Low | 否 | 否 | 2 | 新發現 | P4 | +178 天 | 否 |

合計：P1 2 筆、P2 3 筆、P3 2 筆、P4 3 筆；逾期 3 筆（#1、#3、#7）；新發現 7 筆、處理中 3 筆（Q3）。處理人：#1、#4、#7 填虛構姓名（例如「陳開發」「林工程」「王維運」），其他為空。

### W5 新增漏洞時的分級計算（`VulnRegistry.create` 內部）

1. 檢查 BR3.1；不通過回傳 `{ ok: false, reason }`，不寫入。
2. `priority = computePriority(severity, exposure, exploitAvailable)`（BR1.1～BR1.5）。
3. `dueDate = computeDueDate(discoveredOn, priority)`（BR2.1）。
4. 依 BR3.2 決定狀態。
5. 寫入一筆並回傳 `{ ok: true, value: Vulnerability }`。

呼叫端（骨架同步、種子資料，以及之後 U7 的表單）都只給分級欄位，不給 `priority`、`dueDate`（BR2.2）。

## 4. 狀態

U1 不實作狀態轉換。U1 結束時漏洞只會處於兩種狀態：

```mermaid
stateDiagram-v2
    [*] --> new: 新增、骨架同步、種子資料
    [*] --> in_progress: 只限種子資料
    note right of new: 其他轉換（處理中、已修復、已關閉、接受風險）由 U6 StatusWorkflow 定義
```

<!-- Text fallback: U1 中，漏洞建立時一律是 new（新發現）；只有種子資料可以直接以 in_progress（處理中）建立。其他狀態之間的轉換由 U6 定義。 -->

「待分級」不是狀態，而是 `priority = null`：狀態是新發現，但沒有優先級與期限。骨架同步匯入的那一筆就是「新發現＋待分級」。

## 5. 結果訊息（U1 的代碼）

| 代碼 | 情況 | 顯示 |
|------|------|------|
| `sync` | 同步成功 | 同步完成：本次新增 {added} 筆、自動改成已修復 {fixed} 筆 |
| `sync` + `sa_unset=1` | 帳號名稱仍是佔位值 | 多一行：尚未設定 AWS Security Agent 帳號名稱，這次沒有匯入 AWS Security Agent 的審查意見 |
| `no_token` | 沒設定 token 或 repo | 尚未設定 GitHub token 或 repo |
| `sync_error` | GitHub 回錯誤 | GitHub 同步失敗：請確認 token（U14 補上原因分類那一行） |

文字取自 `interaction-spec.md` 結果訊息代碼表；代碼同時寫進 `src/contracts/notices.ts`。未知代碼、`added`／`fixed` 不是非負整數時不顯示任何訊息（BR7.1）。

## 6. 假 GitHub client

| 用途 | 放哪裡 | 回傳 |
|------|--------|------|
| 測試 | `test/fakes/fakeGitHubClient.ts` | 每個測試自己設定每個操作的回傳資料或錯誤（C4）；QA #19 在這裡補資料 |
| 本機示範（U9 合併前的 `npm run dev`） | 開發用示範資料，由 `src/server.ts` 載入同一個假 client | 固定三則虛構的開啟中 Dependabot 警示（Q4）：①Critical「jsonwebtoken 簽章驗證可被繞過」、套件 `jsonwebtoken`；②High「lodash 原型污染（Prototype Pollution）」、套件 `lodash`；③Medium「sanitize-html 跨站腳本（XSS）」、套件 `sanitize-html`。manifest 都是 `package.json`，網址指向設定的 repo 的 Dependabot 警示頁，建立時間為啟動當天往前 1～3 天 |

骨架同步只匯入第一則（Critical），結果是一筆「新發現、待分級、嚴重度 Critical」的漏洞。U10 合併後三則都會匯入。`getIssueClosure`、`createIssue`、`listPullRequestReviewComments` 在示範資料中回傳空結果或固定成功值，U1 不呼叫它們。

## 7. 設定（`.env` 與 `.env.example`）

| 變數 | U1 用途 | `.env.example` 示範值 |
|------|---------|------------------------|
| `GITHUB_TOKEN` | 判斷是否已設定（BR6.2）；U9 起交給 Octokit | `dummy-token-for-skeleton`（假 client 不使用；換成真實 token 前不需改） |
| `GITHUB_REPO` | 判斷是否已設定；組示範警示的網址 | `your-account/juice-shop` |

人示範骨架時先把 `.env.example` 複製成 `.env`（Q2）。`.env` 列在 `.gitignore`。`src/config.ts` 放 AWS Security Agent 帳號名稱的佔位值（正式值由 Issue #23 填入）。

## 8. 錯誤處理與邊界

| 情況 | 處理 | 規則 |
|------|------|------|
| `.env` 不存在 | 視為未設定；其他功能照常，同步重導 `no_token` | BR6.2 |
| GitHub client 回錯誤 | 不寫入，重導 `sync_error`，不回 500 | BR6.3、BR7.3 |
| 同一則警示同步兩次 | 第二次略過，新增 0 筆 | BR6.4 |
| 警示嚴重度不是四種之一 | 嚴重度為空（仍是待分級） | BR6.5 |
| 警示標題過長 | 存入時截到 200 字；列表顯示截到 80 字 | BR6.5、W2 |
| 網址參數不合法 | 忽略，不回錯誤 | BR7.1 |
| 資料庫錯誤 | throw，回 500 一般錯誤頁，log 不含個資與 token | BR7.3、BR7.4 |
| port 被占用 | 啟動失敗並說明 | BR4.2 |

## 9. 測試對應（test-after，各層完成後立即寫）

| 層 | 測試 | 規則 |
|----|------|------|
| `TriageRules` | 表格式測試：AC2.1.1～AC2.1.7 每列一例（含 High＋曝露＋無攻擊程式 → P2），AC2.1.6 待分級；期限 P1～P4 各一例、待分級無期限、優先級改變仍從發現日起算 | BR1.1～BR2.2 |
| 資料表與 `VulnRegistry` | 記憶體資料庫：建表後補欄位不改既有資料；`create` 算出優先級與期限；發現日晚於今天被拒；`list` 順序為 P1、P3、待分級，同優先級依期限、再依建立順序；`existsBySourceKey` | BR3.1～BR3.4、BR4.1 |
| `SeedData` | 空資料庫載入 10 筆、P1～P4 都有、依注入的今天至少 2 筆期限早於今天；已有資料時再執行數量不變 | BR5.1、BR5.2 |
| 骨架同步 | 假 client 回 1 則 → 新增 1 筆待分級；再同步 → 0 筆；client 回錯誤 → 不寫入；未設定 → `github_not_configured` | BR6.2～BR6.5 |
| HTTP（`app.request()`） | `GET /` 200 且含種子資料標題；`POST /sync` 303 到 `/?notice=sync&added=1&fixed=0`，之後 `GET /` 看得到新的一筆；未設定時 303 到 `no_token`；client 錯誤時 303 到 `sync_error` 而不是 500 | BR6.6、BR7.1、BR7.3 |

驗證指令：`npm test && npx tsc --noEmit`，再由人開頁面確認畫面與同步結果（`team.md`）。

## 10. 衍生檢視

### ER 圖（由 `entities.md` 整理）

```mermaid
erDiagram
    VULNERABILITY {
        integer id PK
        string title
        string affectedSystem
        string severity "nullable"
        string exposure
        string exploitAvailable
        date discoveredOn
        string assignee "nullable"
        string source
        string sourceUrl "nullable"
        string sourceKey "nullable, unique with source"
        string status
        string priority "nullable"
        date dueDate "nullable"
        integer issueNumber "nullable"
        string issueUrl "nullable"
        datetime createdAt
    }
    STATUS_CHANGE {
        integer id PK
        integer vulnerabilityId FK
        string fromStatus
        string toStatus
        date changedOn
        string reason "nullable"
        string retestMethod "nullable"
        string changedBy
    }
    SOURCE_DEFINITION {
        string code PK
        string label
    }
    VULNERABILITY }o--|| SOURCE_DEFINITION : "source"
    STATUS_CHANGE }o--|| VULNERABILITY : "belongs to (U6)"
```

<!-- Text fallback: VULNERABILITY 是唯一存進資料庫的實體，每筆的 source 對應 SOURCE_DEFINITION 的一個 code（固定清單，不存資料庫）。STATUS_CHANGE 多對一屬於 VULNERABILITY，但資料表由 U6 建立，U1 只宣告型別。 -->

### 規則摘要（由 `rules.md` 整理）

- **分級**：BR1.1～BR1.5 依嚴重度、曝露、攻擊程式算出 P1～P4 或待分級；BR2.1 依優先級加 3／14／60／180 天；BR2.2 每次寫入重算、從發現日起算；BR2.3 今天由 `Clock` 提供。
- **登錄**：BR3.1 新增檢查；BR3.2 新增為新發現（種子可為處理中）；BR3.3 來源鍵不重複；BR3.4 預設排序；BR3.5 只有 `VulnRegistry` 碰資料表。
- **啟動與種子**：BR4.1 建表補欄位；BR4.2 只聽 127.0.0.1:3000；BR5.1、BR5.2 空資料庫載入 10 筆。
- **骨架同步**：BR6.1 只在按按鈕時；BR6.2 沒設定不同步；BR6.3 只取第一則、失敗不寫入；BR6.4 不重複；BR6.5 欄位對應；BR6.6 顯示結果。
- **畫面與錯誤**：BR7.1 訊息只依代碼；BR7.2 跳脫；BR7.3 預期失敗不回 500；BR7.4 token 與匯入內容不外流。

## 11. 給其他 Unit 的交接

- **U4**：`ListQuery` 已有 priority、status、source、untriaged 欄位，U1 不使用；U4 加入 overdue 與分頁，並沿用 BR3.4 的預設排序。
- **U7**：`VulnRegistry.create` 的輸入在 U1 接受任何 `SourceCode` 與 `TriState`，因為骨架同步要寫 `dependabot`＋`unknown`；表單只允許「手動」「AWS Security Agent」與「是／否」的限制放在 U7 的表單驗證，不放在登錄層。
- **U10**：`existsBySourceKey` 已在 U1（Q1），U10 直接沿用；BR6.5 的欄位對應（特別是 `affectedSystem = 套件名稱（manifest 路徑）`）由 U10 的 `DependabotConnector` 沿用或調整；刪除 `skeletonSync` 時保留 `securityAgentAccountUnset` 依 `AppSettings` 判斷的行為，不改回固定 false。
- **U14**：`no_token`、`sync_error` 的最小訊息已在 U1；按鈕停用與原因分類由 U14 補上。
