# 測試結果：漏洞趨勢分析頁（Issue #19）

執行日期：2026-12-17，分支 `unit/agent-19-vuln-trends`。

## 建置

| 指令 | 結束碼 | 結果 |
|---|---|---|
| `npx tsc --noEmit` | 0 | 沒有型別錯誤，檢查範圍包含 `src`、`test`、`scripts` |
| `npx eslint .` | 0 | 沒有錯誤 |
| `npx prettier --check .` | 0 | 沒有格式問題 |
| `npm run check` | 0 | 型別、ESLint、Prettier、Vitest 全部通過 |

## 單元測試（本工作的指令，取自 `unit-test-instructions.md`）

```bash
npx vitest run test/analytics/trends.test.ts test/web/trends.test.ts test/web/layout.test.ts
```

- 結束碼 0。
- 共 3 個測試檔、47 個測試，全部通過，沒有失敗或略過。

## 完整測試（`npm run check` 中的 Vitest）

- 共 18 個測試檔、296 個測試，全部通過，沒有失敗或略過。
- 其中 38 個是本工作新增的測試：純函式 15 個，查詢參數與 HTTP 23 個。
- 原有的 258 個仍全部通過，沒有回歸。

## 覆蓋率

- 專案沒有設行覆蓋率門檻，也沒有安裝覆蓋率工具（見 `team.md`），所以沒有產生覆蓋率報告。
- 本工作以「每條需求至少一個測試」為最低標準，各需求的對應見 `cross-unit-traceability.md`。

## 失敗明細

無。

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-STRAT-MIN | `code-generation-plan.md` Testing Contract（minimal） | 每條需求至少一個測試、每個元件至少一個正常路徑測試 | 22 個需求編號全部有對應；3 個新元件各有正常路徑測試 | `cross-unit-traceability.md`；上方單元測試指令結束碼 0 | build-and-test | Met |
| TC-FLOOR-GREEN | Testing Contract scope_floor | 既有測試保持全綠 | 258 個原有測試全部通過 | `npm run check` 結束碼 0 | build-and-test | Met |
| TC-TYPECHECK | `team.md` Testing Posture（品質關卡） | `npx tsc --noEmit` 沒有錯誤 | 0 個錯誤 | `npx tsc --noEmit` 結束碼 0 | build-and-test | Met |
| TC-LINT-FORMAT | `team.md` Code Style | ESLint、Prettier 沒有錯誤 | 0 個錯誤 | `npx eslint .`、`npx prettier --check .` 結束碼 0 | build-and-test | Met |
| TC-CI | org.md Testing Posture（CI before merge） | 不適用 | — | — | — | N/A：本計畫沒有安排 CI Pipeline |
