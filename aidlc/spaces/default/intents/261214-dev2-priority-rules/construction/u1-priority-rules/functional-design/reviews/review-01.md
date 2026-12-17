## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-17T02:13:17Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261214-dev2-priority-rules/construction/u1-priority-rules/functional-design/functional-spec.md > §3 錯誤處理、BR3.1（rules.md） | AC2.2.3 與 AC2.5.4 要求錯誤結果附「繁體中文原因」，讓呼叫端直接顯示或記錄。設計只回傳 `reason: invalid_date`，說中文訊息「由代碼對照表產生」，卻沒有說這張對照表放在哪個檔案、以什麼函式或常數匯出。實作者必須自己決定，列表頁、表單和 U2、U3 也可能各寫一份。 | 在 functional-spec 指定對照表的位置與名稱（例如在 `src/contracts/triage.ts` 或 `triageRules.ts` 匯出 `triageReasonMessages`），並寫進 §5 對照表，讓 U2、U3 依同一處取用。 | New |
| R-02 | Minor | aidlc/spaces/default/intents/261214-dev2-priority-rules/construction/u1-priority-rules/functional-design/functional-spec.md > W3 步驟 2 | `src/dates.ts` 的 `addDays` 遇到非法日期會丟 `RangeError`，W3 的「不丟例外」全靠先檢查。spec 沒有寫要用 `isIsoDate` 做檢查，也沒有說 `addDays` 維持原樣。 | 在 W3 步驟 2 寫明用 `isIsoDate` 檢查，且 `addDays` 的行為不變。測試要點補一條：非法日期不會走到 `addDays`。 | New |
| R-03 | Minor | aidlc/spaces/default/intents/261214-dev2-priority-rules/construction/u1-priority-rules/functional-design/functional-spec.md > §1、W3 介面變更、W5 | `computeDueDate` 的簽名變更（破壞性）和列表頁修改（`src/web/routes/list.tsx`）都要先取得彥志同意。若沒有同意，spec 沒有說明退路。目前 `TriageRules` 介面與 `test/triage/triageRules.test.ts` 第 77 行（預期丟例外）也會連帶需要改。 | 補一個退路：沒取得同意時，U1 只做測試與缺值欄位清單，期限介面變更延後。同時把要改的 `TriageRules` 介面與現有測試列入 PR 範圍。 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 無（stage 未宣告） | 未執行 `npm test` 與 `npx tsc --noEmit` | 這是設計階段，尚無程式變更，不影響判定。 |

### Summary

設計沿用 `main` 的 `computePriority` 與期限函式，BR1.1～BR2.5 與 AC2.1.x、AC2.2.x、AC2.5.x 的對應完整，W2 與 W1 的一致性也成立。只有中文訊息對照表的位置未定（Major，1 項），可在核准時要求補上，其餘為 Minor，所以判定為 READY。
