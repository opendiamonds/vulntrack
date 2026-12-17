# U3 u3-status-rules 的程式摘要（Issue #8）

## 建立與修改的檔案

| 檔案 | 變更 |
|------|------|
| `src/contracts/result.ts` | 只新增：`StatusWorkflowReason` 加 `status_unchanged`；`Result` 失敗分支加可選 `reasons?: R[]`；新增 `failAll`（明確回傳型別）。`ok()`、`fail()` 未改 |
| `src/contracts/statusWorkflow.ts` | 新增：`TransitionInput`（不含 `source`）、`AllowedTargetsInput`、`AllowedTarget`、`StatusWorkflow` 介面 |
| `src/status/statusWorkflow.ts` | 新增：`personTransitions`（7 組）、`syncFromStatuses`、`isBlank`、`checkTransition`、`listAllowedTargets`、`syncFixedReason`、`statusWorkflow` |
| `src/status/statusWorkflowMessages.ts` | 新增：11 個代碼的繁中訊息，`satisfies Record<StatusWorkflowReason, string>` |
| `test/status/statusWorkflow.test.ts` | 新增：169 個測試 |
| `test/status/statusWorkflowMessages.test.ts` | 新增：16 個測試 |

## 關鍵實作決定

- `checkTransition` 照 W8 順序：`closed_locked` → `status_unchanged` → 同步限制 → 人的轉換不在表內回單一原因（不檢查必填欄位）→ 表內收集全部違反，優先級相關原因在前、`reason_required`／`retest_method_required` 在後；沒有標欄位時不帶 `fields`。
- `failAll<R>(reasons: [R, ...R[]], fields?)` 以非空陣列型別保證 `reason === reasons[0]`。
- 只有 `priority === null` 且有傳 `triage` 時，才用 U1 的 `missingTriageFields` 標出缺值欄位；`priority` 是判斷依據（NFR2.3）。
- `listAllowedTargets` 與 `checkTransition` 讀同一張 `personTransitions`；必填欄位不影響清單，只有 P1 或待分級停用 `risk_accepted`。
- 訊息表完整性除了執行期比對，另有編譯期檢查（`Exclude<...>` 為 `never`），新增代碼沒更新測試清單時 `tsc` 會報錯。
- 相對匯入沿用 repo 既有寫法（不帶 `.js`），與 `src/triage/` 一致。

## 測試

- 本 Unit：`npx vitest run test/status/statusWorkflow.test.ts test/status/statusWorkflowMessages.test.ts`，2 檔 185 個測試全綠。
- 基準：`npx vitest run test/triage`，78 個測試全綠。
- 品質關卡：`npm run check`（tsc --noEmit、ESLint、Prettier、npm test 21 檔 501 個測試）全部通過；既有測試未修改。
- `src/status/` 沒有 `console.`、logger、`any`。
- 本階段沒有寫了卻沒執行的測試。

## 與計畫的差異

- 測試數量約 40 → 185：`it.each` 每列算一個測試（一致性組合 5×3×5 = 75 個、空白判斷 6 種寫法 × 3 種情境等），涵蓋範圍與計畫相同。
- 補了幾個同一組規則內的案例：P2、P4 可接受風險；待分級又沒填理由時兩個原因的順序；待分級但沒傳 `triage` 不標欄位；關閉不需理由；重新開啟不受優先級影響。
- 沒有新增資料模型元素、套件或設定；沒有提交、push 或切換分支。

## PR 說明草稿

```
Closes #8

新增狀態流程規則 StatusWorkflow（主線契約 C6）：checkTransition、listAllowedTargets、syncFixedReason 與繁中訊息。

## 共用檔變更（@彥志 請確認）
src/contracts/result.ts 只新增：StatusWorkflowReason 加 status_unchanged；Result 失敗分支加可選 reasons；新增 failAll。既有呼叫端不需修改。

## 寫入端約定（給彥志 U6 狀態寫入、金泓同步回寫）
1. 寫入前先呼叫 checkTransition。
2. 拒絕：不寫狀態也不寫紀錄；畫面依 statusWorkflowMessages[reason] 顯示，依 fields 標欄位；同步略過那筆。
3. 允許：同一交易寫入新狀態與一筆 StatusChange（日期為今天）；人的變更帶所填理由或複測方式、changedBy = person；同步帶 reason = syncFixedReason、changedBy = sync。
（AC4.6.1～4.6.3、4.6.6、AC4.2.1 的紀錄內容由寫入端驗收。）

## 審查檢查清單
- [x] src/status/ 沒有 console.、沒有 logger
- [x] 拒絕結果不含輸入文字
- [x] TransitionInput 不含 source
- [x] 沒有 any；result.ts 只新增
- [x] npm run check 全過
```
