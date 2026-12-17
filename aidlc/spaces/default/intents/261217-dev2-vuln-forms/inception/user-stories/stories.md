# 使用者故事：新增與編輯漏洞表單（Issue #12）

故事編號沿用主線（`261214-vulntrack-build/inception/user-stories/stories.md`）的 US6.1、US6.2、US2.3；主線已有的驗收條件沿用原編號，本工作新增的接在後面編號 [Q1]。驗證錯誤與規則擋下一律回 HTTP 400，重新顯示表單、保留輸入並標出原因 [Q2]。

| 編號 | 故事 | 人物 | 優先級 | 相依 | 對應需求 |
|---|---|---|---|---|---|
| US6.1 | 手動新增漏洞 | 資安人員 | Must | `main` 既有的分級規則與詳細頁 | FR1、FR5.1、FR5.3、FR5.4 |
| US6.2 | 編輯漏洞 | 資安人員 | Must | US6.1（共用表單元件） | FR2、FR4、FR5.2～FR5.4、FR6 |
| US2.3 | 補齊與改回分級欄位 | 資安人員 | Must（AC2.3.5 為 Should） | US6.2（同一張編輯表單） | FR3、FR4.1 |

---

## US6.1 手動新增漏洞 — Must

身為**資安人員**，我想要手動新增掃描工具以外發現的漏洞，以便所有漏洞都在同一處管理。[FR1]

- **AC6.1.1** Given 填好標題、受影響系統、嚴重度 High、發現日期為今天，曝露與攻擊程式皆「是」 When 送出 `POST /vulns` Then 建立一筆來源「手動」、狀態「新發現」、優先級 P1、期限 = 發現日 + 3 天的漏洞，回應以 303 導向 `/vulns/<id>`。[FR1.2][requirements A3]
- **AC6.1.2** Given 開啟 `GET /vulns/new` Then 曝露與攻擊程式預設「否」、只有「是」「否」兩個選項（沒有「未判斷」），來源預設「手動」；手動新增的漏洞一定已分級。[FR1.1]
- **AC6.1.3** Given 標題、受影響系統或嚴重度空白（只含空白字元也算），或發現日期晚於今天、不是有效日期 When 送出 Then 不建立；回 HTTP 400，頁面上方有錯誤摘要、每個錯誤欄位旁有原因，已填內容全部保留。[FR1.4][FR5.4]
- **AC6.1.4** Given 處理人與來源連結空白 When 送出 Then 可以建立（兩者存成空值）。Given 來源連結有填但不是 `http://` 或 `https://` 開頭的有效網址（例如 `javascript:alert(1)`） When 送出 Then 不建立，回 400 並標出來源連結欄。[FR1.4]
- **AC6.1.5** 所有表單輸入在伺服器端以 zod 驗證；寫入只透過 Drizzle。Given 標題含 `<script>` When 建立後開啟詳細頁 Then 以純文字顯示。[NFR1]
- **AC6.1.6** Given 來源選「AWS Security Agent」、來源連結空白 When 送出 Then 建立來源為 `aws_security_agent` 的漏洞；依來源篩選時與同步匯入的同來源漏洞列在一起。[FR1.3]
- **AC6.1.7** Given 有人直接送出列舉以外的值（例如 `severity=extreme`、`exposure=maybe`、`source=dependabot`） When 送出 Then 不建立，回 400 並標出該欄。[FR1.3][R-03]
- **AC6.1.8** Given 文字超過上限（標題 200 字、受影響系統與處理人各 100 字、來源連結 2000 字） When 送出 Then 不建立，回 400 並標出該欄；前後空白去除後再判斷。[requirements A1、A2]
- **AC6.1.9** Given 任何頁面 Then 上方導覽列有「新增漏洞」連結到 `/vulns/new`；在新增頁時該連結標示為目前頁。[FR5.1]
- **AC6.1.10** 每個欄位有 `<label>`；錯誤欄位帶 `aria-invalid="true"`，並以 `aria-describedby` 連到原因文字；錯誤不只靠顏色表示。[FR5.3][NFR5]
- **INVEST**：獨立（只依賴 `main` 既有規則）；以 `app.request()` 測送出與 400。

## US6.2 編輯漏洞 — Must

身為**資安人員**，我想要編輯漏洞欄位並讓優先級與期限自動重算，以便情況改變時（例如發現已有公開攻擊程式）優先級立刻反映，開發人員看到的也是最新的期限。[FR2][FR6]

