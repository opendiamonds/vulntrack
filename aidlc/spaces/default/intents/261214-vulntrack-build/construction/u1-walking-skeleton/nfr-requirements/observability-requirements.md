# U1 骨架：可觀測性需求

> Unit：`u1-walking-skeleton`。依據：`requirements.md`（NFR3、NFR9）、`team.md` Deployment（不部署、沒有監控）、`contract-summary.md` 共通規則、本 Unit 的 `functional-spec.md`（W1、W3 第 7 步）與 `rules.md`（BR7.4）、`nfr-requirements-questions.md` Q3。

本專案不部署，沒有監控系統、告警或儀表板；唯一的觀測方式是執行 `npm run dev` 的終端機，以及畫面上的結果訊息。

| ID | 需求 | 驗證方式 |
|----|------|----------|
| NFR9.1 | 終端機只印這些事件（Q3）：啟動成功（`VulnTrack 已啟動：http://127.0.0.1:3000`）、種子資料已載入（筆數）、同步結果（新增筆數，或錯誤類別代碼如 `unauthorized`）、程式錯誤（錯誤類別與路由路徑）。不印每個請求 | 人在示範時看終端機；PR 審查 |
| NFR9.2 | log 不寫個資（處理人姓名）、token、漏洞標題、匯入的警示內容、完整程式碼片段或 stack trace 中的資料內容 | PR 審查；NFR3.2 的測試同時檢查 token 不在輸出中 |
| NFR9.3 | 使用者看得到的結果只經 `notice` 代碼顯示（`sync`、`no_token`、`sync_error`，`functional-spec.md` 第 5 節）；程式錯誤只顯示一般中文錯誤頁，不顯示錯誤細節 | `app.request()` 測試 |

不設 SLI／SLO 與告警門檻：單人本機使用，終端機訊息已足夠找出問題。
