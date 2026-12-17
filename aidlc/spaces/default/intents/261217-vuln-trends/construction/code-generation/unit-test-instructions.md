# 單元測試說明：漏洞趨勢分析頁（Issue #19）

## 測試框架

- Vitest：沿用既有的 `vitest.config.ts`，不新增設定。
- HTTP 測試：
  - 用 `test/helpers/createTestApp.ts` 建立 app，再以 `app.request()` 送請求。
  - 每個測試各用一個獨立的記憶體 SQLite。
  - 「今天」以新增的 `today` 選項注入，趨勢頁測試一律用 `2026-12-17`；不給時仍是 `2026-12-14`。
- 純函式測試：直接傳入漏洞陣列與 `today`，不用資料庫，也不讀系統時間。

## 執行這次工作的測試

在 workspace 根目錄執行：

```bash
npx vitest run test/analytics/trends.test.ts test/web/trends.test.ts test/web/layout.test.ts
```

Step 2 先單獨執行下面這個指令，確認測試執行器可以用：

```bash
npx vitest run test/web/app.test.ts
```

## 預期覆蓋範圍

- 專案不設行覆蓋率門檻，也沒有安裝覆蓋率工具（`team.md`）。
- 最低要求：
  - Issue #19 的 AC1～AC9 每條至少一個測試，涵蓋 FR1～FR6、NFR1～NFR3。
  - 每個新元件至少一個正常路徑測試：計算模組 `trends.ts`、查詢參數 `trendsQuery.ts`、路由 `trends.tsx`。
- 純函式另外要涵蓋：
  - 段落邊界：第 0 段起日 `today-6` 含在第 0 段，`today-7` 屬於第 1 段。
  - 每一個嚴重度欄與每一個來源欄。
  - 五種狀態對「至今仍未關閉」的影響。
- 既有測試要保持全綠，由 Build and Test 跑完整測試確認。

## Mock 與替身

- 不呼叫外部服務。GitHub 一律使用 `createTestApp` 內建的假 client，log 一律使用假 logger。
- 漏洞資料的準備方式：
  - HTTP 測試用 `deps.registry.create(...)`，或用 `seed: false` 從空資料庫開始。
  - 純函式測試用只含 `discoveredOn`、`severity`、`source`、`status` 的物件陣列。

## 測試資料

- AC3 情境：today `2026-12-17`，有三筆漏洞：
  - `2026-12-17`，High，`new`
  - `2026-12-11`，Critical，`closed`
  - `2026-12-10`，severity 為 null，`new`
- AC5 情境：
  - 最近 4 段（`2026-11-20`～`2026-12-17`）5 筆。
  - 前 4 段（`2026-10-23`～`2026-11-19`）2 筆。
- AC6 情境：發現日 `2026-12-18`（未來）、`2026-09-24`（12 段範圍起日 `2026-09-25` 的前一天）。
