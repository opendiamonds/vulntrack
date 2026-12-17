# VulnTrack Unit 定義（Units Generation）

> 依據：`components.md`（15 個元件與共同約定）、`decisions.md`（ADR-001～ADR-008）、`requirements.md`、`stories.md`、`mockups.md`、`interaction-spec.md`、`docs/team-plan.md`（Issue #1～#26），以及 `units-generation-questions.md` Q1～Q7 的回答。
> 切分方式：一張 Issue 一個 Unit（Q1）；例外合併：骨架涵蓋 #1、#2、#6（Q6、Q7），plugin 實驗功能涵蓋 #25、#26（Q5）。PO 與 QA 的 Issue（#18～#24）不是 Unit。
> 本文件只描述每個 Unit 是什麼、負責什麼；Unit 之間的依賴見 `unit-of-work-dependency.md`。先做哪個、為什麼，由 Delivery Planning 決定。

## 部署方式（全部 Unit 共通）

整個 VulnTrack 是一個在本機執行的 Node.js 程式（`npm run dev`，監聽 `127.0.0.1:3000`），不拆成多個服務、不部署（`team.md` Deployment）。U1 建立這個程式本身（standalone）；其他 Unit 都是加進同一個程式、同一個 Hono app 的程式碼（embedded），各自一條分支、一個 PR 合併進 `main`。

## Unit 總表

| Unit ID | Directory | 名稱 | Issue | Dev | kind | 複雜度 | 部署方式 |
|---------|-----------|------|-------|-----|------|--------|----------|
| U1 | `u1-walking-skeleton` | 骨架（端到端最薄切片） | #1、#2、#6 | Dev 1（#6 由 Dev 2 在同一分支寫） | service | L | standalone |
| U2 | `u2-shared-layout` | 共同版面與樣式 | #3 | Dev 1 | ui | S | embedded |
| U3 | `u3-detail-and-404` | 漏洞詳細頁與 404 | #4 | Dev 1 | ui | S | embedded |
| U4 | `u4-list-filter-sort-page` | 列表篩選、排序、分頁 | #5 | Dev 1 | ui | M | embedded |
| U5 | `u5-overdue` | 逾期判斷 | #7 | Dev 2 | library | S | embedded |
| U6 | `u6-status-workflow` | 狀態流程與狀態變更紀錄 | #8 | Dev 2 | ui | M | embedded |
| U7 | `u7-vuln-forms` | 新增與編輯表單 | #9 | Dev 2 | ui | M | embedded |
| U8 | `u8-overview` | 總覽 | #10 | Dev 2 | ui | M | embedded |
| U9 | `u9-octokit-client` | 真實 Octokit GitHub client | #11 | Dev 3 | library | M | embedded |
| U10 | `u10-dependabot-import` | Dependabot 匯入與去重 | #12 | Dev 3 | library | M | embedded |
| U11 | `u11-security-agent-comments` | AWS Security Agent 審查意見匯入 | #13 | Dev 3 | library | S | embedded |
| U12 | `u12-fixed-writeback` | PR 合併關閉 Issue 時回寫已修復 | #14 | Dev 3 | library | M | embedded |
| U13 | `u13-issue-launcher` | 一鍵開 GitHub Issue | #15 | Dev 3 | ui | M | embedded |
| U14 | `u14-sync-error-handling` | 沒有 token、GitHub 錯誤分類、同步全有或全無 | #16 | Dev 3 | library | M | embedded |
| U15 | `u15-source-extensibility` | 來源清單可擴充 | #17 | Dev 3 | library | S | embedded |
| U16 | `u16-security-agent-plugin` | 平台觸發 AWS Security Agent 審查（實驗功能） | #25、#26 | Dev 3（#25 與 PO 一起） | library | L | embedded |

kind 說明：`service` 是可執行的程式本身；`ui` 是畫面與路由；`library` 是沒有自己執行入口的程式碼（規則、連接器、同步邏輯），由畫面或同步路由呼叫。

## 各 Unit 說明

### U1 `u1-walking-skeleton` — 骨架（#1、#2、#6）

