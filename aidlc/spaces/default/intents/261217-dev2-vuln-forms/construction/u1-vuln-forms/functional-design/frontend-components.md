# 前端元件：u1-vuln-forms

伺服器端渲染的 HTML，不寫前端 JavaScript（NFR7）。版面與元件依 `refined-mockups/mockups.md`、`interaction-spec.md`、`design-system-mapping.md`、`accessibility-checklist.md`；流程見 `functional-spec.md`。

## 元件階層

```
Layout（既有；導覽列新增「新增漏洞」）
├─ VulnFormPage（S4 新增／S3 編輯）
│   ├─ ErrorSummary（有錯誤時）
│   └─ VulnForm
│       ├─ TextField × 4（標題、受影響系統、處理人、來源連結〔只有新增〕）
│       ├─ RadioGroup × 3（嚴重度、對外曝露、已有公開攻擊程式）
│       ├─ DateField（發現日期）
│       ├─ RadioGroup 來源（只有新增）／ReadOnlySource（只有編輯）
│       └─ FormActions（取消、送出）
├─ ClosedNotice（S3-closed）
└─ 詳細頁（既有）新增：SuccessNotice、EditButton
```

## 元件說明

| 元件 | 輸入 | 行為 |
|---|---|---|
| VulnFormPage | 模式 `create`／`edit`、目前漏洞（編輯）、上次送出的值、錯誤清單、今天、請求路徑 | 組出頁面標題（「新增漏洞」／「編輯漏洞：<標題>」／「補齊分級：<標題>」），把錯誤分給摘要與欄位 |
| ErrorSummary | 錯誤清單（欄位、訊息、連結目標） | `role="alert"`；標題「有 N 個欄位需要修正」放在 `<h2 tabindex="-1" autofocus>`；每項「欄位名稱：原因」為頁內連結；已關閉不加連結 |
| VulnForm | 同上 | `method="post"`，`action` 由相對前綴組出；每個控制項有 `<label>`；錯誤欄位帶 `aria-invalid="true"`、`aria-describedby="<欄位>-error"`，radio 群組加在 `<fieldset>` |
| RadioGroup | 名稱、選項、選取值、錯誤 | `<fieldset>` + `<legend>`；嚴重度在編輯且原本空白時四個都不選取，並顯示說明「這筆漏洞還沒有嚴重度；選了之後就不能再清空」 |
| ReadOnlySource | 來源、來源連結 | 唯讀文字；來源連結空白時顯示「無」；不產生表單欄位 |
| ClosedNotice | 漏洞（含關閉日期） | 「已關閉的漏洞不能編輯」與回詳細頁連結；不顯示表單 |
| SuccessNotice | 通知代碼 | 只認 `created`、`updated`；`role="status"` |
| EditButton | 漏洞 | 未關閉時顯示；待分級「補齊分級」、其他「編輯」；`<a class="button">` 連到編輯頁 |

## 欄位與錯誤訊息

欄位 `id` 一律為 `field-<name>`，錯誤文字 `id` 為 `<name>-error`，前綴「✕」。

| 欄位 | name | required | invalid_format | out_of_range | 其他 |
|---|---|---|---|---|---|
| 標題 | `title` | 請填寫標題 | — | 標題最多 200 字 | — |
| 受影響系統 | `affectedSystem` | 請填寫受影響系統 | — | 受影響系統最多 100 字 | — |
| 嚴重度 | `severity` | 請選擇嚴重度 | 嚴重度的值不正確 | — | — |
| 對外曝露 | `exposure` | 請選擇是否對外曝露 | 對外曝露的值不正確 | — | 規則原因：已修復或接受風險的漏洞不能改回未判斷 |
| 已有公開攻擊程式 | `exploitAvailable` | 請選擇是否已有公開攻擊程式 | 已有公開攻擊程式的值不正確 | — | 同上 |
| 發現日期 | `discoveredOn` | 請填寫發現日期 | 請填寫有效的日期（YYYY-MM-DD） | — | `discovered_after_today`：不能晚於今天（<今天>） |
| 處理人 | `assignee` | — | — | 處理人最多 100 字 | — |
| 來源 | `source` | 請選擇來源 | 來源的值不正確 | — | — |
| 來源連結 | `sourceUrl` | — | 請填寫 http:// 或 https:// 開頭的網址 | 來源連結最多 2000 字 | — |

規則原因的摘要文字：

| 原因 | 摘要項目 | 連結目標 |
|---|---|---|
| `cannot_revert_to_unknown` | 「<欄位名稱>：已修復或接受風險的漏洞不能改回未判斷」，每個被改回的欄位一項 | 該欄位 |
| `accepted_risk_edit_would_be_p1` | 「優先級：P1 漏洞不允許接受風險，請先重新開啟」 | `#field-exposure` |
| `closed_locked` | 「已關閉的漏洞不能編輯」 | 無（S3-closed） |

## 互動流程

1. 使用者從導覽列「新增漏洞」或詳細頁「編輯」／「補齊分級」進入表單。
2. 送出 → 伺服器驗證 → 失敗時同一頁重新顯示，焦點落在錯誤摘要，輸入全部保留。
3. 成功 → 303 導向詳細頁，顯示成功通知；仍待分級時詳細頁另有缺少欄位的提示。
4. 取消：新增回列表，編輯回詳細頁（一般連結）。

## 樣式

只在 `public/style.css` 新增 `form-` 開頭的類別（`design-system-mapping.md`）；錯誤同時用 ✕ 與文字表示，不只靠顏色。

## 與畫面設計的差異

- 詳細頁的待分級提示沿用既有元件與文字「這筆漏洞還沒分級：缺「…」。補齊後系統會算出優先級與期限。」，不另做「仍待分級，尚缺：…」的第二個提示列；入口改由同一頁的「補齊分級」按鈕提供。既有提示已依目前資料列出缺少的欄位，滿足 AC2.3.3，也避免同一頁出現兩則意思相同的提示（refined-mockups 審查 R-06 已指出兩份文件的措辭不一）。
