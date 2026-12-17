# 測試結果（2026-12-17）

## 建置

| 指令 | 結果 |
|------|------|
| `npx tsc --noEmit`（`npm run check` 的第一步） | 成功，零錯誤 |
| `eslint .` | 成功，無錯誤 |
| `prettier --check .` | 成功：「All matched files use Prettier code style!」 |

## 單元測試（各 Unit 的指令，各執行一次）

| Unit | 指令 | 檔案 | 測試 | 通過 | 失敗 | 略過 | Exit |
|------|------|------|------|------|------|------|------|
| u1-priority-rules | `npx vitest run test/triage/triageRules.test.ts test/triage/triageMessages.test.ts test/web/listMissingFields.test.ts test/registry/vulnRegistry.test.ts` | 4 | 63 | 63 | 0 | 0 | 0 |
| u2-overdue | `npx vitest run test/triage/isOverdue.test.ts` | 1 | 30 | 30 | 0 | 0 | 0 |
| u3-status-rules | `npx vitest run test/status/statusWorkflow.test.ts test/status/statusWorkflowMessages.test.ts` | 2 | 185 | 185 | 0 | 0 | 0 |

## 全套測試

| 指令 | 檔案 | 測試 | 通過 | 失敗 | Exit |
|------|------|------|------|------|------|
| `npm run check`（含 `vitest run`） | 21 | 501 | 501 | 0 | 0 |

- 既有測試全部通過，U3 沒有修改任何既有測試。
- 整合與端到端測試：Minimal 策略不另外產生；U1 的列表頁測試透過 Hono `app.request()` 在 Node 中執行（記憶體 SQLite、假的 GitHub client），屬整合層級的證據，不是瀏覽器測試。

## 失敗明細

無。

## 覆蓋率

- 團隊不設行覆蓋率門檻，專案也沒有安裝覆蓋率工具，因此沒有覆蓋率報告；以 `vision.md` §5 必測清單與各 Unit 的需求對應測試作為最低要求（見 `build-and-test-summary.md` 的 Target Verification Matrix）。

## 程式審查檢查

| 檢查 | 指令 | 結果 |
|------|------|------|
| `src/triage/`、`src/status/`、`src/contracts/statusWorkflow.ts` 沒有 `console.` 與 `any` | `grep -rnE "console\.\|: any\b\|as any\b\|<any>" src/triage src/status src/contracts/statusWorkflow.ts` | 沒有符合的行（exit 1） |
