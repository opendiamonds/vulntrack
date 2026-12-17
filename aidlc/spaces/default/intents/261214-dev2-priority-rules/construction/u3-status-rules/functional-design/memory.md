<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-17T03:47:47Z — 待分級時要標出缺值的分級欄位（AC4.4.5），但主線 C6 的 checkTransition 輸入只有 priority；設計成新增可選輸入 `triage`（三個分級欄位），有傳時用 U1 的 missingTriageFields 標欄位，屬於新增不破壞 C6。
- 2026-12-17T03:47:47Z — 目前狀態「已關閉」且目標也是「已關閉」時，先回 closed_locked 而不是 status_unchanged：已關閉是終止狀態，原因比「沒有改變」更有用。
- 2026-12-17T03:47:47Z — Q2 B 的 reasons 陣列解讀為失敗分支新增可選 `reasons?: R[]`，`reason` 仍是 reasons[0]，既有呼叫端只讀 reason 不受影響。

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-17T03:47:47Z — 依 Q4 B、Q8 A，紀錄內容改由寫入端產生，偏離已核准的 FR3.4／A25「規則模組產生紀錄內容」；U3 只匯出 syncFixedReason，AC4.6.1、AC4.6.2、AC4.6.3、AC4.6.6、AC4.2.1 在追溯表標 N/A 交給寫入端。

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-17T03:47:47Z — `src/contracts/result.ts` 是彥志的共用檔，新增 reasons 欄位與 status_unchanged 代碼要在開 PR 前先告知彥志；寫入端（主線狀態寫入、金泓同步回寫）由誰實作紀錄內容也要在 PR 前確認。
