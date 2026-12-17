# U2 u2-overdue 的單元測試說明

## 測試框架

- Vitest（專案既有，`vitest.config.ts` 不改）。
- Test Strategy：Minimal（每條需求至少一個測試、每個元件至少一個正常路徑測試）；scope `workshop` 不加額外門檻，既有測試保持全綠。

## 執行本 Unit 的測試

在 workspace 根目錄執行：

```bash
npx vitest run test/triage/isOverdue.test.ts
```

Step 1 的基準指令（實作前即可執行）：

```bash
npx vitest run test/triage/triageRules.test.ts
```

## 預期覆蓋

- 團隊不設行覆蓋率門檻，專案也沒有覆蓋率工具；以 `vision.md` §5 必測清單的逾期邊界（P1：D+3 不逾期、D+4 逾期；已關閉、接受風險不逾期）為最低要求。
- 本 Unit 必須涵蓋：AC2.4.1～AC2.4.4、`new`／`in_progress`／`fixed` 已過期限、期限當天、跨月、跨年、閏年、不合法 `today` 與 `dueDate`、來源中立、與 U1 的 `computeDueDate` 串接。

## Mock 與 stub

- 純函式，不需要任何假物件、資料庫或網路。

## 測試資料

- 日期全部寫死在測試裡（例如 `2026-12-01`、`2028-02-29`），`today` 以參數傳入，不讀系統時鐘。
