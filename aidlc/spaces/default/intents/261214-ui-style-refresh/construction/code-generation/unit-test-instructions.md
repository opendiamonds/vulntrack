# 測試說明：共同版面與樣式改版

## 測試框架

- Vitest（`vitest.config.ts`），HTTP 用 Hono 的 `app.request()` 測試。不需要新增設定。
- app 用 `test/helpers/createTestApp.ts` 組成。它會注入記憶體 SQLite、假的 GitHub client 和固定的「今天」。

## 執行這次工作的測試

```bash
npx vitest run test/web
```

這會執行 `test/web/app.test.ts`、`test/web/security.test.ts`（既有，不修改）與新增的 `test/web/layout.test.ts`。

型別檢查與格式：

```bash
npx tsc --noEmit
npx prettier --check public/style.css src/web test/web
```

## 預期涵蓋

- Minimal 策略：每項可自動驗證的需求一個測試，共 7 個，見 `code-generation-plan.md` Step 5。
- 不設行覆蓋率門檻（team.md）。既有測試必須維持全綠。
- 純視覺的項目由 PO 在瀏覽器中確認，包括顏色、對比（NFR1）以及 375、768、1280px 的版面（NFR4）。

## Mock 與測試資料

- 一律用假的 GitHub client 與記憶體 SQLite，不呼叫真正的 GitHub。
- 訊息種類的測試直接帶網址查詢參數（例如 `/?notice=sync_error&reason=401`），不觸發同步。
- 「有資料」的案例用 `createTestApp` 的種子或 registry 新增一筆。
