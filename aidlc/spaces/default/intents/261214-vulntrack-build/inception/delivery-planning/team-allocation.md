# VulnTrack 團隊分工（Delivery Planning）

> 依據：`docs/team-plan.md`、`docs/team-roles.md`、`bolt-plan.md`、`delivery-planning-questions.md` Q4、Q5。
> **Bolt** 是一次從設計到寫完程式、最後能執行的建置過程，在本專案就是一條分支、一個 PR。本專案沒有另外的 Team Formation 階段；分工直接採用 `team-plan.md` 的 5 人小組（PO 兼 QA 1 位、Dev 3 位），每位 Dev 用自己的 Claude Code 協助寫程式。

## Bolt 與負責人

| Bolt | Unit | 負責人 | 一起參與 |
|------|------|--------|----------|
| B1 骨架 | U1 | Dev 1 | Dev 2（#6 分級規則）、Dev 3（`GitHubClient` 介面）；三位 Dev 一起審 `src/contracts/` |
| B2 版面與詳細頁 | U2＋U3 | Dev 1 | — |
| B7 列表篩選排序分頁 | U4 | Dev 1 | — |
| B4 狀態流程 | U6 | Dev 2 | — |
| B6 逾期判斷 | U5 | Dev 2 | — |
| B9 新增與編輯表單 | U7 | Dev 2 | — |
| B11 總覽 | U8 | Dev 2 | — |
| B3 Octokit client | U9 | Dev 3 | PO（提供 repo、fork、token） |
| B5 Dependabot 匯入 | U10 | Dev 3 | QA（#19 假資料） |
| B8 開 Issue | U13 | Dev 3 | — |
| B10 回寫已修復 | U12 | Dev 3 | QA（#19 假資料） |
| B12 審查意見匯入與來源可擴充 | U11＋U15 | Dev 3 | PO（#23 帳號名稱） |
| B13 錯誤處理 | U14 | Dev 3 | QA（#19 各種錯誤的假資料） |
| B14 plugin 實驗功能 | U16 | Dev 3 | PO（#22 setup、#25 技術驗證） |

## 三條線（Program Board 簡表：同時進行的工作與它們之間的交接）

```
時間 →
Dev 1 : [B1 骨架]──[B2 版面＋詳細頁]──────────────[B7 列表]
Dev 2 : [B1 #6]─────────(等 B2)──[B4 狀態]──[B6 逾期]──[B9 表單]──[B11 總覽]
Dev 3 : [B1 介面]─[B3 Octokit]─[B5 匯入]─[B8 Issue]─[B10 回寫]─[B12 留言＋來源]─[B13 錯誤]─[B14 plugin]
PO/QA : [#22 setup、repo／fork／token]  [#19 假資料]  [#23 帳號名稱]  [#25 驗證]
```

交接點：

- B1 合併並經人確認骨架後，三條線才開始。
- B2 → Dev 2（B4、B6 都要 U3 的詳細頁）。Dev 2 等 B2 合併時，可以先寫 U6 的 Functional Design（設計文件不需要等程式）。
- B4 → Dev 3（B8、B10 都要 U6 的狀態規則）。
- B6 → Dev 1（B7 要 U5 的逾期判斷）。

## 工作量的觀察

Dev 3 有 7 個 Bolt，Dev 1 有 3 個、Dev 2 有 4 個，Dev 3 這條線最長。依 Q7 的回答，時間不夠時要放掉什麼不預先決定；到時候可以討論由提早完成的 Dev 協助，或延後 Should 的部分（例如 B14、U15）。分工的改變要更新 `docs/team-plan.md` 並由 PO 同意。

## 角色在 Construction 的職責

- **Dev**：負責自己 Bolt 的設計、程式、測試與 PR；改共用約定時依 `contract-summary.md` 的變更規則，請受影響 Unit 的負責人審。
- **PO 兼 QA**：提供外部前提（repo、token、帳號名稱、plugin setup），準備假 GitHub 資料（#19），在本機走完端到端驗收（#20）與無障礙檢查（#21）。
- **AI-DLC 主線推進者（Dev 1）**：在主線上執行 `/aidlc`，維護 `aidlc/` 下的紀錄；其他人不修改 `aidlc/` 下的檔案（`CLAUDE.md`）。
