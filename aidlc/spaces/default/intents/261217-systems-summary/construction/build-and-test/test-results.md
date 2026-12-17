# Test Results：受影響系統彙總（Issue #15）

日期：2026-12-17

## 建置

| 指令 | 結束碼 | 結果 |
|---|---|---|
| `npx tsc --noEmit` | 0 | 成功，沒有型別錯誤 |

## 單元測試（stage-level `unit-test-instructions.md`）

| 指令 | 結束碼 | 結果 |
|---|---|---|
| `npx vitest run test/registry/systemSummary.test.ts test/web/systems.test.ts test/web/layout.test.ts` | 0 | 3 個檔、22 個測試全部通過，失敗 0、略過 0 |

## 完整檢查

| 指令 | 結束碼 | 結果 |
|---|---|---|
| `npm run check` | 0 | 型別、ESLint、Prettier 沒有錯誤；Vitest 18 個檔、271 個測試全部通過，原有 258 個加上新增 13 個 |

## 覆蓋率

本專案不設行覆蓋率門檻，也沒有安裝覆蓋率工具（`team.md`），因此沒有覆蓋率報告。

## 失敗明細

沒有失敗。

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-SUITE-GREEN | `code-generation-plan.md` Testing Contract（scope floor） | 既有測試全綠 | 271／271 通過 | `npm run check` 結束碼 0 | build-and-test | Met |
| TC-REQ-TESTS | `code-generation-plan.md` Testing Contract（Minimal strategy） | 每條需求至少一個測試 | FR1～FR6、NFR1～NFR4 都有對應測試 | `cross-unit-traceability.md`；新增 13 個測試 | build-and-test | Met |
| TEAM-TSC | `team.md` Way of Working／Testing Posture | `npx tsc --noEmit` 無錯誤 | 0 個錯誤 | `npx tsc --noEmit` 結束碼 0 | build-and-test | Met |
| TEAM-LINT-FORMAT | `team.md` Code Style | ESLint、Prettier 無錯誤 | 0 個錯誤 | `npm run check` 結束碼 0 | build-and-test | Met |
| TC-CI | `org.md` Testing Posture | CI 在合併前執行 | 不適用 | the plan runs no CI Pipeline | — | N/A |

畫面行為（HTML 結構、跳脫、`aria-current`）是在 Node 中以 Hono `app.request()` 檢查，不是在真正的瀏覽器中執行。
