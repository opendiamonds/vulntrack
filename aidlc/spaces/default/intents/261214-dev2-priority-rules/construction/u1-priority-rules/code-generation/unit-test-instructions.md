# U1 u1-priority-rules 的單元測試說明

## 測試框架

- Vitest（專案既有，`vitest.config.ts` 不改）。HTTP 用 Hono 的 `app.request()`。
- Test Strategy：Minimal（每條需求至少一個測試、每個元件至少一個正常路徑測試）；scope `workshop` 不加額外門檻，既有測試保持全綠。

## 執行本 Unit 的測試

在 workspace 根目錄執行：

```bash
npx vitest run test/triage/triageRules.test.ts test/triage/triageMessages.test.ts test/web/listMissingFields.test.ts test/registry/vulnRegistry.test.ts
```

Step 1 的基準指令（實作前即可執行）：

```bash
npx vitest run test/triage/triageRules.test.ts
```

## 預期覆蓋

- 團隊不設行覆蓋率門檻，專案也沒有覆蓋率工具；以 `vision.md` §5 必測清單為最低要求（四個優先級各至少一例、逾期邊界由 U2 負責）。
- 本 Unit 必須涵蓋：FR2.1 的 16 列各一例、三種缺值、缺值欄位清單與順序、P1～P4 天數、待分級、跨月、跨年、閏年、兩種非法日期、待分級加非法日期、來源中立、繁中訊息與欄位名稱、列表頁「缺：…」文字。

## Mock 與 stub

- 規則與訊息是純函式，不需要任何假物件。
- 列表頁測試用既有的 `test/helpers/createTestApp.ts`（記憶體 SQLite、假的 GitHub client），不呼叫真正的 GitHub。

## 測試資料

- 日期全部寫死在測試裡（例如 `2026-12-01`、`2028-02-27`），不讀系統時鐘。
- 列表頁測試在每個測試內自建 app 與資料庫，彼此獨立。
