# 交付規劃問題

這份工作只有一個 Unit（U1 `u1-vuln-forms`），所以交付順序幾乎已經決定：一個 Bolt（一次把一部分工作做到能實際執行為止的建造回合）就包含 U1，在 `unit/vuln-forms` 分支上依序完成，不需要評分模型、平行建造或骨架（主線骨架已合併）。下列已依現有決定填好，只有 Q1 需要你決定。

- 先做什麼：只有一個 Bolt；Bolt 內先做風險最高的規則與資料層（`checkEdit`、`update`），再做畫面。
- 評分模型：不用（只有一個 Bolt）。
- Bolt 大小：一個 Bolt = 一個 Unit = 一個 PR（team.md）。
- 平行：不平行，逐步完成（Construction Execution: serial）。
- 誰來建：你（彥煒）搭配 AI 開發代理；PR 由 QA（D.C）審查測試、彥志審查共用檔改動。

## Q1. 共用檔的改動什麼時候告訴彥志

這份工作要在彥志負責的共用檔只新增內容：`src/contracts/registry.ts`、`statusWorkflow.ts`、`notices.ts`、`src/registry/`、`src/web/layout.tsx`、`src/web/routes/detail.tsx`、`public/style.css`、`src/app.ts` 路由註冊。這是唯一的外部依賴。

A. 寫完程式、開 PR 時在說明列出共用檔清單與三項契約差異，請彥志審查；他要求改動就在同一個 PR 修（建議：都是只新增，不阻擋開工）
B. 開始寫程式前先傳訊息給彥志確認，等他回覆才動共用檔
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- 一個 Bolt `bolt-1`，只含 U1 `u1-vuln-forms`，在 `unit/vuln-forms` 分支上逐步完成，一個 PR（`Closes #12`），不平行、不做骨架、不用評分模型。
- Bolt 內先做風險最高的規則與資料層（`checkEdit`、`update`、通知代碼），再做表單、路由與入口。
- 由你（彥煒）搭配 AI 開發代理建造；PR 由 D.C 審查測試。
- 唯一的外部依賴是彥志的共用檔：開 PR 時在說明列出共用檔清單與三項契約差異請他審查，要求的修改在同一個 PR 處理（Q1 = A），不阻擋開工。
- 完成標準：`npm run check` 全部通過，再由你在本機開頁面走過新增、編輯、補齊分級與已關閉的情境。

- Looks correct
- Request changes

[Answer]: Looks correct
