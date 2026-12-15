# Bolt 計畫（Dev 2：分級與狀態規則）

> **Bolt** 是一次建置：把一部分工作從設計做到可執行的程式，結束時要跑得起來。依團隊實務，一個 Bolt 是一條 `unit/<slug>` 分支、一個 PR，在 GitHub 上以 squash 合併，`main` 上留下一個以 Bolt slug 命名的提交。[team-practices Way of Working]
> 來源：`delivery-planning-questions.md` Q1～Q3；`requirements.md`（FR2、FR3、NFR1、NFR2）；`components.md`（PriorityRules、StatusRules）；`unit-of-work.md` 與 `unit-of-work-dependency.md`；`contract-summary.md`；`team-practices.md`。

## 全部 Bolt 的共同前提

- **開工關卡**：以下都完成才開始寫程式（Q2）。
  - `unit/project-init` 與彥志的骨架 PR 已合併進 `main`。
  - 共用型別 `Vuln`、`StatusChange` 的欄位名稱與值的表示方式（OQ5）已定案。
  - 共用型別所在的檔案（OQ-C1）已定案。
  - 尚未定案時，只先做各 Unit 的 Functional Design。
- **分支**：每個 Bolt 都從當時最新的 `main` 開分支。
- **合併前**：
  - 本機的 `npm test` 全綠、`npx tsc --noEmit` 沒有錯誤，Prettier 與 ESLint 都通過。
  - 開 PR 前，先請會用到這個 Bolt 的組員看過函式簽名與錯誤代碼（見風險 R1）。

## Bolt 1 — `priority-rules`（U1 u1-priority-rules，Issue #6）🦴 檢查點

- **Units**：U1。
- **Walking skeleton 標記**：是。Walking skeleton 指先打通一條最薄、從頭到尾都能跑的流程。
  - 專案層級的端到端切片是彥志的骨架，這裡不重做。
  - 這個 Bolt 是這份工作的第一個切片，證明規則模組可以被骨架實際呼叫。
- **分支**：`unit/priority-rules`。
- **完成定義**：
  - `classify`（16 種組合、待分級與缺值欄位）、`computeDueDate`（四級天數、跨月、跨年、閏年、非法日期）、`remediationDays` 與共用結果型別 `RuleResult`，全部從 `src/domain/index.ts` 匯出。
  - 16 列的表格式測試，加上 `vision.md` §5 中屬於這個 Unit 的必測案例，全部通過。
  - `src/domain/` 只用 `import type` 取用共用型別，不讀系統時鐘。
  - 驗證指令 `npm test && npx tsc --noEmit` 通過。
- **信心假設**：規則模組能依契約 C1、C2 被骨架實際呼叫，彥志不必改寫規則。共用型別的欄位表示方式（OQ5）也足以表達「未判斷」與待分級。
- **預期展示**：
  - `npm test` 顯示 16 列對照表全部通過。
  - 彥志同意的話，開啟 `http://127.0.0.1:3000`，列表頁的種子資料顯示由 `classify` 算出的優先級與期限。
  - 列表頁的改動屬於彥志的檔案，由彥志修改，或經他同意後再改。
  - 不接畫面時，只以測試展示。

## Bolt 2 — `status-rules`（U3 u3-status-rules，Issue #8）

- **Units**：U3。
- **分支**：`unit/status-rules`。
- **完成定義**：
  - `validateStatusChange` 與 `allowedNextStatuses` 從 `src/domain/index.ts` 匯出。
  - 涵蓋的規則：
    - 主線 FR3.1 的六列轉換，以及 A24 的拒絕判斷順序。
    - 只填空白視為未填。
    - P1 與待分級不能接受風險。
    - 同步來源使用固定理由，同步遇到不需變更的情況時回傳一般拒絕。
    - 紀錄內容附帶變更來源。
  - 轉換表每一列至少一個測試，加上補充的拒絕情況，全部通過。
  - 金泓看過同步來源的呼叫方式；如何判斷「略過」，見 Contract Design 審查 R-02。
- **信心假設**：同一個驗證函式可以同時滿足畫面（使用者來源）與同步（同步來源）。金泓的同步回寫不需要另外寫一套狀態判斷。
- **預期展示**：`npm test` 顯示每一列轉換與各種拒絕原因的測試結果，並示範同步來源產生的紀錄內容。

## Bolt 3 — `overdue`（U2 u2-overdue，Issue #7）

- **Units**：U2。
- **分支**：`unit/overdue`。
- **完成定義**：
  - `isOverdue` 從 `src/domain/index.ts` 匯出。
  - 涵蓋的規則：
    - 期限當天不算逾期。
    - 「已關閉」「接受風險」與待分級都不算逾期。
    - 不合法的輸入依 Functional Design 定案的方式回傳失敗。
  - P1 在 D+3 不逾期、D+4 逾期的測試通過。
- **信心假設**：逾期判斷只靠傳入的「今天」，可以重現。列表與總覽呼叫同一個函式，結果一致。
- **預期展示**：`npm test` 顯示逾期邊界測試通過。

## 順序與依賴

```mermaid
flowchart LR
  B1["Bolt 1 priority-rules U1 檢查點"] --> B2["Bolt 2 status-rules U3"] --> B3["Bolt 3 overdue U2"]
```

<!-- Text fallback: Bolt 1（U1）→ Bolt 2（U3）→ Bolt 3（U2）。 -->

這個順序符合依賴圖：U2 與 U3 都只依賴 U1，兩者之間沒有依賴，所以先做 U3 是允許的走法。理由見 `risk-and-sequencing-rationale.md`。