- **AC6.2.1** Given 一筆 High、P3 漏洞（曝露「否」、攻擊程式「否」） When 把曝露與攻擊程式都改成「是」並存檔 Then 變成 P1，期限 = 發現日 + 3 天（期限一律以發現日起算，不以編輯當天起算），回應以 303 導向詳細頁；狀態不變。[FR2.2][R-04]
- **AC6.2.2** Given 一筆已有嚴重度的漏洞 When 把嚴重度清空，或把標題、受影響系統清空後存檔 Then 不儲存，回 400，標出錯誤欄位並保留輸入；其餘欄位規則同 AC6.1.3、AC6.1.4、AC6.1.7、AC6.1.8。[FR2.3]
- **AC6.2.3** Given 開啟 `GET /vulns/<id>/edit` Then 表單預填目前的值，來源與來源連結以唯讀文字顯示。Given 有人直接 POST 帶 `source`、`sourceUrl` When 存檔 Then 這兩欄不變。[FR2.1][FR2.4]
- **AC6.2.4** Given 一筆「接受風險」漏洞 When 編輯後重算會變成 P1 Then 不儲存，回 400，頁面顯示「P1 漏洞不允許接受風險，請先重新開啟」並保留輸入。Given 編輯後仍是 P2～P4 Then 可以儲存，狀態仍為「接受風險」。[FR2.6][FR4.2][Q2]
- **AC6.2.5** Given 一筆「已關閉」漏洞 Then 詳細頁不顯示「編輯」按鈕；開啟 `/vulns/<id>/edit` 時顯示「已關閉的漏洞不能編輯」、不顯示表單。Given 直接 POST `/vulns/<id>` Then 回 400、顯示同一則訊息，資料不變。[FR2.5][Q2]
- **AC6.2.6** Given 不存在的漏洞編號 When 開啟 `/vulns/<id>/edit` 或 POST `/vulns/<id>` Then 回 404，顯示「找不到這筆漏洞」。[FR2.7]
- **AC6.2.7** Given 一筆未關閉的漏洞 Then 詳細頁在預留位置顯示「編輯」按鈕，連到 `/vulns/<id>/edit`。[FR5.2]
- **AC6.2.8** 編輯存檔前一律經 `checkEdit` 檢查，拒絕時資料庫完全不變（優先級、期限、各欄位與狀態都不變）；允許時一次寫入所有欄位與重算後的優先級、期限。[FR4.1][FR6.1][FR6.2]
- **AC6.2.9** 編輯不改動已開的 GitHub Issue 與 label，也不寫狀態變更紀錄。[R-02][requirements A6]
- **INVEST**：與 US2.3 共用表單；規則檢查集中在伺服器端；以 `app.request()` 測存檔、400、404。

## US2.3 補齊與改回分級欄位 — Must（AC2.3.5 為 Should）

身為**資安人員**，我想要在匯入的漏洞上補「是否對外曝露」「是否已有公開攻擊程式」（AWS Security Agent 的還要補嚴重度），必要時也能改回「未判斷」，以便系統替它排出正確的優先級。[FR3]

- **AC2.3.1** Given 一筆 Dependabot 匯入的待分級漏洞 When 把曝露與攻擊程式都選「是」或「否」並存檔 Then 不再是待分級，算出優先級與期限（以發現日起算）。[FR3.1][R-04]
- **AC2.3.2** Given 一筆 AWS Security Agent 匯入、嚴重度空白的漏洞 When 只補曝露與攻擊程式 Then 可以儲存但仍是待分級；When 嚴重度也補上 Then 算出優先級與期限。嚴重度原本空白的可以繼續空白，原本有值的不能清空。[FR3.1][FR3.3]
- **AC2.3.3** Given 只把其中一欄從「未判斷」改成「否」 When 存檔 Then 可以儲存但仍是待分級，頁面標出還缺哪一欄。[FR3.1]
- **AC2.3.4** 待分級漏洞的編輯表單中，曝露與攻擊程式有「未判斷」「是」「否」三個選項，以選項按鈕（radio）或下拉選單呈現，不用勾選框；三者文字不同、不只靠顏色區分。詳細頁的按鈕文字為「補齊分級」。[FR3.1][FR5.2]
- **AC2.3.5**（Should） Given 一筆已分級、狀態「新發現」或「處理中」的漏洞 When 把曝露或攻擊程式改回「未判斷」並存檔 Then 變回待分級（沒有優先級與期限），狀態不變，已開的 Issue 與 label 不變。Given 狀態為「已修復」或「接受風險」 When 改回「未判斷」 Then 不儲存，回 400，標出該欄並顯示原因，保留輸入。[FR3.2][FR4.1][R-02][Q2]
- **INVEST**：與 US6.2 共用表單，驗收重點是三態欄位與狀態限制；以 `app.request()` 加上不同來源、狀態的種子資料測試。

---

## 非功能需求的對應

- NFR1（輸入驗證與跳脫）：AC6.1.5、AC6.1.7。
- NFR2（錯誤回應碼）：AC6.1.3、AC6.2.4、AC6.2.5、AC6.2.6（400／404，任何表單錯誤不回 500）。
- NFR5（無障礙）：AC6.1.10、AC2.3.4。
- NFR3（不記錄敏感資料）、NFR4（可測試）、NFR6（繁中文字）、NFR7（CSP 相容）屬於橫切品質，在 NFR Requirements 階段細化。

## 來源

- 需求：`aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/requirements-analysis/requirements.md`（FR1～FR6、NFR1～NFR7、假設 A1～A6）與其審查意見 R-02、R-03、R-04。
- 主線故事：`aidlc/spaces/default/intents/261214-vulntrack-build/inception/user-stories/stories.md`（US6.1、US6.2、US2.3）。
- `aidlc/spaces/default/codekb/vulntrack/business-overview.md`、`component-inventory.md`（詳細頁預留按鈕位置、`VulnRegistry`、`StatusWorkflow`）。
- `aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/practices-discovery/team-practices.md`（Testing Posture：`app.request()`、記憶體 SQLite）。
- 本階段問題 [Q1]、[Q2]（`user-stories-questions.md`）。
