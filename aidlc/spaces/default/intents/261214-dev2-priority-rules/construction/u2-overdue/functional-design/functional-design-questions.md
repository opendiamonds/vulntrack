# Functional Design 問題：U2 u2-overdue（Issue #7）

## 評估

- U2 只做一個純函式：依期限、狀態與呼叫端傳入的「今天」判斷是否逾期（FR2.3、US2.4、AC2.4.1～AC2.4.4）。
- 沿用 U1 的決定（Functional Design Q4）：放在 `main` 既有的 `src/triage/triageRules.ts`，介面加在 `src/contracts/triage.ts`。主線契約 C5 已定好簽名 `isOverdue({ dueDate, status, today }): boolean`，判斷為「今天晚於期限，且狀態不是已關閉、接受風險」，`dueDate` 為 `null`（待分級）不算逾期；U2 照這個簽名做，讓列表的逾期標籤與篩選（主線 U4、U5）直接使用。
- 列表頁的逾期標籤與篩選不在 U2 範圍（`unit-of-work.md` U2 邊界、主線 U4、U5）。
- 只剩一件事沒定案：「今天」或期限不是合法日期時怎麼辦（User Stories 審查 R-04、F1 留到這裡決定）。

## Q1. [架構師] `today` 或 `dueDate` 不是合法日期時，`isOverdue` 要怎麼處理？

背景：兩個值都不是使用者直接輸入的：`dueDate` 由 U1 算出後存進資料庫，`today` 由程式的 Clock（`localDateOf`）產生。不合法代表程式有錯。`src/contracts/result.ts` 的約定是「預期中的失敗回傳結果物件，只有程式錯誤才 throw」。

A. 維持主線契約的 `boolean` 簽名；不合法日期視為程式錯誤，丟出 `RangeError`（和 `src/dates.ts` 的 `addDays` 一致），測試涵蓋這兩種情況。
B. 改成回傳 `Result<boolean, TriageReason>`，不合法時回傳 `invalid_date`；呼叫端（列表、篩選、總覽）都要處理失敗結果，與主線契約 C5 的 `boolean` 不同，要先和彥志協調。
C. 維持 `boolean`；不合法日期一律當作「不逾期」回傳 `false`，不丟例外（畫面不會壞，但錯誤會被靜默吞掉）。
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- U2 在 `src/triage/triageRules.ts` 新增 `isOverdue({ dueDate, status, today }): boolean`，介面加進 `src/contracts/triage.ts` 的 `TriageRules`，簽名照主線契約 C5。
- 規則：`dueDate` 為 `null`（待分級）→ 不逾期；狀態為「已關閉」或「接受風險」→ 不逾期；其餘在 `today` 晚於 `dueDate` 時逾期，期限當天不算（P1 發現日 D：D+3 不逾期、D+4 逾期）。
- `today` 一律由參數傳入，不讀系統時鐘；不依漏洞來源分支。
- `today` 或 `dueDate` 不是合法日期時視為程式錯誤，丟出 `RangeError`（Q1）。
- 列表頁的逾期標籤與篩選不在 U2 範圍。

- Looks correct
- Request changes

[Answer]: Looks correct
