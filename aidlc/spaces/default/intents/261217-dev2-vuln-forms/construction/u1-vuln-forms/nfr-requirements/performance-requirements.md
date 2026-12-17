# 效能、可測試、無障礙與文字需求：u1-vuln-forms

本機單人使用、資料量小（數百筆以內），不設吞吐量或延遲目標；以下為本 Unit 要守的非功能需求。依 `requirements.md`、`functional-spec.md`、`contract-summary.md` 與 codekb `technology-stack.md`。

## 效能

| ID | 需求 | 驗證方式 |
|---|---|---|
| NFR4.1 | 每次新增或編輯只做一次讀取與一次寫入（以主鍵），不掃描整張表 | 程式審查 |
| NFR4.2 | 頁面沒有額外的靜態資源或腳本；只新增 `public/style.css` 中的 `form-` 類別 | 程式審查 |

## 可測試

| ID | 需求 | 驗證方式 |
|---|---|---|
| NFR4.3 | 每條路由以 `app.request()` 測試，每個測試使用獨立的記憶體 SQLite 與固定的「今天」 | 測試結構 |
| NFR4.4 | `checkEdit` 以表格式測試涵蓋每條規則與組合；`update` 以記憶體 SQLite 測試 | 測試結構 |
| NFR4.5 | `npm run check`（tsc、ESLint、Prettier、Vitest）全部通過，既有測試全綠 | 執行驗證指令 |

## 無障礙

| ID | 需求 | 驗證方式 |
|---|---|---|
| NFR5.1 | 每個欄位有 `<label>`；radio 群組使用 `<fieldset>` 與 `<legend>` | 路由測試檢查 HTML |
| NFR5.2 | 錯誤欄位帶 `aria-invalid="true"` 與 `aria-describedby`；錯誤文字有「✕」與文字，不只靠顏色 | 路由測試（AC6.1.10） |
| NFR5.3 | 錯誤摘要 `role="alert"`，標題可取得焦點；成功通知 `role="status"` | 路由測試 |
| NFR5.4 | 整個新增與編輯流程只用鍵盤可以完成（一般表單元素與連結，不用自訂元件） | 人工操作檢查 |

## 使用者文字

| ID | 需求 | 驗證方式 |
|---|---|---|
| NFR6.1 | 畫面文字與錯誤訊息全部繁體中文；原因代碼（英文）與畫面訊息分開，訊息只在畫面層對照 | 程式審查、訊息測試 |