- **說明**：從頭走到尾的最薄端到端切片（`team.md` Walking Skeleton）。合併後，`npm run dev` 能開出一頁繁體中文漏洞列表，按「同步 GitHub」能經假 client 匯入一筆待分級漏洞。
- **負責**：
  - 專案初始化（#1）：npm、TypeScript strict、Vitest、ESLint、Prettier、`.nvmrc`、`.env.example`、`.gitignore`。已在 `unit/project-init` 分支完成（commit 68eb3df），併入本 Unit（Q7）。
  - Hono 伺服器（`@hono/node-server`，只聽 `127.0.0.1`，NFR6）與 `WebUI` 的 app 本身：路由註冊處、最小版面（之後由 U2 補齊）。最小版面含一個最小的訊息區：依網址的 `notice` 代碼顯示預先寫好的中文訊息，骨架只需要同步成功的代碼；完整的 `NoticeBanner` 樣式與狀態由 U2 補齊，其他 Unit 自己的訊息代碼由各 Unit 加進代碼表（`interaction-spec.md` 結果訊息代碼表）。
  - 共用列舉（R-06 定案）：`Priority`（P1～P4）、`VulnStatus`（狀態值）、來源代碼的型別定義在 U1，資料表的欄位用它們；狀態之間能不能轉換的規則不在 U1（U6）。
  - `VulnRegistry` 的資料表（Drizzle + better-sqlite3，`data/app.db`，啟動時建表）、新增與列表查詢（預設依優先級、再依期限排序）。
  - `SeedData`：表格是空的時寫入種子資料，涵蓋 P1～P4（US6.4、FR7.1）。
  - `TriageRules` 的優先級與修補期限（#6，Dev 2 在骨架分支上寫，含表格式測試；Q2、Q6）。逾期判斷不在本 Unit（U5）。
  - `SourceCatalog` 的最小來源清單（手動、Dependabot、AWS Security Agent）。
  - `AppSettings` 的最小版本：讀 `.env`、可注入「今天」。
  - `GitHubGateway` 的 `GitHubClient` 介面與假 client（`components.md` 共同約定）；**不含**真實 Octokit（U9）。
  - S1 列表的基本畫面與「同步 GitHub」按鈕：`POST /sync` 直接呼叫假 client，寫入一筆待分級漏洞（Q3 B）。`VulnImport`、`GitHubSync` 不在本 Unit。
  - 至少一個走過 `app.request()` 的測試。
- **實作備註**：資料表欄位、`Vulnerability` 型別、`GitHubClient` 介面、路由註冊方式都是其他 Unit 的共同基礎，依 `components.md`「共同約定」定義；改動要通知所有 Dev。驗證指令 `npm test && npx tsc --noEmit`，再由人開頁面確認（`team.md`）。

### U2 `u2-shared-layout` — 共同版面與樣式（#3）

- **說明**：所有頁面共用的版面與 `public/style.css`。
- **負責**：mockups「共同版面」、`SiteNav`、`NoticeBanner`（依 `notice` 代碼顯示預先寫好的中文訊息）、`PriorityBadge`、`Button`、響應式規則總表（含 S1-f 窄螢幕 < 768px）、無障礙要求（對比、焦點、鍵盤）。
- **實作備註**：只改版面元件與 CSS，不改各頁的資料；Hono JSX 預設跳脫，不使用原始 HTML 輸出（NFR4）。

### U3 `u3-detail-and-404` — 漏洞詳細頁與 404（#4）

- **說明**：S2 漏洞詳細頁與 S6 找不到漏洞。
- **負責**：`GET /vulns/:id`；`VulnRegistry` 依 id 取一筆；S2-a 一般顯示、S2-d 待分級顯示、S2-e 已關閉顯示；不存在的 id 回 HTTP 404 與 S6（US6.3）。詳細頁上預留「變更狀態」（U6）與「開 GitHub Issue」（U13）區塊的位置。
- **實作備註**：匯入的文字一律純文字顯示（NFR4）。

### U4 `u4-list-filter-sort-page` — 列表篩選、排序、分頁（#5）

- **說明**：S1 列表的完整功能。
- **負責**：`FilterForm`（含逾期篩選）、`VulnTable` 完整欄位與排序、`Pagination`（每頁 50 筆）、S1-e 沒有符合條件的漏洞；`VulnRegistry` 列表查詢的篩選、排序、分頁條件（US5.1）。1,000 筆時 1 秒內回應（NFR10）。
- **實作備註**：逾期篩選要用 U5 的逾期判斷（R-02 的逾期篩選歸屬在此定案：條件由 U4 組、判斷由 U5 提供）。網址參數只放固定代碼與數字（NFR4）。

### U5 `u5-overdue` — 逾期判斷（#7）

- **說明**：`TriageRules` 的逾期判斷，以注入的「今天」計算（ADR-008，逾期不存）。
- **負責**：逾期判斷純函式與表格式測試（P1 第 3 天不逾期、第 4 天逾期、已關閉不逾期，NFR1）；`OverdueTag`，並把它放進 U1 的列表與 U3 的詳細頁（US2.4）。因為要改 U3 的詳細頁，U5 依賴 U3。
- **實作備註**：不依來源分支（NFR7）。

### U6 `u6-status-workflow` — 狀態流程與狀態變更紀錄（#8）

