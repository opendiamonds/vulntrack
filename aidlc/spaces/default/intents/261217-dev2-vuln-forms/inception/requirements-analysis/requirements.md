# 需求：新增與編輯漏洞表單（Issue #12）

## 意圖分析

- **目標**：資安人員能在 VulnTrack 裡手動登錄掃描工具以外的漏洞，並在情況改變時（例如發現已有公開攻擊程式）修改漏洞欄位，讓優先級與修補期限自動重算；匯入的待分級漏洞也能在同一張表單補齊分級欄位。[Issue #12][US6.1][US6.2][US2.3]
- **類型**：既有系統的功能增強（brownfield），單一應用、多個元件（路由、畫面、表單驗證、漏洞登錄、狀態規則）。
- **工作者**：彥煒（Dev 2），團隊分工第 9 項，GitHub Issue #12；相依的骨架（#4 詳細頁）與優先級規則（#6）已在 `main`。[docs/team-plan.md]
- **複雜度**：Standard。

## 功能需求

### FR1 新增漏洞（`GET /vulns/new`、`POST /vulns`）

- **FR1.1 新增表單**：系統提供新增表單，欄位為標題、受影響系統、嚴重度（Critical／High／Medium／Low）、是否對外曝露、是否已有公開攻擊程式、發現日期、處理人、來源、來源連結。[US6.1][主線 FR1.1]
  - Given 使用者開啟 `/vulns/new` Then 看到空白表單；曝露與攻擊程式預設「否」、只能選「是」或「否」（沒有「未判斷」）；來源預設「手動」。[AC6.1.2][AC6.1.6]
- **FR1.2 建立漏洞**：送出有效資料時，系統建立一筆狀態「新發現」的漏洞，依既有分級規則（`TriageRules`）算出優先級與修補期限，然後導向該漏洞的詳細頁。[AC6.1.1]
  - Given 填好標題、受影響系統、嚴重度 High、發現日期為今天、曝露與攻擊程式皆「是」 When 送出 Then 建立來源「手動」、狀態「新發現」、優先級 P1、期限 = 發現日 + 3 天的漏洞，回應導向 `/vulns/<id>`。
- **FR1.3 來源選擇**：來源只能選「手動」或「AWS Security Agent」，預設「手動」。[AC6.1.6]
  - Given 來源選「AWS Security Agent」、來源連結空白 When 送出 Then 建立來源為 `aws_security_agent` 的漏洞，依來源篩選時與同步匯入的同來源漏洞列在一起。
  - Given 有人直接送出來源 `dependabot` 或其他值 When 送出 Then 不建立，回 400 並標出來源欄。
- **FR1.4 新增驗證**：[AC6.1.3][AC6.1.4][AC6.1.5]
  - Given 標題、受影響系統或嚴重度空白（只含空白字元也算空白） When 送出 Then 不建立；回 HTTP 400，標出錯誤欄位與原因，頁面上方有錯誤摘要，已填內容全部保留。
  - Given 發現日期晚於今天，或不是有效日期 When 送出 Then 不建立；回 400，標出發現日期欄，保留輸入。
  - Given 來源連結有填但不是 `http://` 或 `https://` 開頭的有效網址（例如 `javascript:alert(1)`、`ftp://x`） When 送出 Then 不建立；回 400，標出來源連結欄，保留輸入。
  - Given 處理人與來源連結空白 When 送出 Then 可以建立（兩者選填，存成空值）。

### FR2 編輯漏洞（`GET /vulns/:id/edit`、`POST /vulns/:id`）

- **FR2.1 編輯表單**：系統提供編輯表單，預先填入目前的值；可編輯標題、受影響系統、嚴重度、曝露、攻擊程式、發現日期、處理人。來源與來源連結只顯示、不能編輯。[US6.2][AC6.2.3]
  - Given 一筆存在且未關閉的漏洞 When 開啟 `/vulns/<id>/edit` Then 顯示預填的表單，來源與來源連結以唯讀文字顯示。
- **FR2.2 存檔與重算**：送出有效資料時，系統更新漏洞，依分級規則重算優先級與修補期限並存下，然後導向詳細頁。狀態不因編輯而改變。[AC6.2.1][主線 ADR-008]
  - Given 一筆 High、P3 的漏洞（曝露「否」、攻擊程式「否」） When 把曝露與攻擊程式都改成「是」並存檔 Then 變成 P1，期限 = 發現日 + 3 天。
- **FR2.3 編輯驗證**：與 FR1.4 相同的欄位規則（必填、發現日期不晚於今天、處理人選填），不合格時不儲存、回 400、標出欄位、顯示錯誤摘要、保留輸入。[AC6.2.2]
  - Given 一筆已有嚴重度的漏洞 When 把嚴重度清空後存檔 Then 不儲存，回 400，標出嚴重度欄，保留輸入。
- **FR2.4 來源不可改**：送出的資料即使夾帶來源或來源連結，也一律忽略，不會改變這兩欄。[AC6.2.3]
  - Given 有人直接 POST 帶 `source=dependabot` 與新的 `sourceUrl` When 存檔 Then 漏洞的來源與來源連結不變。
- **FR2.5 已關閉不可編輯**：[AC6.2.5]
  - Given 一筆「已關閉」漏洞 Then 詳細頁不顯示「編輯」按鈕；開啟 `/vulns/<id>/edit` 時顯示「已關閉的漏洞不能編輯」，不顯示表單。
  - Given 直接對「已關閉」漏洞 POST `/vulns/<id>` Then 不儲存，回應拒絕並顯示同一則訊息，資料不變。
- **FR2.6 接受風險不可變成 P1**：[AC6.2.4]
  - Given 一筆「接受風險」漏洞 When 編輯後重算會變成 P1 Then 不儲存，頁面顯示「P1 漏洞不允許接受風險，請先重新開啟」，保留輸入。
  - Given 一筆「接受風險」漏洞 When 編輯後仍是 P2～P4 Then 可以儲存，狀態仍為「接受風險」。
- **FR2.7 不存在的漏洞**：Given 不存在的漏洞編號 When 開啟 `/vulns/<id>/edit` 或 POST `/vulns/<id>` Then 回 HTTP 404，顯示「找不到這筆漏洞」。[AC6.3.2]

### FR3 補齊與改回分級欄位（同一張編輯表單）

- **FR3.1 補齊分級**：待分級漏洞的編輯表單中，曝露與攻擊程式可選「未判斷」「是」「否」；三個值在畫面上明顯不同（不用勾選框）。[US2.3][AC2.3.4]
  - Given 一筆 Dependabot 匯入的待分級漏洞 When 把曝露與攻擊程式都選「是」或「否」並存檔 Then 不再是待分級，算出優先級與期限。[AC2.3.1]
  - Given 一筆 AWS Security Agent 匯入、嚴重度空白的漏洞 When 只補曝露與攻擊程式 Then 可以儲存但仍是待分級；When 嚴重度也補上 Then 算出優先級與期限。[AC2.3.2]
  - Given 只把其中一欄從「未判斷」改成「否」 When 存檔 Then 可以儲存但仍是待分級，頁面標出還缺哪一欄。[AC2.3.3]
- **FR3.2 改回「未判斷」**：[AC2.3.5][Q3]
  - Given 一筆已分級、狀態「新發現」或「處理中」的漏洞 When 把曝露或攻擊程式改回「未判斷」並存檔 Then 變回待分級（沒有優先級與期限），狀態不變。
  - Given 狀態為「已修復」或「接受風險」 When 把其中一欄改回「未判斷」 Then 不儲存，標出該欄並顯示原因，保留輸入。
- **FR3.3 嚴重度空白的規則**：嚴重度原本就空白（AWS Security Agent 匯入）的漏洞，編輯時嚴重度可以繼續空白；原本有值的不能清空（FR2.3）。[AC2.3.2][AC6.2.2]

### FR4 編輯規則檢查（`StatusWorkflow.checkEdit`）

- **FR4.1 檢查函式**：在狀態規則模組新增 `checkEdit`（主線契約 C6），輸入目前狀態、編輯後的優先級與曝露／攻擊程式，回傳允許或拒絕原因：已關閉 → `closed_locked`；接受風險且編輯後 P1 → `accepted_risk_edit_would_be_p1`；「已修復」「接受風險」改回「未判斷」 → `cannot_revert_to_unknown`（並標出欄位）。編輯存檔前一律先呼叫。[主線 contract-summary C6][Q3]
- **FR4.2 訊息**：每個拒絕原因對應繁中訊息；`accepted_risk_edit_would_be_p1` 的訊息改為「P1 漏洞不允許接受風險，請先重新開啟」（原為暫定文字）。[AC6.2.4]

### FR5 進入點與畫面

- **FR5.1 導覽列**：上方導覽列新增「新增漏洞」連結到 `/vulns/new`，在新增頁標示為目前頁。[Issue #12][Q2]
- **FR5.2 詳細頁按鈕**：詳細頁在預留位置顯示「編輯」按鈕（待分級時文字為「補齊分級」），連到 `/vulns/<id>/edit`；已關閉時不顯示（FR2.5）。[US2.3][Q2]
- **FR5.3 表單樣式**：表單欄位、錯誤欄位標示與錯誤摘要有對應樣式，錯誤不只靠顏色表示（有文字）。[Q2][corner-checklist 畫面]
- **FR5.4 錯誤摘要**：驗證失敗時頁面上方列出所有錯誤，每項連到對應欄位；每個錯誤欄位旁有原因文字。[Issue #12]

### FR6 漏洞登錄的更新（`VulnRegistry.update`）

- **FR6.1 更新方法**：在 `VulnRegistry` 新增 `update(id, input, today)`（主線契約 C7），輸入為新增欄位去掉來源與來源連結；只透過 Drizzle 寫入；每次寫入都用 `TriageRules` 重算優先級與期限；存檔前呼叫 `checkEdit`，拒絕時不寫入。既有方法不變。[主線 contract-summary C7][Q1]
- **FR6.2 回傳**：找不到回 `not_found`；規則拒絕回對應的 `StatusWorkflowReason`；成功回更新後的漏洞。

## 非功能需求

- **NFR1 輸入驗證與安全**：所有表單輸入以 zod 驗證（伺服器端，不依賴瀏覽器）；寫入只透過 Drizzle 參數化查詢；輸出經 Hono JSX 預設跳脫，標題含 `<script>` 時以純文字顯示。[NFR4（主線）][project.md Forbidden]
- **NFR2 錯誤回應**：驗證失敗回 HTTP 400、不存在回 404、規則拒絕回 400（或 409，於設計階段決定，二者擇一並一致）；任何表單錯誤都不回 500。
- **NFR3 不記錄敏感資料**：表單內容（標題、處理人等）不寫入 log。[project.md Forbidden]
- **NFR4 可測試**：每個路由以 `app.request()` 測試，使用獨立的記憶體 SQLite 與可注入的「今天」；`npm run check`（tsc、ESLint、Prettier、Vitest）全部通過，既有測試保持全綠。[team.md Testing Posture]
- **NFR5 無障礙**：每個欄位有 `<label>`；錯誤欄位帶 `aria-invalid` 並以 `aria-describedby` 連到原因文字；鍵盤可完成整個新增與編輯流程。[corner-checklist 畫面][team-plan #21]
- **NFR6 使用者文字**：畫面文字與錯誤訊息一律繁體中文；錯誤代碼與畫面訊息分開。[team.md Code Style]
- **NFR7 CSP 相容**：表單使用一般 HTML 表單送出，不需要額外的前端腳本；`form-action 'self'` 已允許。

## 限制

- 固定技術棧：Hono + Hono JSX、Drizzle + better-sqlite3、zod、Vitest；不用前端框架、不用 `any`、不用字串拼接 SQL。[project.md]
- 路由註冊順序：`/vulns/new` 必須註冊在詳細頁路由之前；`/vulns/:id/edit` 與 `POST /vulns/:id` 必須註冊在 404 路由之前。[codekb architecture.md]
- 檔案範圍：本工作的新檔案放在 `src/web/routes/`（表單路由與畫面）、`src/status/`（`checkEdit`）；依 Q1、Q2 另在 `src/contracts/registry.ts`、`src/contracts/statusWorkflow.ts`、`src/registry/`、`src/web/layout.tsx`、`src/web/routes/detail.tsx`、`public/style.css` 做只新增的改動，開 PR 前告知彥志。共用的 `Vuln` 型別不改。[team.md][evidence.md Q2]
- 匯入副檔名跟著所在資料夾的既有寫法（這些資料夾都不帶 `.js`）。[evidence.md Q1]
- 不另做骨架，直接接在 `main` 既有的骨架上。[evidence.md Q3]

## 假設

- **A1** 文字長度上限：標題 200 字、受影響系統與處理人各 100 字、來源連結 2000 字；超過時標出欄位。理由：與同步匯入的 200 字標題截斷一致（主線 AC1.2.4），其他值取一般表單的保守上限，可在設計階段調整。
- **A2** 前後空白一律去除後再驗證與儲存。理由：避免「只有空白」被當成有填。
- **A3** 新增成功與編輯成功都以 303 導向詳細頁（Post/Redirect/Get），重新整理不會重複送出。理由：避免連按兩次或重新整理造成重複建立（corner-checklist 雙重送出）。
- **A4** 本機單人使用，不處理多人同時編輯同一筆的衝突，最後存檔者為準。理由：專案只在本機執行（team.md Deployment）。
- **A5** 不需要登入或權限檢查。理由：本機單人工具，主線沒有帳號功能。
- **A6** 編輯不寫狀態變更紀錄（StatusChange）。理由：編輯不改狀態；狀態變更由 U6 的狀態流程負責。

## 範圍外

- 刪除漏洞。
- 漏洞的「說明」欄位（資料表沒有此欄）。
- 改狀態的表單（主線 U6）、開 GitHub Issue（#15）、總覽頁（團隊分工第 10 項）。
- 前端即時驗證（只做伺服器端驗證）。
- 更新 `team.md` 與 `docs/team-roles.md` 的過時內容（另向團隊／PO 提出）。

## 待解問題

- 規則拒絕（已關閉、接受風險變 P1、不可改回未判斷）回 400 或 409，於 Functional Design 決定。
- 新增 `update` 與畫面檔的小改動需在開 PR 前告知彥志（Q1、Q2）。

## Sources

- Initial description: 「可以依照dev2的工作，幫我繼續進行」 [desc]
- Workflow-selected scope: workshop [scope]
- GitHub Issue #12；`docs/team-plan.md` 第 9 項。
- 主線故事 `aidlc/spaces/default/intents/261214-vulntrack-build/inception/user-stories/stories.md`（US6.1、US6.2、US2.3、US6.3）；主線需求 `.../requirements-analysis/requirements.md`（FR1.1、FR1.2、NFR4）；主線契約 `.../contract-design/contract-summary.md`（C6、C7）。
- `aidlc/spaces/default/codekb/vulntrack/business-overview.md`、`architecture.md`、`code-structure.md`（路由註冊順序、`VulnRegistry` 缺 `update`、`checkEdit` 未實作、詳細頁預留按鈕位置）。
- `aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/practices-discovery/team-practices.md` 與 `evidence.md`（檔案範圍、測試方式、Q1～Q3）。
- 本階段問題 [Q1]、[Q2]、[Q3]（`requirements-analysis-questions.md`）。
