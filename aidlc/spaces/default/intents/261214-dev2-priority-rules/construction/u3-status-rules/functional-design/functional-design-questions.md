# Functional Design 問題：U3 u3-status-rules（Issue #8）

## 評估

- U3 要做的是狀態規則：驗證狀態變更、產生狀態變更紀錄的內容、提供「允許的下一步」清單（FR3.1～FR3.4、US4.3～US4.7）。
- 和 U1、U2 一樣遇到同一個落差：這份工作的契約 C4 寫的是 `validateStatusChange`、`RuleResult`、`src/domain/status.ts`；但 `main` 上的主線契約 C6 已經定好 `StatusWorkflow`（`checkTransition`、`listAllowedTargets`、`checkEdit`、`canOpenIssue`），原因代碼也已經列在 `src/contracts/result.ts` 的 `StatusWorkflowReason`（`transition_not_allowed`、`must_pass_in_progress_and_fixed`、`must_be_in_progress_first`、`retest_method_required`、`reason_required`、`p1_cannot_accept_risk`、`untriaged_cannot_accept_risk`、`closed_locked` 等），變更來源用 `ChangedBy`（`person`／`sync`）。
- `main` 的結果型別 `Result` 失敗時只有一個 `reason`，另有可選的 `fields`（欄位 → 原因代碼）。
- 寫入資料庫、改狀態的畫面、同步偵測 PR 關閉都不在 U3（`unit-of-work.md` U3 邊界）。
- 下面只問前面階段沒定案、會影響設計的地方。

## Q1. [架構師] U3 的介面要照 `main` 的主線契約 C6，還是照這份工作的契約 C4？

背景：U1（Functional Design Q4）與 U2 都選了沿用 `main`。C6 的 `checkTransition` 輸入是目前狀態、目標狀態、優先級、理由、複測方式、變更來源，回傳 `Result<void, StatusWorkflowReason>`。

A. 沿用 `main`：新增 `src/contracts/statusWorkflow.ts`（介面）與 `src/status/statusWorkflow.ts`（實作），原因代碼用 `result.ts` 已列的 `StatusWorkflowReason`，變更來源用 `person`／`sync`；契約 C4 的名稱改以 `main` 為準，差異記在設計文件。
B. 照這份工作的契約 C4 另做 `src/domain/status.ts`（`validateStatusChange`、`RuleResult`），不用 `main` 已列的原因代碼。
X. Other (please specify)

[Answer]: A

## Q2. [架構師] 一次要回報多個原因時（例如 P1 又沒填理由，AC4.4.6），怎麼放進 `main` 的結果型別？

背景：需求 A24 要求「轉換在表內時，一次回報所有違反的條件」。`main` 的 `Result` 失敗時只有一個 `reason`，但有 `fields`（欄位 → 原因代碼）可以標出每個有問題的欄位。

A. 不改共用型別：`reason` 放判斷順序中的第一個違反（例如 `p1_cannot_accept_risk`），每個有問題的欄位放進 `fields`（例如 `{ reason: "reason_required" }`；待分級時，缺值的分級欄位各標 `untriaged_cannot_accept_risk`）。畫面顯示 `reason` 的訊息，並依 `fields` 標出欄位。
B. 在 `Result` 的失敗分支新增可選的 `reasons` 陣列；`result.ts` 是彥志的共用檔，要先協調。
C. 只回報第一個原因（要改 AC4.4.6 的驗收條件）。
X. Other (please specify)

[Answer]: B

## Q3. [架構師] 「狀態沒有改變」（AC4.7.3）在 `main` 的原因代碼中沒有，要怎麼表示？

背景：目標狀態等於目前狀態時，需求要求只回報一個原因「狀態沒有改變」。依契約規則，各元件可以直接新增自己的原因代碼。

A. 在 `StatusWorkflowReason` 新增 `status_unchanged`（屬於新增，在 PR 說明列出）。
B. 不新增，沿用 `transition_not_allowed`，訊息相同（「狀態沒有改變」與「不允許的轉換」不分）。
X. Other (please specify)

[Answer]: A

## Q4. [架構師] 狀態變更紀錄的內容與同步的固定理由，由誰產生？

