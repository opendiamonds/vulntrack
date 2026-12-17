# Units Generation 問題（Dev 2：分級與狀態規則）

## 拆分計畫

- **輸入**：`domain-design/components.md` 的兩個元件 `PriorityRules`（#6、#7）與 `StatusRules`（#8），`StatusRules` 依賴 `PriorityRules`（ADR-001）。協作元件 `VulnData`、`VulnWeb`、`GitHubSync` 屬於彥志與金泓，不在這份工作的 Unit 內。
- **團隊實務**：每項任務一條 `unit/<slug>` 分支、一個 PR；Construction 直接在這條分支上寫程式。
- **部署方式**：規則模組不單獨部署，以程式庫形式嵌在同一個 Hono 應用程式裡（`npm run dev`），Unit 種類為 `library`。
- **開工前提**：`unit/project-init` 與彥志的骨架 PR 合併後才開始（OQ5、OQ6）。

## Q1. [架構師] 這份工作要切成幾個 Unit（各一條分支、一個 PR）？

背景：Unit 就是 Construction 要分開設計、寫程式、測試的單位；依團隊實務，一個 Unit 對應一條 `unit/<slug>` 分支與一個 PR。

A. 兩個 Unit：`u1-priority-rules`（`PriorityRules`，Issue #6、#7）與 `u2-status-rules`（`StatusRules`，Issue #8），u2 依賴 u1。與元件一一對應，分支 `unit/priority-rules`、`unit/status-rules`。
B. 三個 Unit，一個 Issue 一個：#6 優先級與期限、#7 逾期、#8 狀態流程。PR 較小，但 #7 只有一個函式，且和 #6 的期限緊密相關。
C. 一個 Unit 包含 #6～#8。只開一個 PR，但違反兩個元件分開合併的設計（ADR-001）。
X. Other (please specify)

[Answer]: B

## Q2. [架構師] 第一個 Unit 怎麼當作「先確認可行」的檢查點？

背景：團隊規定先做一條從頭走到尾的最薄切片（skeleton），人確認後才做其他功能。專案層級的那條切片（列表頁＋同步）是彥志的骨架，是這份工作的開工前提。這份工作沒有畫面，第一個 Unit 是規則程式庫。

A. 專案骨架由彥志負責，不在這裡重做；這份工作的第一個 Unit 寫完後，以 `npm test && npx tsc --noEmit` 驗證，並讓骨架的列表頁實際呼叫 `PriorityRules` 顯示優先級（只在彥志同意時），你確認後才做第二個 Unit。
B. 第一個 Unit 只以 `npm test && npx tsc --noEmit` 驗證，你確認後才做第二個 Unit；不要求接到畫面上（接畫面是彥志的工作）。
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- 切成三個 Unit，一個 Issue 一個，全部是 `library`（Q1）：
  - `u1-priority-rules`（#6）：優先級與修補期限，分支 `unit/priority-rules`
  - `u2-overdue`（#7）：逾期判斷，依賴 u1，分支 `unit/overdue`
  - `u3-status-rules`（#8）：狀態變更驗證、紀錄內容、允許的下一步，依賴 u1，分支 `unit/status-rules`
  - `PriorityRules` 元件由 u1、u2 分別完成；u2 與 u3 之間沒有依賴
- 第一個 Unit（u1）是檢查點：`npm test && npx tsc --noEmit` 通過，並在彥志同意時讓骨架列表頁實際顯示 `PriorityRules` 算出的優先級；你確認後才做後面的 Unit。彥志不同意接畫面時，只以測試驗證（Q2）

- Looks correct
- Request changes

[Answer]: Looks correct
