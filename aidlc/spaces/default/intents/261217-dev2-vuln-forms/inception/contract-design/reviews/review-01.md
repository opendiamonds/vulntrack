## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-17T07:02:59Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/contract-design/contract-summary.md > C7 `update` steps 2、3、5 | 已關閉漏洞的檢查排在第 5 步（`checkEdit`），但第 2、3 步（發現日期晚於今天、嚴重度不可改回空白）會先回傳。對已關閉漏洞 POST 一筆日期或嚴重度不合規則的表單，會得到一般驗證錯誤，而不是 interaction-spec「已關閉 → S3-closed、400、不顯示表單」。契約也沒寫已關閉的判斷由 `update` 還是由路由先做。 | 在步驟 1 之後加「status = closed → 回 `closed_locked`，不做其他檢查」，或寫明路由先判斷已關閉。同時註明 `GET /vulns/:id/edit` 的已關閉判斷出自哪裡（讀取後檢查狀態）。 | New |
| R-02 | Minor | contract-summary.md > C7 `update` step 4 與 `UpdateVulnerabilityReason` | `TriageRules.computeDueDate` 回傳 `Result<IsoDate \| null, TriageReason>`，可能是 `invalid_date`，但 `UpdateVulnerabilityReason` 不含 `TriageReason`，步驟 4 也沒寫失敗時怎麼處理。照現行型別實作會在 `tsc` 出錯或得自行猜測。 | 寫明 `invalid_date` 對應成 `invalid_format`（fields.discoveredOn），或把它視為程式錯誤 throw，並說明 `discoveredOn` 的格式驗證在路由的 zod 做。 | New |
| R-03 | Minor | contract-summary.md > C7 `update` 步驟 2、3 與 interaction-spec.md > 錯誤摘要順序 | `update` 遇到第一個欄位錯誤就提前回傳，且 `required` 以外的欄位驗證（標題、受影響系統長度等）沒有寫是由路由的 zod 做。interaction-spec 要求「欄位錯誤在前、規則原因在後」同時列出；若欄位錯誤與規則拒絕同時發生，只會看到一種。 | 在契約註明：zod 欄位驗證在路由，驗證失敗不呼叫 `update`；規則原因與欄位錯誤同時列出不在本契約範圍（或明確接受只顯示一種）。 | New |
| R-04 | Minor | contract-summary.md > C6 rules 與 interaction-spec.md > 錯誤摘要 | interaction-spec 要求「接受風險變 P1」的連結指向 `#field-exposure`，但 `checkEdit` 對該原因沒有 `fields`，畫面端只能硬寫目標。 | 在契約註明此原因不帶 `fields`，連結目標由畫面固定為 `#field-exposure`。 | New |
| R-05 | Minor | contract-summary.md > C6 messages | 現行 `statusWorkflowMessages.ts` 已有 `accepted_risk_edit_would_be_p1` 的暫定訊息，且 `result.ts` 的 `StatusWorkflowReason` 已含 `closed_locked`、`cannot_revert_to_unknown`、`accepted_risk_edit_would_be_p1`，所以不需要新增原因代碼；契約只說「取代暫定文字」，沒有提醒既有測試若斷言舊文字要同步更新。 | 註明 `result.ts` 無需變更，並在 Unit 的測試清單加入更新舊訊息斷言。 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 對照 `src/contracts/result.ts`（`failAll`、`Result.reasons/fields`、各 reason 型別） | 一致 | `checkEdit` 回傳 `failAll([...], fields)` 與現行型別相符；`fields` 值型別為原因代碼，可直接使用。 |
| 對照 `src/contracts/statusWorkflow.ts`、`registry.ts`、`notices.ts` | 一致，皆為只新增 | 新增的 `EditCheckInput`、`EditVulnInput`、`update`、`created`／`updated` 與現有成員無衝突；`noticeMessages` 與 `NoticeCode` 需隨 `noticeCodes` 擴充。 |
| 對照 `src/app.ts` 路由順序 | 一致 | `/vulns/new` 在 `registerDetail` 前、`/vulns/:id/edit` 與 `POST /vulns/:id` 在 `registerVulnNotFound` 前，與註解及契約相符。 |
| 與主線 C2、C6、C7、C15 差異 | 已記錄 | 三項差異（C6 多兩個 previous 欄位、C15 已關閉 POST 改 400、C2 兩個新通知代碼）已列在「與主線的差異」並要求 PR 告知彥志。 |

### Summary

契約與現行型別、路由順序、interaction-spec 的狀態碼大致一致，主線差異也已記錄。主要缺口是已關閉漏洞的判斷順序（會被前面的欄位驗證蓋過）和 `invalid_date` 的處理，皆為小幅文字補充，不需要重新設計，因此判定 READY。