背景：C6 的 `checkTransition` 只回傳允許或拒絕，紀錄由寫入端（主線 `VulnRegistry.changeStatus`、同步回寫的 `markFixedBySync`）寫進資料庫。這份工作的需求要求規則模組產生紀錄內容，日期是傳入的今天，同步來源時理由固定為「關聯 Issue 已由合併的 PR 關閉」，呼叫端不能另傳（FR3.4、AC4.6.3～AC4.6.6）。

A. 另外新增一個純函式（例如 `buildStatusChange`）：先呼叫 `checkTransition`，允許時回傳不含 `id` 的 `StatusChange` 內容（變更前後狀態、日期 = 今天、`changedBy`、理由或複測方式；同步時理由固定）；拒絕時回傳同樣的失敗結果，不產生紀錄。寫入資料庫仍由呼叫端負責。
B. 只做 `checkTransition`；紀錄內容與同步理由由寫入端自己組。
X. Other (please specify)

[Answer]: B

## Q5. [架構師] 同步來源要求「已修復」以外的情況要怎麼處理？（Domain Design 審查 R-02、OQ-C4）

背景：主線只讓同步把「新發現」「處理中」改成「已修復」（FR4.5）；同步看到拒絕就略過，不寫紀錄（ADR-004）。

A. 同步只能改成「已修復」：目標是其他狀態一律 `transition_not_allowed`。漏洞已是「已修復」回 `status_unchanged`（或 Q3 選的代碼）、「已關閉」回 `closed_locked`、「接受風險」回 `transition_not_allowed`，都是一般拒絕，同步照常略過。
B. 同步可以走和使用者一樣的整張轉換表，再加上「新發現 → 已修復」。
X. Other (please specify)

[Answer]: A

## Q6. [架構師] 「允許的下一步」清單要不要附上不可選的項目與原因？（Domain Design 審查 R-03、OQ-C2）

背景：主線 C6 的 `listAllowedTargets({ current, priority })` 回傳 `{ target, enabled, disabledReason? }[]`，給詳細頁的狀態選單用。

A. 照主線形狀：列出目前狀態在表內的每個目標（使用者來源）；P1 或待分級時「接受風險」列出但停用，附 `p1_cannot_accept_risk` 或 `untriaged_cannot_accept_risk`；只限同步的「新發現 → 已修復」不列出；「已關閉」回空清單。必填欄位（理由、複測方式）不影響清單。
B. 只列出可選的目標，不附停用項目與原因（和主線 C6 的形狀不同）。
X. Other (please specify)

[Answer]: A

## Q7. [架構師] 主線 C6 另外兩個函式 `checkEdit`（#9 編輯表單用）與 `canOpenIssue`（#15 開 Issue 用），要不要在 U3 一起做？

背景：這份工作的範圍是 Issue #6～#8（需求 §1）。`checkEdit` 屬於 #9 表單；`canOpenIssue` 是金泓 #15 的前提（只有已分級、狀態為新發現或處理中可以開 Issue，主線 FR5.3）。

A. 都不做：U3 只做 `checkTransition` 與 `listAllowedTargets`；`checkEdit` 留給 #9，`canOpenIssue` 留給 #15 需要時再加（屬於新增）。
B. 加做 `canOpenIssue`（規則簡單，讓 #15 不必等）；`checkEdit` 留給 #9。
C. 兩個都做。
X. Other (please specify)

[Answer]: A

## Q8. [架構師] Q4 選了「只做 `checkTransition`，紀錄由寫入端自己組」，但已核准的需求要求規則模組產生紀錄內容與同步的固定理由，要怎麼調和？

背景：需求 FR3.4 與假設 A25 寫的是「規則模組只產生紀錄的內容」、「同步來源的理由由規則模組固定產生，呼叫端不必、也不能另傳」，對應 AC4.6.3～AC4.6.6。Q4 B 讓紀錄由寫入端（主線 `VulnRegistry.changeStatus`、同步回寫 `markFixedBySync`）組，兩者有出入。

A. 照 Q4 B：U3 只匯出同步固定理由的常數（例如 `syncFixedReason`），讓寫入端都用同一段文字；AC4.6.3～AC4.6.6 的紀錄內容交給寫入端（主線狀態寫入與同步回寫）驗收，在追溯表標為不屬於 U3，並在設計文件記下這是對 FR3.4、A25 的調整。
B. 改回 Q4 A：新增 `buildStatusChange`，由規則模組產生紀錄內容，維持需求原樣。
C. 照 Q4 B，什麼都不匯出；同步理由文字也由寫入端自己寫。
X. Other (please specify)

[Answer]: A
