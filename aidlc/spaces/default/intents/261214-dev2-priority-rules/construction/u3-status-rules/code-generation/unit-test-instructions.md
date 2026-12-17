# U3 u3-status-rules 的單元測試說明

## 測試框架

- Vitest（專案既有，`vitest.config.ts` 不改）。
- Test Strategy：Minimal（每條需求至少一個測試、每個元件至少一個正常路徑測試）；scope `workshop` 不加額外門檻，既有測試保持全綠。

## 執行本 Unit 的測試

在 workspace 根目錄執行：

```bash
npx vitest run test/status/statusWorkflow.test.ts test/status/statusWorkflowMessages.test.ts
```

Step 1 的基準指令（實作前即可執行）：

```bash
npx vitest run test/triage
```

## 預期覆蓋

- 團隊不設行覆蓋率門檻，專案也沒有覆蓋率工具；以 `vision.md` §5 必測清單的「P1 不可接受風險」為最低要求。
- 本 Unit 必須涵蓋：7 組人的轉換與 2 組同步的允許案例；`closed_locked`、`status_unchanged`、`must_pass_in_progress_and_fixed`、`must_be_in_progress_first`、`transition_not_allowed` 的單一原因；同步從 `fixed`／`closed`／`risk_accepted` 改已修復的拒絕；P1、待分級（含 `fields` 標欄位）、理由與複測方式未填或只含空白（含全形空白、換行）；P1 又沒填理由時兩個原因都在 `reasons` 且 `reason === reasons[0]`；`listAllowedTargets` 每個狀態與停用原因；清單與 `checkTransition` 的一致性組合（5 狀態 × P1／P3／待分級）；拒絕結果不含輸入文字；來源中立；訊息表涵蓋每個代碼。

## Mock 與 stub

- 純函式，不需要任何假物件、資料庫、時鐘或網路。
- 待分級的缺值欄位直接呼叫 U1 的 `missingTriageFields`，不 mock。

## 測試資料

- 狀態、優先級、理由與複測方式全部寫死在測試裡，以 `it.each` 列表表達轉換組合。
- 來源中立案例用三筆只差 `source` 的漏洞物件，寫在測試檔內。
