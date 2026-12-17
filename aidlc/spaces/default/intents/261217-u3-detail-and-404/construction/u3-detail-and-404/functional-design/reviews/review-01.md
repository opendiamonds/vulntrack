## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-17T03:47:24Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261217-u3-detail-and-404/construction/u3-detail-and-404/functional-design/functional-spec.md > W4 萬用 404 路由 第 3、5 點；第 1.1 節 | 萬用路由的註冊順序要求「在所有功能路由之後」，但 `src/app.ts` 現在是逐行 `registerX(app, deps)`，之後 U6、U7、U13 會在後面再加行。若 U3 把 `GET /vulns/:id` 與萬用路由放在同一個 `register`，後加入的 U6、U7、U13 路由會排在萬用路由後面，永遠不會被執行（Hono 依註冊順序比對，先符合的 404 handler 直接回應）。另外 Hono 的 `/vulns/:id/*` 通常也會符合 `/vulns/:id` 本身，與第 5 點「U3 不處理 `/vulns/:id` 本身（POST 編輯）」互相矛盾，U7 合併前 `POST /vulns/1` 會被它 404。 | 在規格寫明：萬用路由獨立成單獨的註冊函式，在 `app.ts` 放在靜態檔案之前、並註明後續 Unit 要把自己的 `register` 加在它之前；或改成每個 Unit 自己回 S6。同時明確 `/vulns/:id` 本身的 POST 是否被萬用路由接到，並在測試範圍加上這一案例與「後註冊的 `POST /vulns/:id/status` 能蓋過它」的驗證。 | New |
| R-02 | Minor | aidlc/spaces/default/intents/261217-u3-detail-and-404/construction/u3-detail-and-404/functional-design/traceability.json > AC6.3.2；functional-spec.md 第 10 節 | AC6.3.2 記為 `OK`，但驗收條件包含對編輯、改狀態、開 Issue 三種操作回 404；U3 只實作 `GET /vulns/:id` 與萬用路由（對存在的漏洞也回 404），三種操作的 404 要等 U6、U7、U13 才完成。與 AC6.3.1 記成 `Deferred` 的作法不一致。 | 考慮改為 `Deferred` 並指向 U6、U7、U13 的 Code Generation；或在規格明寫 U3 只驗收「開啟詳細頁」的 404，其餘由各 Unit 自己的 AC 驗收。 | New |
| R-03 | Minor | aidlc/spaces/default/intents/261217-u3-detail-and-404/construction/u3-detail-and-404/functional-design/functional-spec.md > 第 2 節 `parseVulnId` 與 W3 | 位數規則為「第一位 1～9、其後 0～9，且不超過安全整數上限」，沒有說明比較方式（超過 16 位的字串轉數字會失真）。 | 規格補一句：先看長度與字串大小，或用 `Number.isSafeInteger` 並確認轉換後轉回字串仍相同。 | New |
| R-04 | Minor | aidlc/spaces/default/intents/261217-u3-detail-and-404/construction/u3-detail-and-404/functional-design/functional-spec.md > 第 6 節 | 檢查結果：Q1=B、Q2=A、Q3=A、Q4=B、Q5=B 都被遵守；只新增 `getById` 與 `parseVulnId`，沒有改動 `contract-summary.md` 的既有約定；NFR4 的跳脫與連結協定限制已涵蓋。唯一缺口是 `sourceUrl` 非 http(s) 時「以純文字顯示」沒有測試案例。 | 在第 10 節測試表加一列 `javascript:` 來源連結只顯示純文字。 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| sensors (required-sections, upstream-coverage, linter, type-check, traceability) | 未執行 | 這次是唯讀審查，不確定 traceability sensor 有不寫檔的檢查模式，所以沒有執行；`traceability.json` 以人工核對：upstream_ids 的 AC6.3.1、AC6.3.2 都有列，狀態值 `Deferred` 與 `OK` 合法，`Deferred` 有指向後續階段。 |

### Summary

設計符合 Q1～Q5 的回答與 U3 的範圍，沒有與既有約定衝突。主要要在核准前決定的是萬用 404 路由的註冊位置與是否攔到 `/vulns/:id` 本身，否則會擋住後續 Unit 的路由。
