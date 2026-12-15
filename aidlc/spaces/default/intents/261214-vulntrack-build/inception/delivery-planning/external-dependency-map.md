# VulnTrack 外部依賴（Delivery Planning）

> 依據：`delivery-planning-questions.md` Q5（已確認）、`contract-summary.md` Open questions、`docs/team-plan.md`、`requirements.md`（OQ1、OQ2、OQ4、NFR3）。
> **Bolt** 是一次從設計到寫完程式、最後能執行的建置過程，在本專案就是一條分支、一個 PR。這裡列出開發團隊（三位 Dev）以外、會影響 Bolt 的事項。

| # | 事項 | 負責人 | 需要的時間點 | 卡住的 Bolt | 晚到或失敗時的備案 |
|---|------|--------|--------------|-------------|--------------------|
| E1 | GitHub 私有 repo、juice-shop 示範 fork、fine-grained token（只給示範 repo 的 Issues 讀寫、Pull requests 唯讀、Dependabot alerts 唯讀；寫在各自的 `.env`，不提交） | PO | B3 開始前 | B3 起用真實 GitHub 驗證的部分（B3、B5、B8、B10、B12） | 先用假 client 開發與測試，真實連線延後驗證 |
| E2 | AWS Security Agent 的留言格式與帳號名稱，填入 `src/config.ts`（Issue #23，OQ1、OQ2） | PO + Dev 3 | B12 開始前 | B12（U11） | 帳號名稱先用佔位值；同步時提示「尚未設定 AWS Security Agent 帳號名稱」 |
| E3 | plugin 的 setup（Issue #22，由 PO 在 Claude Code 中手動完成） | PO | #25 開始前 | #25、B14 | 沒有 setup 就無法驗證，B14 改用手動登錄 |
| E4 | 技術驗證：Claude Code 非互動模式能否跑完 plugin 審查、輸出能否解析（Issue #25，OQ4） | Dev 3 + PO | B14 開始前；在 Dev 3 等待依賴的空檔先做 | B14（U16） | 驗證失敗就改用 B9 的手動登錄（AC6.1.6），B14 不做 |
| E5 | 假 GitHub 資料：警示、留言、Issue 關閉事件、各種錯誤（Issue #19） | QA | B5 開始前 | B5、B10、B12、B13 的測試資料完整度 | 各 Bolt 先自己寫最少的假資料，QA 之後補齊 |
| E6 | 確認建立 Issue 時 GitHub 是否自動建立不存在的 label（`contract-summary.md` Open questions） | Dev 3 | B3 進行時 | B8 | 若不會自動建立，在 `GitHubClient` 新增「確保 label 存在」操作（新增屬於安全的變更） |

## 不在本表的事項

- PO 與 QA 的驗收與檢查（#20 端到端驗收、#21 無障礙檢查、#24 手動登錄 finding）不卡任何 Bolt；它們在相關 Bolt 合併後進行。
- 不部署、不建 CI，也沒有外部核准流程（`team.md` Deployment）。
