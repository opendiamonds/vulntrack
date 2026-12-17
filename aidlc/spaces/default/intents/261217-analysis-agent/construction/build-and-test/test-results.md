# 測試結果：漏洞分析代理（Issue #20）

執行日期：2026-12-17，分支 `unit/agent-20-analysis-agent`。

## 建置

| 指令 | 結束碼 | 結果 |
|---|---|---|
| `npx tsc --noEmit` | 0 | 沒有型別錯誤，範圍包含 `src`、`test`、`scripts` |
| `npx eslint .` | 0 | 沒有錯誤 |
| `npx prettier --check .` | 0 | 沒有格式問題 |
| `npm run check` | 0 | 型別、ESLint、Prettier、Vitest 全部通過 |

## 單元測試

指令取自 `unit-test-instructions.md`：

```bash
npx vitest run test/analysisAgent/ test/web/layout.test.ts
```

- 結束碼 0。
- 5 個測試檔、75 個測試全部通過，沒有失敗或略過。

## 完整測試

`npm run check` 中的 Vitest 結果：

- 35 個測試檔、690 個測試全部通過。
- 其中 66 個是本工作新增的：提示詞 8 個、runner 21 個、service 15 個、HTTP 路由 22 個。
- 原有的 624 個仍全部通過，沒有回歸。
- 測試只用假 runner、假 exec、假 workspace，沒有執行真正的 `claude`、git、AWS 或 GitHub。

## 本機冒煙檢查

服務以假 GitHub 設定（`GITHUB_TOKEN=demo-placeholder`）在這個分支啟動，`ANALYSIS_AGENT_ENABLED` 未設定：

| 檢查 | 結果 |
|---|---|
| `GET /` 的導覽列有「漏洞分析代理」 | 200，有 |
| `GET /agent` | 200，顯示「漏洞分析代理未啟用」 |
| `POST /agent/questions`（未啟用） | 303，`Location` 為 `/agent?notice=disabled` |
| `/agent` 回應的 CSP | 仍含 `script-src 'none'` |
| `/soc`、`/systems`、`/scans` | 皆為 200，沒有回歸 |

## 覆蓋率

- 專案沒有設定行覆蓋率門檻，也沒有安裝覆蓋率工具（`team.md`）。
- 最低標準是每條需求至少一個測試，對應表見 `cross-unit-traceability.md`。

## 失敗明細

無。

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-STRAT-MIN | `code-generation-plan.md` Testing Contract（minimal） | 每條需求至少一個測試，每個元件至少一個正常路徑測試 | 34 個需求編號都有對應；6 個新元件都有正常路徑測試 | `cross-unit-traceability.md`；單元測試指令結束碼 0 | build-and-test | Met |
| TC-FLOOR-GREEN | Testing Contract scope_floor | 既有測試保持全綠 | 原有 624 個全部通過 | `npm run check` 結束碼 0 | build-and-test | Met |
| TC-TEAM-FAILKINDS | `team.md` Testing Posture（逾時與每種失敗分類） | 逾時與 4 種失敗分類都有測試 | `runner_missing`、`runner_failed`、`invalid_output`、`timeout` 各有測試 | `service.test.ts`、`claudeCodeRunner.test.ts`、`routes.test.ts` | build-and-test | Met |
| TC-TYPECHECK | `team.md` Testing Posture（品質關卡） | `npx tsc --noEmit` 沒有錯誤 | 0 個錯誤 | 結束碼 0 | build-and-test | Met |
| TC-LINT-FORMAT | `team.md` Code Style | ESLint、Prettier 沒有錯誤 | 0 個錯誤 | `npx eslint .`、`npx prettier --check .` 結束碼 0 | build-and-test | Met |
| TC-CI | `org.md` Testing Posture（合併前跑 CI） | 不適用 | — | — | — | N/A：本計畫沒有 CI Pipeline，`team.md` 規定不建 CI |