- **說明**：`StatusWorkflow` 規則與改狀態的畫面。
- **負責**：`StatusWorkflow`（允許或拒絕原因代碼；P1 不可接受風險、新發現不能直接關閉、接受風險可重新開啟，ADR-001）；`VulnRegistry` 改狀態並在同一交易寫入 `StatusChange`（ADR-002）；`StatusChangeForm` 與 S2-b、`POST /vulns/:id/status`、詳細頁的狀態變更紀錄（US4.1、US4.3～US4.6）。
- **實作備註**：之後 U12 回寫「已修復」也必須經過這裡的規則。

### U7 `u7-vuln-forms` — 新增與編輯表單（#9）

- **說明**：S3 編輯、S4 新增。
- **負責**：`GET /vulns/new`、`POST /vulns`、`GET /vulns/:id/edit`、`POST /vulns/:id`；zod 驗證、`TriStateField`、`FormField`／`ErrorSummary`、驗證失敗回 400 並保留全部輸入；新增時來源可選「手動」或「AWS Security Agent」（AC6.1.6）；補齊待分級漏洞的分級欄位（US2.3、US6.1、US6.2）。
- **實作備註**：編輯後重算優先級與期限（ADR-008）；編輯前呼叫 U6 `StatusWorkflow` 的「檢查編輯」（已關閉不能編輯、接受風險的漏洞編輯後變 P1 會被拒，AC6.2.4、AC6.2.5、AC2.3.5），所以 U7 依賴 U6。

### U8 `u8-overview` — 總覽（#10）

- **說明**：`OverviewStats` 計算與 S5 總覽頁。
- **負責**：`OverviewStats`（各優先級與狀態數量、逾期數、平均修補天數等），`StatCard`、`GET /overview`（US5.2）；在 `VulnRegistry` 加入總覽需要的唯讀查詢（列出統計用的漏洞與已關閉的狀態變更紀錄）；1,000 筆時 1 秒內（NFR10）。
- **實作備註**：計算不經 HTTP 也能測（ADR-007）；不依來源分支（NFR7）。已知限制（R-07）：總覽數字連到套好篩選的列表網址（`overdue=1`、優先級），篩選本身由 U4 提供；U8 不依賴 U4，驗收只驗連結網址是否正確，不驗連過去的列表內容。

### U9 `u9-octokit-client` — 真實 Octokit GitHub client（#11）

- **說明**：`GitHubClient` 介面的真實實作（介面與假 client 已在 U1）。
- **負責**：以 `@octokit/rest` 實作介面的各操作（取 Dependabot 警示所有分頁、取 PR 審查意見所有分頁、查 Issue 是否被已合併 PR 關閉、建立 Issue）；每次呼叫逾時 10 秒（NFR5）；把 HTTP 錯誤轉成 `components.md` 共同約定中的錯誤分類。
- **實作備註**：token 只從 `.env` 讀，不出現在錯誤訊息或 log（NFR3、NFR9）；測試不呼叫真正的 GitHub。

### U10 `u10-dependabot-import` — Dependabot 匯入與去重（#12）

- **說明**：第一條真正的匯入路線。
- **負責**：`DependabotConnector`（只匯入開啟的警示，轉成匯入候選）、`VulnImport`（依來源鍵去重、建立待分級漏洞、整批一個交易）、`GitHubSync`（Dependabot 路線，一開始就用「先全部取回、再一次寫入」的結構，ADR-004）；在 `VulnRegistry` 加入「依來源鍵查是否已存在」與「在一個交易中執行一批寫入」；把 U1 `POST /sync` 直接呼叫假 client 的寫法換成 `GitHubSync`（US1.1、US1.2、US1.4）。
- **實作備註**：同步兩次不重複（NFR1）；匯入文字當成不受信任資料，不寫進 log（ADR-003）；取回失敗時不寫入任何資料，並以測試守住。

### U11 `u11-security-agent-comments` — AWS Security Agent 審查意見匯入（#13）

- **說明**：第二個來源連接器。
- **負責**：`SecurityAgentCommentConnector`（依設定的帳號名稱辨識 PR 審查意見，帳號名稱先用佔位值，正式值由 Issue #23 填入）、加入 `GitHubSync`（US1.3）。
- **實作備註**：共用 U10 的 `VulnImport` 去重；取回審查意見的步驟放在「全部取回」階段，並加一個測試：這一步失敗時不寫入任何資料（R-05）。

### U12 `u12-fixed-writeback` — PR 合併關閉 Issue 時回寫已修復（#14）

- **說明**：同步時把「Issue 被已合併 PR 關閉」的漏洞改成已修復。
- **負責**：`GitHubSync` 查已關聯 Issue 的關閉原因；在 `VulnRegistry` 加入「列出已關聯 Issue 且狀態為新發現或處理中的漏洞」與「同步回寫已修復」（經 `StatusWorkflow` 並留紀錄）；Issue 手動關閉時狀態不變（US4.2、NFR1）。
- **實作備註**：先全部取回、再一次寫入（ADR-004），並加一個測試：查 Issue 的步驟失敗時不寫入任何資料（R-05）；寫入時再確認一次狀態（Domain Design R-04）。

