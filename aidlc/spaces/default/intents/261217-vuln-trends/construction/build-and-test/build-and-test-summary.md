# Build and Test 摘要：漏洞趨勢分析頁（Issue #19）

## 整體狀態

**成功。**

- 型別檢查、ESLint、Prettier、Vitest 都通過。
- 296 個測試全綠：本次新增 38 個，原有 258 個沒有回歸。
- 需求覆蓋檢查通過：22 個需求編號全部已實作。

## 前置條件

- Node.js 24 LTS 與 npm，執行 `npm install`。
- 不需要外部服務、新的環境變數或網路連線。

## 測試類型

- **單元測試**：趨勢純函式（`trends.ts`）與查詢參數（`trendsQuery.ts`）。
- **整合測試**：在 Node 中以 Hono `app.request()` 搭配記憶體 SQLite，測 `/trends` 路由與導覽列。
- **其他**：Test Strategy 為 Minimal，所以沒有另外產生整合、效能或安全測試說明。安全相關的 AC9（CSP、沒有 script 與 inline style）已涵蓋在整合測試中。

## 覆蓋率期望

專案沒有設行覆蓋率門檻。標準有兩項，都已達成：

- 每條需求至少一個測試。
- 每個新元件至少一個正常路徑的測試。

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-STRAT-MIN | `code-generation-plan.md` Testing Contract（minimal） | 每條需求至少一個測試、每個元件至少一個正常路徑測試 | 22 個需求編號全部有測試；3 個新元件都有正常路徑測試 | `test-results.md`、`cross-unit-traceability.md` | build-and-test | Met |
| TC-FLOOR-GREEN | Testing Contract scope_floor | 既有測試維持全綠 | 258 個既有測試全部通過 | `npm run check` 結束碼 0 | build-and-test | Met |
| TC-TYPECHECK | `team.md` Testing Posture | `npx tsc --noEmit` 沒有錯誤 | 0 個錯誤 | `npx tsc --noEmit` 結束碼 0 | build-and-test | Met |
| TC-LINT-FORMAT | `team.md` Code Style | ESLint、Prettier 沒有錯誤 | 0 個錯誤 | `npm run check` 結束碼 0 | build-and-test | Met |
| TC-CI | `org.md` Testing Posture | 不適用 | — | — | — | N/A：本計畫沒有安排 CI Pipeline |

## 就緒評估

- **可以建置**：是。
- **可以測試**：是。
- **可以部署**：本專案不部署（`team.md` Deployment），「發佈」就是 PR 以 squash 合併進 `main`。

## 已知限制與待辦

- 趨勢頁以 `registry.list(...)` 取全部漏洞，這個函式目前不篩選、不分頁。之後列表加上分頁時，要改成不分頁的取法，否則會少算。
- 本分支和 PR #24（#18）都改了 `layout.tsx` 的導覽，先合併的一方合併後，另一方要解衝突。
- 新檔的相對匯入沒有帶 `.js`，和現有程式碼一致，但和 `team.md` 的寫法不同，這個落差要提給團隊。
- 畫面相關的檢查都在 Node 中執行，沒有在真正的瀏覽器裡跑過。
