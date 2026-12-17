# 效能、可測試、無障礙與文字設計：u1-vuln-forms

對應 `performance-requirements.md`（NFR4.1～NFR6.1）與 `tech-stack-decisions.md`；流程見 `functional-spec.md`，介面見 `contract-summary.md`。

## 效能（NFR4.1、NFR4.2）

- 新增：一次插入。編輯：一次以主鍵讀取（`getById`，路由用來判斷已關閉與重新顯示）與 `update` 內一次以主鍵讀取、一次以主鍵更新。資料量小，不需快取或分頁。
- 不新增靜態資源；樣式只在 `public/style.css` 加 `form-` 類別。

## 可測試（NFR4.3～NFR4.5）

- `checkEdit` 是純函式，以 `it.each` 表格式測試；「今天」與 ID 不參與。
- `update` 透過 `test/helpers/createTestDb.ts` 的記憶體 SQLite 測試，種入不同狀態與分級的漏洞。
- 路由透過 `test/helpers/createTestApp.ts` 建立 app，注入固定的 `clock.today()`，以 `app.request()` 送出 `application/x-www-form-urlencoded` 本文。
- 測試檔一檔對一模組：`test/status/checkEdit.test.ts`、`test/registry/vulnRegistryUpdate.test.ts`、`test/web/vulnForm.test.ts`（必要時拆分）。
- 驗證指令 `npm run check`。

## 無障礙（NFR5.1～NFR5.4）

- 欄位 `id="field-<name>"` 與 `<label for>` 對應；radio 群組 `<fieldset>` + `<legend>`，錯誤的 `aria-invalid`、`aria-describedby` 加在 `<fieldset>`。
- 錯誤文字 `id="<name>-error"`，內容以「✕」開頭加文字。
- 錯誤摘要 `role="alert"`，標題 `<h2 tabindex="-1" autofocus>`；成功通知 `role="status"`。
- 只用原生表單元素與 `<a>`，鍵盤 Tab 順序即文件順序。

## 使用者文字（NFR6.1）

- 原因代碼 → 繁中訊息的對照集中在畫面層的一個訊息模組（欄位錯誤）與既有 `statusWorkflowMessages.ts`（規則原因）；登錄與規則層只回代碼。