### U13 `u13-issue-launcher` — 一鍵開 GitHub Issue（#15）

- **說明**：詳細頁上的「開 GitHub Issue」。
- **負責**：`IssueLauncher`（前提檢查、P1～P4 label、呼叫 GitHub、記憶體中的「建立中」鎖）、S2-c 開 Issue 區塊的各種狀態、`POST /vulns/:id/issue`、經 `VulnRegistry` 存回 Issue 編號與網址；已有 Issue 不重開（US3.1、US3.2、ADR-005）。
- **實作備註**：Issue 內容只含標題、說明、期限、本機連結，不含 token（ADR-005）。「狀態不允許開 Issue」（FR5.2、FR5.3）的判斷用 U6 的 `StatusWorkflow`，所以 U13 依賴 U6，與 team-plan #15 依賴 #8 一致。

### U14 `u14-sync-error-handling` — 沒有 token、GitHub 錯誤分類、同步全有或全無（#16）

- **說明**：錯誤處理的完整版本。
- **負責**：`AppSettings` 判斷是否有 token，沒有時停用同步與開 Issue 按鈕、其他功能照常（US7.1、S1-d）；同步失敗依錯誤分類顯示中文原因、任何一步失敗都不寫入（US7.2、S1-c、ADR-004）；開 Issue 失敗的原因顯示（US7.3）；GitHub 錯誤不回 500（NFR1）。
- **實作備註**：畫面只顯示分類後的原因，不顯示 token（NFR3）。全有或全無的分工（R-05）：U10 建立「先全部取回、再一次寫入」的結構，U11、U12 各自用測試守住自己那一步失敗時不寫入；U14 補上錯誤分類與畫面，並以一個整體測試涵蓋開發 U14 時 `main` 上已有的所有同步步驟。

### U15 `u15-source-extensibility` — 來源清單可擴充（#17）

- **說明**：證明加來源不用改規則。
- **負責**：`SourceCatalog` 的擴充方式；測試中加入一個額外的假來源，分級、期限、逾期、狀態流程、總覽的測試不需修改即通過（US1.5、NFR7）。
- **實作備註**：不加正式的新來源（CodeMender 是之後的事）。

### U16 `u16-security-agent-plugin` — 平台觸發 AWS Security Agent 審查（#25、#26）

- **說明**：實驗功能，預設關閉（US1.6）。
- **負責**：
  - 先做技術驗證（#25，OQ4）：Claude Code 非互動模式能否跑完 plugin 審查、輸出能否解析；setup 由 PO 事先在 Claude Code 中手動完成。這是本 Unit 進 Functional Design 前的第一件事。
  - 驗證通過才做實作（#26）：`SecurityAgentReview`（runner 介面與假 runner、背景執行、同時只能一個、進行中狀態只在記憶體，ADR-006）、zod 驗證輸出、經 `VulnImport` 去重匯入；S1-a2 按鈕與 `POST /security-agent/run`。
- **實作備註**：安全限制 A17 全部在本 Unit 內（子程序參數固定、只審查設定的目錄、限制可用工具、log 不寫 finding 內容）。驗證失敗就改用手動登錄備案（AC6.1.6，由 U7 提供），本 Unit 標為不做（Q5）。

## 元件與 Unit 的對照

| 元件 | 建立與擴充它的 Unit |
|------|---------------------|
| AppSettings | U1（最小）、U14（token 判斷） |
| SourceCatalog | U1（最小清單）、U15（擴充方式） |
| TriageRules | U1（優先級、期限）、U5（逾期） |
| StatusWorkflow | U6 |
| VulnRegistry | U1（資料表、共用列舉、新增、列表）、U3（取一筆）、U4（篩選排序分頁）、U6（改狀態、紀錄）、U7（新增與編輯）、U8（總覽唯讀查詢）、U10（依來源鍵查重、交易內批次寫入）、U12（列出已關聯 Issue 的未關閉漏洞、回寫已修復）、U13（存 Issue 連結） |
| VulnImport | U10 |
| GitHubGateway | U1（介面、假 client）、U9（Octokit） |
| DependabotConnector | U10 |
| SecurityAgentCommentConnector | U11 |
| GitHubSync | U10（Dependabot）、U11（留言）、U12（回寫）、U14（錯誤與全有或全無） |
| IssueLauncher | U13 |
| SecurityAgentReview | U16 |
| OverviewStats | U8 |
| SeedData | U1 |
| WebUI | U1（app、列表、同步）、U2（版面）、U3（詳細、404）、U4（列表完整）、U6（改狀態）、U7（表單）、U8（總覽）、U13（開 Issue）、U14（錯誤畫面）、U16（審查按鈕） |
