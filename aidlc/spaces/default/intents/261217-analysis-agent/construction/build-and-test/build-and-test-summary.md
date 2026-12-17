# Build and Test 摘要：漏洞分析代理（Issue #20）

## 整體狀態

**成功。**

- 型別檢查、ESLint、Prettier、Vitest 全部通過。
- 690 個測試全綠：本次新增 66 個，原有的 624 個沒有回歸。
- 需求覆蓋檢查通過：34 個需求編號全部實作。
- 本機冒煙檢查通過：未啟用時 `/agent` 與 POST 的行為正確，CSP 沒有變。

## 前置條件

- Node.js 24 LTS 與 npm，並執行過 `npm install`。
- 測試不需要外部服務、網路，也不需要 Claude Code CLI。

## 測試類型

- **單元測試**：
  - 提示詞與快照（`prompt.ts`）
  - runner 與輸出解析（`claudeCodeRunner.ts`，只用假 exec）
  - 問答服務與 store（`service.ts`、`memoryStore.ts`）
- **整合測試**：在 Node 中用 Hono `app.request()` 搭配記憶體 SQLite 與假 runner，測 `/agent` 路由與導覽列。
- **安全**：以下 NFR1、NFR2 的項目都已涵蓋在單元與整合測試中。Test Strategy 是 Minimal，所以沒有另外產生整合、效能或安全測試說明。
  - 提示詞注入防護
  - 沒有 token 的子程序環境
  - 跳脫
  - CSP
- **效能**：不適用，沒有效能目標。逾時（180 秒、可注入）已有測試。

## 覆蓋率期望

專案沒有行覆蓋率門檻。以下標準都已達成：

- 每條需求至少一個測試。
- 每個新元件至少一個正常路徑測試。
- `team.md` 要求的逾時與每一種失敗分類都有測試。

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-STRAT-MIN | `code-generation-plan.md` Testing Contract（minimal） | 每條需求至少一個測試，每個元件至少一個正常路徑測試 | 34 個需求編號都有測試；6 個新元件都有正常路徑測試 | `test-results.md`、`cross-unit-traceability.md` | build-and-test | Met |
| TC-FLOOR-GREEN | Testing Contract scope_floor | 既有測試保持全綠 | 624 個既有測試全部通過 | `npm run check` 結束碼 0 | build-and-test | Met |
| TC-TEAM-FAILKINDS | `team.md` Testing Posture | 逾時與每一種失敗分類都有測試 | 4 種失敗分類都有測試 | `test-results.md` | build-and-test | Met |
| TC-TYPECHECK | `team.md` Testing Posture | `npx tsc --noEmit` 沒有錯誤 | 0 個錯誤 | 結束碼 0 | build-and-test | Met |
| TC-LINT-FORMAT | `team.md` Code Style | ESLint、Prettier 沒有錯誤 | 0 個錯誤 | `npm run check` 結束碼 0 | build-and-test | Met |
| TC-CI | `org.md` Testing Posture | 不適用 | — | — | — | N/A：本計畫沒有 CI Pipeline，`team.md` 規定不建 CI |

## 就緒評估

可以開 PR。

- PR 說明要列出修改到的他人檔案，請負責人（彥志、金泓）審查。
- QA 驗收後由人以 squash 合併。
- 啟用真正代理（`ANALYSIS_AGENT_ENABLED=true`）是另外的手動檢查，不影響合併。
