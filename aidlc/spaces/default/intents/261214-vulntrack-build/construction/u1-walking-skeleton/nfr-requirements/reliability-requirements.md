# U1 骨架：可靠性與可測試性需求

> Unit：`u1-walking-skeleton`。依據：`requirements.md`（NFR1、FR4.8、FR8.1、§6 不包含）、`team.md` Deployment 與 Testing Posture、`contract-summary.md`（C2、C3、C4、C14）、本 Unit 的 `functional-spec.md`（W1、W3、第 8、9 節）與 `rules.md`（BR4.1、BR5.1、BR6.3、BR7.3）。

本專案只在本機執行、不部署，不設可用率（SLA／SLO）目標；「可靠」的意思是：資料不會被骨架弄壞、錯誤不會變成看不懂的 500、測試可以重現。

| ID | 需求 | 驗證方式 |
|----|------|----------|
| NFR1.1 | 測試不呼叫真正的 GitHub：GitHubClient 以介面注入，測試一律用 `test/fakes/fakeGitHubClient.ts` | 測試程式審查；測試在沒有網路時也全綠 |
| NFR1.2 | 每個測試使用獨立的記憶體 SQLite，經與啟動相同的建表流程 | 測試輔助函式只建記憶體資料庫 |
| NFR1.3 | 「今天」由 `Clock` 注入；測試指定固定日期，種子資料與期限的結果可重現 | 測試：注入 2026-12-14，種子第 1 筆期限為 2026-12-10 |
| NFR1.4 | 骨架至少涵蓋這些測試：四種優先級與待分級（含 High＋曝露＋無攻擊程式 → P2）、期限、預設排序、種子資料、同步兩次不重複、client 回錯誤時不寫入且不回 500、至少一個經 `app.request()` 的測試（`functional-spec.md` 第 9 節） | `npm test` 全綠 |
| NFR1.5 | 預期中的失敗回傳結果物件；只有程式錯誤才 throw，由錯誤處理回 500 與一般中文錯誤頁（BR7.3） | 測試：client 回 `unauthorized` 時 `POST /sync` 回 303 而不是 500 |
| NFR1.6 | 骨架同步只有一次寫入；GitHub 取資料失敗時不寫入任何資料（BR6.3） | 測試：client 回錯誤後漏洞筆數不變 |
| NFR1.7 | 建表與補欄位只新增、不刪除、不改名、不改型別（BR4.1）；已有資料時重新啟動不改變漏洞數量（BR5.1） | 測試：種子載入後再跑一次啟動流程，筆數仍為 10 |
| NFR1.8 | 啟動失敗（port 被占用、資料庫無法開啟、補欄位失敗）時立刻結束，終端機顯示中文原因與非 0 結束碼，不留下半啟動的服務 | 人在示範時以占用 port 的方式確認一次 |
| NFR1.9 | 回復方式：在 GitHub 上 revert PR 後拉回 `main`；或刪除 `data/app.db` 後重新啟動，讓程式重建表格與種子資料（`team.md` Deployment）。不另做備份 | 記錄於本文件 |
