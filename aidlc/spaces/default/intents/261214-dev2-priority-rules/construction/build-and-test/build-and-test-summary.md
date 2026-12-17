# Build and Test 摘要（Dev 2 分級與狀態規則：U1、U2、U3）

## 整體狀態

- **建置**：成功（`npx tsc --noEmit` 零錯誤；ESLint、Prettier 通過）。
- **測試**：成功（`npm run check` 21 個檔案 501 個測試全綠；三個 Unit 的指令各自全綠）。
- **前置需求**：Node.js 24 LTS、`npm install`；不需要資料庫服務、網路或 GitHub token。

## 測試類型清單

| 類型 | 產生 | 說明 |
|------|------|------|
| 單元測試 | 是（Code Generation 各 Unit） | U1 63 個、U2 30 個、U3 185 個 |
| 整合測試 | 不另外產生（Minimal） | U1 的列表頁測試以 Hono `app.request()` 在 Node 中執行，屬整合層級 |
| 效能／安全測試說明 | 不產生 | Minimal 策略；三個 Unit 都是純函式，沒有效能需求 |
| 端到端（瀏覽器） | 不產生 | 本工作沒有畫面變更 |

## 覆蓋率期望

- 全專案：團隊不設行覆蓋率門檻，也沒有覆蓋率工具；以 `vision.md` §5 必測清單為最低要求。
- 各 Unit：每條需求至少一個測試、每個元件至少一個正常路徑測試（Testing Contract，Minimal）；既有測試保持全綠（scope `workshop`）。
- CI：Testing Contract 沒有「CI 執行」的義務；團隊不建 CI，品質關卡在本機（`team.md`）。

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|-----------|--------|----------|--------|----------|--------------|---------|
| TC-STRAT-1 | 各 Unit `code-generation-plan.md` § Testing Contract（strategy_volume） | 每條需求至少一個測試 | 所有 AC 都對應到測試或實作檔 | `cross-unit-traceability.md`（PASS） | build-and-test | Met |
| TC-STRAT-2 | 同上 | 每個元件至少一個正常路徑測試 | triageRules、triageMessages、isOverdue、statusWorkflow、statusWorkflowMessages、列表頁都有正常路徑測試 | `test-results.md` 單元測試表 | build-and-test | Met |
| TC-FLOOR-1 | 同上（scope_floor）、`team.md` Testing Posture | 既有測試全綠 | 501/501 通過 | `npm run check` exit 0 | build-and-test | Met |
| TEAM-GATE-1 | `team.md` Way of Working／Testing Posture | `npm test` 全綠、`npx tsc --noEmit` 無錯誤、Prettier、ESLint 通過 | 四項全過 | `npm run check` exit 0 | build-and-test | Met |
| TEAM-COV-1 | `team.md` Testing Posture 覆蓋率 | `vision.md` §5 必測清單中本工作的項目：四個優先級各至少一例、逾期邊界、P1 不可接受風險 | 三項都有測試 | `test/triage/triageRules.test.ts`、`test/triage/isOverdue.test.ts`、`test/status/statusWorkflow.test.ts` | build-and-test | Met |
| U1-NFR1.1 | `u1-priority-rules/nfr-requirements/security-requirements.md` | 規則測試不需資料庫、網路、GitHub、系統時鐘 | `test/triage/` 不建資料庫即通過 | U1 指令 exit 0 | build-and-test | Met |
| U1-NFR1.2 | 同上 | 16 列各一個表格式測試，另含閏年、跨月、跨年、非法日期、待分級 | 都有 | `test/triage/triageRules.test.ts` | build-and-test | Met |
| U1-NFR1.3 | 同上 | 既有測試調整後全部通過 | 全綠 | `npm run check` exit 0 | build-and-test | Met |
| U1-NFR2.1 | 同上 | `tsc` 零錯誤、不用 `any` | 零錯誤；grep 沒有 `any` | `test-results.md` 建置與審查檢查 | build-and-test | Met |
| U1-NFR2.2 | 同上 | 非法發現日期回 `invalid_date`、不丟例外 | 測試通過 | `test/triage/triageRules.test.ts` | build-and-test | Met |
| U1-NFR2.3 | 同上 | 失敗結果只有代碼與欄位識別字 | 測試通過 | `test/triage/triageRules.test.ts` | build-and-test | Met |
| U1-NFR7.1 | 同上 | 三種來源結果一致 | 測試通過 | `test/triage/triageRules.test.ts` | build-and-test | Met |
| U1-NFR8.1 | 同上 | 訊息集中在 `triageMessages.ts` | 測試通過 | `test/triage/triageMessages.test.ts` | build-and-test | Met |
| U1-NFR8.2 | 同上 | 列表頁缺值欄位名稱為繁中 | `app.request()` 測試通過（Node） | `test/web/listMissingFields.test.ts` | build-and-test | Met |
| U1-NFR8.3 | 同上 | camelCase／PascalCase | ESLint 通過 | `npm run check` | build-and-test | Met |
| U2-NFR1.1 | `u2-overdue/nfr-requirements/security-requirements.md` | 逾期測試不需資料庫、不讀時鐘 | 通過 | U2 指令 exit 0 | build-and-test | Met |
| U2-NFR1.2 | 同上 | AC2.4.1～2.4.4 與邊界案例 | 30 個測試通過 | `test/triage/isOverdue.test.ts` | build-and-test | Met |
| U2-NFR1.3 | 同上 | 既有測試全部通過 | 全綠 | `npm run check` exit 0 | build-and-test | Met |
| U2-NFR2.1 | 同上 | `tsc` 零錯誤、不用 `any` | 零錯誤 | `npm run check` | build-and-test | Met |
| U2-NFR2.2 | 同上 | 不合法日期丟出帶欄位名稱的 `RangeError` | 測試通過 | `test/triage/isOverdue.test.ts` | build-and-test | Met |
| U2-NFR2.3 | 同上 | 錯誤訊息不含輸入原文；不寫 log | 測試通過；grep 無 `console.` | `test/triage/isOverdue.test.ts`、`test-results.md` | build-and-test | Met |
| U2-NFR7.1 | 同上 | 來源中立 | 測試通過 | `test/triage/isOverdue.test.ts` | build-and-test | Met |
| U2-NFR8.1 | 同上 | 命名慣例 | ESLint 通過 | `npm run check` | build-and-test | Met |
| U3-NFR1.1 | `u3-status-rules/nfr-requirements/security-requirements.md` | 狀態規則測試不需資料庫、網路、時鐘 | 通過 | U3 指令 exit 0 | build-and-test | Met |
| U3-NFR1.2 | 同上 | 7 組人的轉換各至少一例，加上拒絕情況 | 通過 | `test/status/statusWorkflow.test.ts` | build-and-test | Met |
| U3-NFR1.3 | 同上 | 清單與驗證一致（5 狀態 × P1／P3／待分級） | 75 個組合測試通過 | `test/status/statusWorkflow.test.ts` | build-and-test | Met |
| U3-NFR1.4 | 同上 | 既有測試不修改即通過 | 全綠，未修改 | `npm run check` exit 0 | build-and-test | Met |
| U3-NFR2.1 | 同上 | `tsc` 零錯誤、不用 `any` | 零錯誤；grep 沒有 `any` | `test-results.md` | build-and-test | Met |
| U3-NFR2.2 | 同上 | `reasons` 只新增；`reason === reasons[0]` | 測試通過；既有呼叫端未改 | `test/status/statusWorkflow.test.ts`、`src/contracts/result.ts` | build-and-test | Met |
| U3-NFR2.3 | 同上 | `priority` 為準，`triage` 只標欄位 | 測試通過 | `test/status/statusWorkflow.test.ts` | build-and-test | Met |
| U3-NFR2.4 | 同上 | 拒絕結果不含輸入文字；不寫 log | 測試通過；grep 無 `console.` | `test/status/statusWorkflow.test.ts`、`test-results.md` | build-and-test | Met |
| U3-NFR7.1 | 同上 | `TransitionInput` 不含 `source`；來源中立 | 測試通過 | `test/status/statusWorkflow.test.ts` | build-and-test | Met |
| U3-NFR8.1 | 同上 | 每個代碼都有繁中訊息 | 型別檢查與測試通過 | `test/status/statusWorkflowMessages.test.ts` | build-and-test | Met |
| U3-NFR8.2 | 同上 | 命名慣例 | ESLint 通過 | `npm run check` | build-and-test | Met |

## 準備狀態

- **可建置**：是。
- **可測試**：是，全部通過。
- **可部署**：本專案不部署；「發佈」等於 PR 以 squash 合併進 `main`（`team.md` Deployment）。程式已可開 PR。

## 已知限制與待辦

- AC4.6.1、AC4.6.2、AC4.6.3、AC4.6.6、AC4.2.1 的紀錄內容由寫入端驗收（彥志的主線 U6 狀態寫入、金泓的同步回寫）；PR 說明要附上寫入端約定。
- `src/contracts/result.ts` 是彥志的共用檔；U3 只新增 `status_unchanged`、`reasons?`、`failAll`，開 PR 前要先告知彥志。
- 主線 C6 的 `checkEdit`（#9）與 `canOpenIssue`（#15）不在本工作範圍。
- `src/contracts/statusWorkflow.ts` 在這條分支上由 U3 新增；與主線合併時要比對形狀。
- `trim()` 不處理零寬空白（U+200B）；表單端可用 zod 另擋。
- 相對匯入沿用 repo 既有寫法（不帶 `.js`），與 `team.md` 的文字不同；建議請 PO 更新 `team.md` 或之後統一。
