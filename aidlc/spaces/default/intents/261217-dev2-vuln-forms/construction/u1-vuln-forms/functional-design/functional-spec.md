# 功能規格：u1-vuln-forms（Issue #12）

本 Unit（kind `ui`）實作 `stories.md` 的 US6.1（手動新增漏洞）、US6.2（編輯漏洞）、US2.3（補齊與改回分級欄位）。依 `unit-of-work.md`、`unit-of-work-story-map.md`、`requirements.md`、`components.md` 與 `contract-summary.md`（C2、C6、C7、C15）。本檔是流程與狀態轉換的依據；畫面元件與表單欄位細節見 `frontend-components.md`。

ui Unit 不另寫 `entities.md`、`rules.md`：本 Unit 不新增實體或欄位（Vulnerability 由 VulnRegistry 擁有，見 `components.md`），規則以下面的 FS 編號寫在本檔。

## 1. 使用的實體（唯讀參照）

```mermaid
erDiagram
  VULNERABILITY {
    integer id
    string title
    string affectedSystem
    string severity "critical|high|medium|low|null"
    string exposure "unknown|yes|no"
    string exploitAvailable "unknown|yes|no"
    date discoveredOn
    string assignee "nullable"
    string source "manual|dependabot|aws_security_agent"
    string sourceUrl "nullable"
    string status "new|in_progress|fixed|closed|risk_accepted"
    string priority "P1-P4|null"
    date dueDate "nullable"
  }
```

文字版：只有一個實體 Vulnerability；本 Unit 新增一筆、或更新其中 7 個可編輯欄位與重算的 `priority`、`dueDate`。

## 2. 規則（FS 編號）

| ID | 規則 | 來源 |
|---|---|---|
| FS1 | 表單文字欄位先去除前後空白再驗證；字數以 Unicode 字元計算；剛好上限通過 | A1、A2、AC6.1.8 |
| FS2 | 新增：標題 1～200、受影響系統 1～100、嚴重度四選一、曝露與攻擊程式只能「是／否」、發現日期為有效 `YYYY-MM-DD` 且不晚於今天、處理人 0～100（空白存 null）、來源只能 `manual` 或 `aws_security_agent`、來源連結 0～2000 且有填時須為 `http://` 或 `https://` 開頭的有效網址（空白存 null） | FR1.1～FR1.4、AC6.1.2～AC6.1.8 |
| FS3 | 編輯：同 FS2，但曝露與攻擊程式多「未判斷」；嚴重度可省略；忽略送來的 `source`、`sourceUrl` | FR2.1～FR2.4、AC6.2.3、AC2.3.4 |
| FS4 | 嚴重度原本有值而編輯時省略 → `required`（嚴重度欄）；原本空白可維持空白 | FR3.3、AC2.3.2、AC6.2.2 |
| FS5 | 已關閉的漏洞不能編輯：GET 編輯頁與 POST 都回 400、顯示「已關閉的漏洞不能編輯」，不驗證表單、不寫入 | FR2.5、AC6.2.5 |
| FS6 | 已修復或接受風險的漏洞，曝露或攻擊程式從「是／否」改回「未判斷」→ 拒絕並標出該欄；狀態為新發現或處理中則允許，變回待分級 | FR3.2、FR4.1、AC2.3.5 |
| FS7 | 接受風險的漏洞，編輯後重算為 P1 → 拒絕，訊息「P1 漏洞不允許接受風險，請先重新開啟」；P2～P4 允許，狀態不變 | FR2.6、FR4.2、AC6.2.4 |
| FS8 | 多個原因同時成立：已關閉時只報已關閉；否則欄位原因（嚴重度 → 發現日期）在前，再接「不可改回未判斷」、「接受風險變 P1」，全部列出 | ADR-004、契約 C7 步驟 6 |
| FS9 | 允許時一次寫入 7 個可編輯欄位與重算後的優先級、期限（期限一律以發現日起算）；拒絕時資料完全不變；不改狀態、來源、Issue 欄位，不寫狀態變更紀錄 | FR2.2、FR6.1、FR6.2、AC6.2.1、AC6.2.8、AC6.2.9 |
| FS10 | 新增的漏洞狀態為「新發現」，優先級與期限由分級規則算出（手動新增一定已分級） | FR1.2、AC6.1.1 |
| FS11 | 不存在或格式不對的編號：GET 編輯頁與 POST 都回既有 404 頁「找不到這筆漏洞」 | FR2.7、AC6.2.6 |
| FS12 | 成功一律 303 導向詳細頁並帶通知代碼：新增 `created`（「已新增漏洞」）、編輯 `updated`（「已儲存變更」）；導向網址為相對網址 | A3、契約 C2、C15 |
| FS13 | 任何驗證失敗或規則拒絕都回 400、重新顯示表單並保留全部輸入；不回 500 | NFR2、AC6.1.3 |
| FS14 | 所有輸出經預設跳脫；標題含 `<script>` 以純文字顯示 | NFR1、AC6.1.5 |

## 3. 流程

### W1 開啟新增頁（`GET /vulns/new`）

