## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14T09:09:41Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/construction/u1-walking-skeleton/functional-design/functional-spec.md > W3 步驟 4 與 BR6.5 | W3 步驟 4 呼叫 `VulnRegistry.create` 後，只處理了成功的情況（added = 1）。`create` 可能回 `{ ok: false }`，例如警示建立時間換算成本機日期後晚於今天（`discovered_after_today`），或 summary 為空（`required`）。W3 沒寫這時該怎麼辦。而 `GitHubSync.run` 的回傳錯誤型別（C10）不含 VulnRegistry 的原因代碼，所以開發者得自己猜是略過、throw 還是重導。 | 在 W3 與 BR6.5 補一句：`create` 回 `ok: false` 時的行為（建議視為略過、`added = 0`，或明確當成程式錯誤 throw），並在第 9 節測試對應加一個案例。 | New |
| R-02 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/construction/u1-walking-skeleton/functional-design/rules.md > BR3.2 與 functional-spec.md 第 11 節（給 U7 的交接） | BR3.2 寫「呼叫端是 SeedData 且指定初始狀態 in_progress」才允許，但 `VulnRegistry.create` 怎麼知道呼叫端是誰、初始狀態從哪個欄位傳入，沒有定義。C7 的 `NewVulnInput` 沒有初始狀態、`sourceKey` 欄位，來源也只限 manual 與 aws_security_agent。第 11 節已說明 U1 接受任何 `SourceCode`。但 `sourceKey` 與初始狀態這兩個新增欄位，以及「只有種子能用 in_progress」的強制方式（獨立的 seed 專用操作，還是 input 欄位），仍要開發者自己決定。 | 在 functional-spec 的 W5 或 entities 定義 `create` 的 U1 輸入形狀，包括 `sourceKey`、`initialStatus`，並指定只有種子能用 in_progress 的機制（例如 seed 專用函式）。同時註明這是對 C7 `NewVulnInput` 的新增。 | New |
| R-03 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/construction/u1-walking-skeleton/functional-design/functional-spec.md > 第 11 節 U10 交接 | 交接要求 U10 刪除 `skeletonSync` 時保留 `securityAgentAccountUnset` 依 `AppSettings` 判斷的行為。但 `contract-summary.md` C10 versions 寫 U10 版本固定 false，U11 起才有意義。兩者不一致，會讓 Dev 3 在 U10 照契約實作而退回固定 false。AC1.1.3 支持 U1 就顯示提示，所以問題在契約的描述。 | 確認以哪一份為準。若採 U1 的設計，請在契約 C10 versions 註明 U10 沿用 `AppSettings` 判斷。或在 U10 的交接標明這是對契約的有意修改。 | New |
| R-04 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/construction/u1-walking-skeleton/functional-design/functional-spec.md > W2 步驟 3（標題連到 `/vulns/:id`） | 列表標題連到 `/vulns/:id`，但詳細頁與 404 頁要到 U3 才有。骨架展示時，點標題會得到 Hono 預設的純文字 404，而不是第 8 節與 BR7.3 提到的中文一般頁。因為骨架要由人驗收，這會被看到。 | 二選一：在 U1 補一個最小的中文 notFound handler，或在交接與驗收說明寫明「U3 前標題連結無效」。 | New |
| R-05 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/construction/u1-walking-skeleton/functional-design/functional-spec.md > 第 7 節 `.env.example` | `.env.example` 用 `dummy-token-for-skeleton` 讓 `AppSettings.github()` 回報已設定。U9 換成 Octokit 後，沿用這份 `.env` 的人會得到 401 的 `sync_error`。第 7 節只寫「換成真實 token 前不需改」，沒有提醒 U9 合併後要換真 token。 | 在 `.env.example` 註解與第 11 節交接補一句：U9 合併後必須換成真實 token，否則同步會得到 `sync_error&reason=401`。 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| aidlc engine sensor-traceability (functional-design, u1 traceability.json) | pass: true，gaps、orphans、invalid_entries 皆為空 | 可追溯性檔案結構與目標都有效。 |
| 手動核對種子資料 | 10 筆的優先級、期限天數、逾期、狀態都與 BR1.x、BR2.1 相符 | P1 2 筆、P2 3 筆、P3 2 筆、P4 3 筆，逾期 #1、#3、#7，新發現 7 筆、處理中 3 筆，都吻合。 |

### Summary

U1 的設計可實作：資料模型、規則與流程和 `contract-summary.md` 的 C1～C15 一致，種子資料的數字經手算全部正確。沒有 Critical 或 Major 問題。僅有五項 Minor，主要是 `VulnRegistry.create` 在 U1 的輸入形狀與失敗處理未說清楚，以及一處與契約 C10 的描述不一致。這些建議在核准前或實作時補上。
