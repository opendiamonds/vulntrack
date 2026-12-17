## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-17
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | aidlc/spaces/default/intents/261217-u2-shared-layout/construction/u2-shared-layout/functional-design/functional-spec.md > R4 按鈕 第 1 點、frontend-components.md > 2.4 Button | `Button` 一律輸出 `<button type="submit">`，與 interaction-spec §11 的 Accessibility 一致，也符合列表頁現有的同步按鈕（POST 表單內）。但 `Button` 沒有 `name`、`value`、`form` 等屬性，之後 U6（變更狀態）、U7（表單）、U4（篩選表單）若需要就得改元件。 | 在規格註明：目前只支援 submit，需要其他屬性的 Unit 在 `components.tsx` 擴充（只新增可選 prop），或現在就預留可選的 `name`、`value`。 | New |
| R-02 | Minor | aidlc/spaces/default/intents/261217-u2-shared-layout/construction/u2-shared-layout/functional-design/functional-spec.md > R5 響應式 | 規格寫按鈕在所有寬度高度至少 44px，interaction-spec §11 寫桌機 ≥1025px 至少 40px、手機 44px。目前 `main` 的 `.button-primary` 已是 `min-height: 44px`，所以 44px 較嚴格，不會破壞可用性。這項差異沒有對應的人的決定（Q1～Q5 都沒問到）。 | 在規格寫明「桌機也用 44px，比 interaction-spec 更嚴格」，或改回 40px。 | New |
| R-03 | Minor | aidlc/spaces/default/intents/261217-u2-shared-layout/construction/u2-shared-layout/functional-design/functional-spec.md > R6 焦點與對比 | 焦點外框維持 3px（`main` 上的 `a:focus-visible, button:focus-visible` 就是 3px），interaction-spec 寫的是 2px。R6 寫「沿用現有值」，但沒有說這是對 interaction-spec 的差異。對比數值「在 NFR Requirements 逐組列出」，所以 Functional Design 階段無法驗證。 | 在差異表列出「焦點 3px 取代 2px」，並說明由哪個決定支撐（Q2=A 沿用版面改版）。對比檢查也要寫進 §8 測試範圍，或標明由 NFR 階段的哪份產出驗證。 | New |
| R-04 | Minor | aidlc/spaces/default/intents/261217-u2-shared-layout/construction/u2-shared-layout/functional-design/functional-spec.md > §8 測試範圍「樣式表」 | 樣式表測試只做字串比對（`max-width: 767px`、`.visually-hidden` 等），能擋退步，但不能證明 `.button-secondary` 或停用樣式真的有效或達到對比。另外「不含 `outline: none`」的 R6 斷言目前可驗證（`style.css` 現在沒有該字串）。 | 保留字串斷言即可，並在 §8 明說對比與排版由人在瀏覽器檢查（Walking Skeleton 的 PO 驗證），避免被誤解為已自動驗證。 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 手動交叉檢查 `public/style.css` | `.priority-untriaged` 存在（第 370 行），`.priority-p1`～`p4` 存在；沒有 `.visually-hidden`、`.button-secondary`、`:disabled` 規則；只有一個 `@media (max-width: 640px)`（第 378 行）；沒有 `outline: none` | 規格的「現況與差距」表與現有 CSS 相符；PriorityBadge 待分級的 class 已存在，不需要新增 |
| 手動交叉檢查 `src/web/layout.tsx`、`src/web/routes/list.tsx` | `NavItem = "list"`、`NoticeArea({lines, tone})`、列表頁第 56～59 行直接寫 priority span、第 89 行同步按鈕為 `button-primary` 加 `data-testid="sync-button"` | 規格的呼叫相容主張成立：新增的 `title`、`NavItem` 擴大型別、`Layout` 簽章都只增不改，U3 以 `current="list"` 與 `NoticeArea lines tone` 呼叫不受影響 |
| `traceability.json` 對 `requirements.md` | NFR2（型別安全）、NFR4（HTML 跳脫）、NFR8（繁體中文與命名）與 requirements 內容一致 | 無誤 |

### Summary

規格可實作：差距表與現有程式碼與 CSS 相符，介面只新增可選參數，與 U3 的 Layout／NoticeArea 呼叫相容，Q1～Q5 的決定都有落實，沒有 Critical 或 Major 問題。只有四項 Minor，主要是和 interaction-spec 的小差異（按鈕高度、焦點外框 3px 對 2px）要寫明，以及測試範圍中樣式與對比只能字串驗證。
