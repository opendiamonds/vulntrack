# 單元測試說明：SOC 通報上傳與立即漏洞盤點（Issue #18）

## 測試框架

- Vitest：沿用既有的 `vitest.config.ts`，不新增設定。
- HTTP 測試：用 `test/helpers/createTestApp.ts` 建立 app，再以 `app.request()` 送請求。每個測試各用一個獨立的記憶體 SQLite（`createTestDb()`），「今天」固定為 `2026-12-14`。
- 上傳時間：以 `now`（`() => Date`）注入 `createSocReportStore`；測試中用固定時間或遞增時間，讓排序結果可重現。

## 執行這次工作的測試

在 workspace 根目錄執行：

```bash
npx vitest run test/soc/socReport.test.ts test/soc/inventory.test.ts test/soc/socReportStore.test.ts test/web/soc.test.ts test/web/layout.test.ts
```

Step 2 先單獨執行下面這個指令，確認測試執行器可以用：

```bash
npx vitest run test/web/app.test.ts
```

## 預期覆蓋範圍

- 專案不設行覆蓋率門檻，也沒有安裝覆蓋率工具（`team.md`）。
- 最低要求是 Issue #18 的 AC1～AC13 每條至少一個測試，涵蓋 FR1～FR6、NFR1～NFR3，而且每個新元件至少一個正常路徑測試。各元件的測試：
  - 解析：`socReport.ts`
  - 比對：`inventory.ts`
  - store：`socReportStore.ts`
  - 路由：`soc.tsx`
- 既有測試要保持全綠，由 Build and Test 跑完整測試確認。

## Mock 與替身

- 不呼叫外部服務。GitHub 一律使用 `createTestApp` 內建的假 client，log 一律使用假 logger（`test/fakes/fakeLogger.ts`）。
- 上傳一律用 `FormData` 加上 `new File([...], "soc.json", { type: "application/json" })`。測超過 1 MB 的情況時，用 1,048,577 bytes 的內容。
- 漏洞資料用 `deps.registry.create(...)` 或種子資料準備。盤點純函式的測試直接傳入陣列，不用資料庫。

## 測試資料

- 通報範例：Issue #18「假設 1」的 JSON，`reportId` 為 `SOC-20261217-01`，含 `CVE-2026-12345` 與 `Struts`、`排程主機`。
- 只用虛構資料，不放真實系統名稱、token 或個資。