1. 取得今天。
2. 顯示 S4：所有文字空白、嚴重度未選、曝露與攻擊程式預設「否」、發現日期預設今天、來源預設「手動」；導覽列「新增漏洞」標為目前頁。回 200。

### W2 送出新增（`POST /vulns`）

1. 讀表單，依 FS1、FS2 驗證。
2. 驗證失敗 → 依 FS13 回 400，重新顯示 S4 與錯誤摘要（欄位由上到下），結束。
3. 呼叫 VulnRegistry 新增（今天由時鐘取得）。
4. 新增回傳原因（例如 `discovered_after_today`）→ 轉成欄位錯誤，依 FS13 回 400，結束。
5. 成功 → 依 FS12 導向 `vulns/<id>?notice=created`（相對於網站根目錄）。

### W3 開啟編輯頁（`GET /vulns/:id/edit`）

1. 解析編號；不合法 → FS11（404），結束。
2. 讀取漏洞；找不到 → FS11，結束。
3. 狀態為已關閉 → FS5：顯示 S3-closed（含關閉日期與回詳細頁連結），回 400，結束。
4. 顯示 S3，預填目前值；待分級時標題為「補齊分級：<標題>」，否則「編輯漏洞：<標題>」。回 200。

### W4 送出編輯（`POST /vulns/:id`）

1. 解析編號；不合法 → FS11，結束。
2. 讀取漏洞；找不到 → FS11，結束。
3. 已關閉 → FS5（400、S3-closed），結束。
4. 讀表單，依 FS1、FS3 驗證；失敗 → FS13（400，只列欄位錯誤），結束。
5. 呼叫 VulnRegistry 編輯（C7 的 8 個步驟，含 FS4、FS6、FS7、FS8、FS9）。
6. 回傳拒絕 → 把全部原因轉成錯誤摘要與欄位錯誤（FS8 順序），FS13，結束。
7. 成功 → 依 FS12 導向 `<id>?notice=updated`（相對於 `/vulns/`）。

已知限制：步驟 4 的欄位錯誤與步驟 6 的規則原因不會同時出現；兩者都成立時先看到欄位錯誤，改好再送出才看到規則原因（契約 C15）。

### W5 詳細頁（既有 `GET /vulns/:id`，只新增）

1. 網址帶 `notice=created`／`updated` → 顯示對應成功通知（`role="status"`）；其他值忽略。
2. 未關閉：已分級顯示「編輯」、待分級顯示「補齊分級」，連到編輯頁；已關閉不顯示按鈕（AC6.2.5、AC6.2.7、AC2.3.4）。
3. 待分級時沿用既有提示「這筆漏洞還沒分級：缺「…」」列出缺少的欄位（AC2.3.3），依目前資料計算，每次開頁都顯示。

## 4. 狀態轉換

本 Unit 不改漏洞狀態。分級狀態（已分級／待分級）隨編輯而變：

```mermaid
stateDiagram-v2
  待分級 --> 已分級: 嚴重度有值且曝露、攻擊程式皆為是或否
  已分級 --> 待分級: 曝露或攻擊程式改回未判斷（只限新發現、處理中）
  已分級 --> 已分級: 編輯後重新算出優先級與期限
  待分級 --> 待分級: 補了一部分欄位
```

文字版：待分級補齊後變已分級；已分級在「新發現」「處理中」時可改回待分級，在「已修復」「接受風險」時不行（FS6）；「已關閉」任何編輯都不行（FS5）。

## 5. 錯誤與訊息

| 情境 | HTTP | 畫面 | 原因代碼 |
|---|---|---|---|
| 欄位必填空白 | 400 | 欄位錯誤 | `required` |
| 格式、列舉、網址不合法 | 400 | 欄位錯誤 | `invalid_format` |
| 超過字數上限 | 400 | 欄位錯誤 | `out_of_range` |
| 發現日期晚於今天 | 400 | 欄位錯誤 | `discovered_after_today` |
| 嚴重度不可清空 | 400 | 欄位錯誤（嚴重度） | `required` |
| 改回未判斷 | 400 | 規則原因，連到該欄 | `cannot_revert_to_unknown` |
| 接受風險變 P1 | 400 | 規則原因，連到對外曝露 | `accepted_risk_edit_would_be_p1` |
| 已關閉 | 400 | S3-closed | `closed_locked` |
| 找不到 | 404 | 既有 404 頁 | `not_found` |
| 程式錯誤 | 500 | 既有錯誤頁 | （throw） |

各欄位與原因的繁中文字見 `frontend-components.md`。

## 6. 測試重點（test-after，每層完成就寫並執行）

- `checkEdit`：表格式，涵蓋 FS5～FS8 每條規則與組合。
- `update`：記憶體 SQLite，涵蓋 FS4、FS8、FS9、找不到、已關閉，以及 severity 省略回 `required`（契約審查 R-06）。
- 訊息：更新 `accepted_risk_edit_would_be_p1` 舊文字的既有斷言。
- 路由：`app.request()` 涵蓋 W1～W5 的每個 HTTP 結果、路由註冊順序（`/vulns/new` 不被當成詳細頁、編輯路由不被 404 接走）、跳脫、`aria-invalid`。
