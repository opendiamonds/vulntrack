# Unit 拆分問題

這份工作是 team-plan 任務 9（GitHub Issue #12），依團隊做法是一條分支 `unit/vuln-forms`、一個 PR。部署方式固定（嵌在同一個 Hono 應用程式、本機 `npm run dev`），骨架已由主線完成並合併，這份工作不另做骨架。只有拆分粒度需要你決定。

## Q1. 要拆成幾個 Unit

元件設計的改動分兩層：規則與資料層（`StatusWorkflow.checkEdit`、`VulnRegistry.update`、`notices.ts` 新代碼）和畫面層（新增／編輯表單、路由、導覽列、詳細頁按鈕與通知）。畫面層依賴規則與資料層。

A. 一個 Unit `u1-vuln-forms`（kind `ui`）：全部在同一個 Unit 內完成，先寫規則與資料層並測試，再做畫面與路由測試；對應一個 PR（建議：與 Issue #12 一對一，最單純）
B. 兩個 Unit：`u1-edit-rules`（kind `library`：checkEdit、update、通知代碼）→ `u2-vuln-forms`（kind `ui`：表單、路由、入口），仍在同一條分支、同一個 PR，只是多一個檢查點
C. 三個 Unit：規則（checkEdit）、資料（update）、畫面分開
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- 只拆一個 Unit：`u1-vuln-forms`（U1，kind `ui`，複雜度 M，embedded 在同一個 Hono 應用程式），對應 Issue #12、分支 `unit/vuln-forms`、一個 PR。
- Unit 內順序：先做規則與資料層（`checkEdit`、`update`、`notices.ts` 的 `created`／`updated`）並測試，再做表單、路由、導覽列、詳細頁按鈕與通知，並以 `app.request()` 測試。
- 沒有 Unit 間相依（`depends_on: []`）；不另做骨架（主線骨架已合併）。
- US6.1、US6.2、US2.3 全部由 U1 實作。

- Looks correct
- Request changes

[Answer]: Looks correct
