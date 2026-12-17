## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-17T07:05:27Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/contract-design/contract-summary.md > C7 `update` steps 2、3、5 | 已關閉漏洞的檢查排在第 5 步（`checkEdit`），但第 2、3 步（發現日期晚於今天、嚴重度不可改回空白）會先回傳。對已關閉漏洞 POST 一筆日期或嚴重度不合規則的表單，會得到一般驗證錯誤，而不是 interaction-spec「已關閉 → S3-closed、400、不顯示表單」。契約也沒寫已關閉的判斷由 `update` 還是由路由先做。 | 在步驟 1 之後加「status = closed → 回 `closed_locked`，不做其他檢查」，或寫明路由先判斷已關閉。同時註明 `GET /vulns/:id/edit` 的已關閉判斷出自哪裡（讀取後檢查狀態）。 | Resolved (reviewer) |
| R-02 | Minor | contract-summary.md > C7 `update` step 4 與 `UpdateVulnerabilityReason` | `TriageRules.computeDueDate` 回傳 `Result<IsoDate \| null, TriageReason>`，可能是 `invalid_date`，但 `UpdateVulnerabilityReason` 不含 `TriageReason`，步驟 4 也沒寫失敗時怎麼處理。照現行型別實作會在 `tsc` 出錯或得自行猜測。 | 寫明 `invalid_date` 對應成 `invalid_format`（fields.discoveredOn），或把它視為程式錯誤 throw，並說明 `discoveredOn` 的格式驗證在路由的 zod 做。 | Resolved (reviewer) |
| R-03 | Minor | contract-summary.md > C7 `update` 步驟 2、3 與 interaction-spec.md > 錯誤摘要順序 | `update` 遇到第一個欄位錯誤就提前回傳，且 `required` 以外的欄位驗證（標題、受影響系統長度等）沒有寫是由路由的 zod 做。interaction-spec 要求「欄位錯誤在前、規則原因在後」同時列出；若欄位錯誤與規則拒絕同時發生，只會看到一種。 | 在契約註明：zod 欄位驗證在路由，驗證失敗不呼叫 `update`；規則原因與欄位錯誤同時列出不在本契約範圍（或明確接受只顯示一種）。 | Resolved (reviewer) |
| R-04 | Minor | contract-summary.md > C6 rules 與 interaction-spec.md > 錯誤摘要 | interaction-spec 要求「接受風險變 P1」的連結指向 `#field-exposure`，但 `checkEdit` 對該原因沒有 `fields`，畫面端只能硬寫目標。 | 在契約註明此原因不帶 `fields`，連結目標由畫面固定為 `#field-exposure`。 | Resolved (reviewer) |
| R-05 | Minor | contract-summary.md > C6 messages | 現行 `statusWorkflowMessages.ts` 已有 `accepted_risk_edit_would_be_p1` 的暫定訊息，且 `result.ts` 的 `StatusWorkflowReason` 已含 `closed_locked`、`cannot_revert_to_unknown`、`accepted_risk_edit_would_be_p1`，所以不需要新增原因代碼；契約只說「取代暫定文字」，沒有提醒既有測試若斷言舊文字要同步更新。 | 註明 `result.ts` 無需變更，並在 Unit 的測試清單加入更新舊訊息斷言。 | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/contract-design/contract-summary.md > C7 update 步驟 3 與步驟 6 | 步驟 3 的 required 錯誤原因來自「原本 severity 有值但送出 null」。C15 POST 卻允許 severity 省略，zod 若放行省略就會走到這條路徑。兩處對責任歸屬的描述不夠明確，但只影響實作細節。 | 實作時在路由說明或測試中寫明：severity 省略會交給 update，由 update 回傳 required 原因。 | New |

> R-01 Reviewer note: C7 update 步驟 2 已讓 closed_locked 先回傳，不再檢查欄位。C15 POST 寫明處理順序是 404、closed 400 S3-closed、zod、update。GET edit 也明寫 status === "closed" 的檢查，所以路由與 update 的責任已清楚。

> R-02 Reviewer note: 步驟 4 說明格式由路由 zod 驗證，computeDueDate 回 invalid_date 視為程式錯誤並 throw。UpdateVulnerabilityReason 不含 TriageReason，與 result.ts 的 TriageReason 一致。

> R-03 Reviewer note: 步驟 6 把欄位原因與 checkEdit 原因合併成一次 failAll，順序為欄位原因在前、規則原因在後。zod 層錯誤不會與規則原因同時出現，這點已寫成已知限制。

> R-04 Reviewer note: accepted_risk_edit_would_be_p1 不帶 fields，已寫明畫面把連結目標固定為 #field-exposure。

> R-05 Reviewer note: 契約寫明 result.ts 不需變更。我確認 result.ts 的 StatusWorkflowReason 已含三個代碼。契約也要求同步更新斷言舊訊息的測試，這屬實作階段的工作。

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 對照 src/contracts/result.ts 與 src/status/statusWorkflowMessages.ts | 三個原因代碼存在；ValidationReason 含 required；另一個 reason 型別含 discovered_after_today 與 not_found | 契約引用的型別都能對上，不需變更 result.ts。 |

### Summary

R-01 到 R-05 都已解決，修訂沒有引入 Critical 或 Major 問題。只剩一項 Minor 的實作層提醒，不阻擋，所以判定 READY。
