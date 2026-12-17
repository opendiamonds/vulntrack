# Build and Test 摘要：SOC 通報上傳與立即漏洞盤點（Issue #18）

## 整體狀態

**成功。**

- 型別檢查、ESLint、Prettier、Vitest 都通過。
- 300 個測試全綠：本次新增 42 個，原有 258 個沒有回歸。
- 需求覆蓋檢查通過：27 個需求編號全部已實作。

## 前置條件

- Node.js 24 LTS 與 npm，執行 `npm install`。
- 不需要外部服務、新的環境變數或網路連線。

## 測試類型

- **單元測試**：解析（`socReport.ts`）、盤點純函式（`inventory.ts`）、store（`socReportStore.ts`）。
- **整合測試**：在 Node 中以 Hono `app.request()` 搭配記憶體 SQLite，測 `/soc` 的三個路由、導覽列和全站 404。
- **其他**：Test Strategy 為 Minimal，所以沒有另外產生整合、效能或安全測試說明。安全相關的 AC11（跳脫）和 AC9（輸入驗證）已涵蓋在整合測試中。

## 覆蓋率期望

專案沒有設行覆蓋率門檻，標準是「每條需求至少一個測試」，而且每個新元件至少有一個正常路徑的測試。兩項都達成。

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-STRAT-MIN | `code-generation-plan.md` Testing Contract（minimal） | 每條需求至少一個測試、每個元件至少一個正常路徑測試 | 27 個需求編號全部有測試；4 個新元件都有正常路徑測試 | `test-results.md`、`cross-unit-traceability.md` | build-and-test | Met |
| TC-FLOOR-GREEN | Testing Contract scope_floor | 既有測試維持全綠 | 258 個既有測試全部通過 | `npm run check` 結束碼 0 | build-and-test | Met |
| TC-TYPECHECK | `team.md` Testing Posture | `npx tsc --noEmit` 沒有錯誤 | 0 個錯誤 | `npx tsc --noEmit` 結束碼 0 | build-and-test | Met |
| TC-LINT-FORMAT | `team.md` Code Style | ESLint、Prettier 沒有錯誤 | 0 個錯誤 | `npm run check` 結束碼 0 | build-and-test | Met |
| TC-CI | `org.md` Testing Posture | 不適用 | — | — | — | N/A：本計畫沒有安排 CI Pipeline |

## 就緒評估

- **可以建置**：是。
- **可以測試**：是。
- **可以部署**：本專案不部署（`team.md` Deployment），「發佈」就是 PR 以 squash 合併進 `main`。

## 已知限制與待辦

- 超過 1 MB 的請求要等 Hono 讀完整個 body 之後才會被擋下。擋下時不讀內容、不解析、不寫入資料庫，但沒有在讀取請求之前就擋掉。
- 漏洞詳細頁 `/vulns/<id>` 由 #11 負責，完成之前連結會 404。
- `openVulnStatuses` 暫時定義在 `src/soc/inventory.ts`。#15 合併後，改成從 `src/contracts/domain.ts` 匯入。
- 畫面相關的檢查都在 Node 中執行，沒有在真正的瀏覽器裡跑過。
