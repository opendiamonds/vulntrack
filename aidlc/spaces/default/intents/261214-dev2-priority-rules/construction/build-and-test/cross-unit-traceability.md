# 跨 Unit 追溯（最終涵蓋檢查）

> 來源：`aidlc engine sensor-traceability --stage build-and-test` 的輸出（2026-12-17）。

## 結論

**PASS**：所有需求與驗收條件都已涵蓋，沒有未涵蓋的項目，也沒有交給其他 Unit 卻沒人實作的項目（`uncovered` 與 `handed_off` 都是空的）。

## 需求層級

| 需求 | 涵蓋 | 經由 |
|------|------|------|
| FR2.1 優先級 | 是 | AC2.1.1～AC2.1.9、AC2.5.1～AC2.5.5 |
| FR2.2 期限 | 是 | AC2.2.1～AC2.2.5、AC2.5.x |
| FR2.3 逾期 | 是 | AC2.4.1～AC2.4.4、AC2.5.x |
| FR2.4 分級規則可呼叫 | 是 | AC2.1.x、AC2.2.x、AC2.4.x、AC2.5.x |
| FR3.1 狀態轉換表 | 是 | AC4.3.x、AC4.4.x、AC4.5.x、AC4.7.x |
| FR3.2 接受風險 | 是 | AC4.4.1～AC4.4.8 |
| FR3.3 重新開啟 | 是 | AC4.5.1～AC4.5.3 |
| FR3.4 變更紀錄 | 是 | AC4.6.x、AC4.7.x |
| NFR1 可測試 | 是 | U1 NFR1.1～1.3、U2 NFR1.1～1.3、U3 NFR1.1～1.4 |
| NFR2 型別與資訊安全 | 是 | U1 NFR2.1～2.3、U2 NFR2.1～2.3、U3 NFR2.1～2.4 |
| NFR7 來源中立 | 是 | U1、U2、U3 的 NFR7.1 |
| NFR8 命名與繁中訊息 | 是 | U1 NFR8.1～8.3、U2 NFR8.1、U3 NFR8.1～8.2 |

## 驗收條件

| ID | Unit | 目標檔案 |
|----|------|----------|
| AC2.1.1～AC2.1.9、AC2.3.2 | u1-priority-rules | `test/triage/triageRules.test.ts` |
| AC2.2.1～AC2.2.5 | u1-priority-rules | `test/triage/triageRules.test.ts` |
| AC2.4.1～AC2.4.4 | u2-overdue | `test/triage/isOverdue.test.ts` |
| AC2.5.1～AC2.5.3 | u1-priority-rules、u2-overdue | `test/triage/triageRules.test.ts`、`test/triage/isOverdue.test.ts` |
| AC2.5.4 | u1-priority-rules | `test/triage/triageRules.test.ts` |
| AC2.5.5 | u1-priority-rules、u2-overdue | `src/contracts/triage.ts` |
| AC4.1.2～AC4.1.6、AC4.3.1～AC4.3.5、AC4.4.1～AC4.4.8、AC4.5.1～AC4.5.3、AC4.7.1～AC4.7.6 | u3-status-rules | `test/status/statusWorkflow.test.ts` |
| AC4.6.4、AC4.6.5、AC4.7.8 | u3-status-rules | `src/status/statusWorkflow.ts` |
| AC4.7.7 | u3-status-rules | `test/status/statusWorkflowMessages.test.ts` |

## 標為 N/A 的驗收條件（由寫入端驗收）

這些不是未涵蓋：依 U3 Functional Design Q4 B、Q8 A，紀錄內容由寫入端產生，不屬於本工作的 Unit。PR 說明會列出寫入端約定，請負責人照做並在他們的測試中驗收。

| ID | 理由 | 負責 |
|----|------|------|
| AC4.6.1 | 紀錄內容由主線狀態寫入（`VulnRegistry.changeStatus`）產生並驗收 | 彥志（主線 U6） |
| AC4.6.2 | 已關閉紀錄的日期由寫入端寫入；總覽頁屬 Issue #10 | 彥志／Issue #10 |
| AC4.6.3 | 紀錄日期由寫入端以今天寫入 | 彥志（主線 U6） |
| AC4.6.6 | 使用者變更的紀錄內容由寫入端產生 | 彥志（主線 U6） |
| AC4.2.1 | 同步寫入已修復紀錄由同步回寫產生，理由用 `syncFixedReason` | 金泓（同步回寫） |

## 未涵蓋

無。
