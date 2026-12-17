# Bolt 分工（Dev 2：分級與狀態規則）

> **Bolt** 是一次建置：把一部分工作從設計做到可執行的程式，一個 Bolt 對應一條分支、一個 PR。
> **Mob** 指一起做同一件事的小組。這份工作的 mob 只有彥煒，加上 AI 開發助手（aidlc-developer-agent）。
> 這個 scope 沒有跑 Team Formation，所以沒有另外組隊。

| Bolt | Unit | 建置者 | 需要誰看過 | 依據 |
|------|------|--------|------------|------|
| Bolt 1 `priority-rules` | U1 | 彥煒＋aidlc-developer-agent | 彥志：列表頁呼叫 `classify`、`computeDueDate`，以及共用型別 | `docs/team-roles.md` 中 Dev 2 負責 #6～#10；team-practices 檔案範圍 |
| Bolt 2 `status-rules` | U3 | 彥煒＋aidlc-developer-agent | 金泓：同步來源與拒絕的處理；彥志：詳細頁的狀態選單 | 同上 |
| Bolt 3 `overdue` | U2 | 彥煒＋aidlc-developer-agent | 彥志：列表與總覽的逾期顯示 | 同上 |

- **檔案範圍**：只改 `src/domain/` 與對應的測試。列表頁要接上 U1，那是彥志的檔案，由彥志修改，或經他同意後再改。D.C 可以補測試與 `test/fixtures/`。[team-practices]
- **溝通方式**：開 PR 前，在 PR 說明中列出公開函式與型別的變動，並請上表的組員看過。要改共用型別前，先和彥志、金泓協調。[Contract Design Q3]
- **測試做法**：採 test-after，每完成一層規則，就寫並執行那一層的測試。[team-practices Testing Posture]
