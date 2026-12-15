# VulnTrack 排序理由與風險（Delivery Planning）

> 依據：`delivery-planning-questions.md` Q1～Q8（已確認）、`unit-of-work-dependency.md`、`contract-summary.md`、`stories.md`。
> **Bolt** 是一次從設計到寫完程式、最後能執行的建置過程，在本專案就是一條分支、一個 PR。**Walking skeleton（骨架）** 是第一個 Bolt：從頭走到尾的最薄可執行切片。

## 使用的方法

- **骨架優先**（Cockburn 的 walking skeleton）：`team.md` 規定第一個 Bolt 一定是骨架，人確認後才做其他。骨架同時把三位 Dev 共用的約定一次寫好，直接處理 Q6 最擔心的「共用部分衝突」。
- **風險優先**（Q1 A，參考 Cohn 的「先處理高風險、高價值」）：骨架之後，先做未知數最多、或最多 Unit 依賴的部分。
- **不用正式評分**（Q2 A）：不用 WSJF（Weighted Shortest Job First，把價值、急迫性、降低風險的程度加總後除以工作量）。理由：只有 16 個 Unit，依賴圖已經決定了大部分順序，評分的成本大於好處。
- **之後 Must 優先、Should 最後**：Should 故事（US1.5、US1.6、US4.5）與標為 Should 的驗收條件排在同一條線的後面。

## 排序的理由

| 決定 | 理由 |
|------|------|
| B1 骨架第一 | `team.md` 規定；也是唯一沒有依賴的 Unit |
| B1 內一次寫好 `src/contracts/`，三位 Dev 一起審 | Q6：最擔心三人同時改共用部分。共用的東西只在 B1 改一次，之後的 Bolt 依 `contract-summary.md` 只「新增」 |
| Dev 3 先 B3 Octokit → B5 匯入 | 真正的 GitHub（token 權限、Dependabot 資料格式）是最大的技術未知數；越早接通，越早發現約定不符 |
| #25 技術驗證在 Dev 3 等待依賴的空檔先做 | B14 是否要做取決於它；早知道結果，才能早決定是否改用手動登錄 |
| Dev 1 先 B2（U2＋U3） | U3 詳細頁被 U5、U6、U7、U13 依賴，是 Dev 2 與 Dev 3 的瓶頸 |
| Dev 2 先 B4 狀態流程、再 B6 逾期 | U6 被 U7、U8、U12、U13 依賴（4 個），U5 只被 U4、U8 依賴（2 個）；先做 U6 解開較多後續工作 |
| Dev 3 的 B8 開 Issue、B10 回寫在 B12 之前 | 都是 Must，且屬於 `vision.md` §5 端到端情境的主線（開 Issue → 修補 → 自動回寫） |
| B12 合併 U11＋U15 | Q8：兩者都是 S、都只依賴 U10、都是 Dev 3 的 |
| B13 錯誤處理在 B8 之後 | U14 依賴 U13；也要等主要同步步驟都在，整體測試才完整 |
| B14 最後 | Should、實驗功能、依賴外部驗證結果 |

## 與依賴圖的偏離

沒有偏離：每個 Bolt 只在它依賴的 Bolt 合併後才開始。合併的 U2＋U3、U11＋U15 在依賴圖中彼此沒有依賴、依賴相同。

## 風險清單

| # | 風險 | 影響 | 處理方式 | 最早發現於 |
|---|------|------|----------|------------|
| K1 | 三位 Dev 同時改共用的 `src/contracts/`、資料表、路由註冊造成衝突或返工（Q6） | 合併衝突、介面不一致 | B1 一次寫好共用約定並由三人一起審；各 Unit 的資料表與路由放在自己的檔案；破壞性變更同 PR 改完並請受影響的負責人審（`contract-summary.md`） | B1 |
| K2 | fine-grained token 權限不足或 GitHub 回應格式與約定不符 | B3、B5、B8、B10、B12 返工 | 風險優先，B3 第一個接真實 GitHub | B3 |
| K3 | Dev 3 這條線最長（7 個 Bolt） | 做不完 | Q7：不預先決定，到時候討論由其他 Dev 協助或延後 Should | B5 之後檢視 |
| K4 | Dev 2 在 B2 合併前沒有可開始的 Bolt | Dev 2 閒置 | B2 是小 Bolt 且排在 Dev 1 的第一個；Dev 2 先寫 U6 的 Functional Design | B1 合併時 |
| K5 | #25 技術驗證失敗 | B14 不做 | 改用 B9 的手動登錄（AC6.1.6） | #25 |
| K6 | 建立 Issue 時 GitHub 不會自動建立不存在的 label | B8 需要新增「確保 label 存在」的操作 | 在 B3 先驗證 | B3 |
| K7 | Contract Design 留下的已知風險 R-08～R-11（匯入專用的寫入操作、回寫加入外層交易、token 判斷分工的文字、審查結果訊息） | 對應 Unit 的設計不清楚 | 在 U1、U10、U12、U14、U16 各自的 Functional Design 中補齊 | B1、B5、B10、B13、B14 |
| K8 | 本機 Node.js 版本（目前 v22）與 `.nvmrc` 的 24 不一致 | 行為差異 | B1 開始前每位 Dev 都切換到 Node.js 24 | B1 |

## 時間不夠時

依 Q7 的回答，不預先決定要放掉什麼；在 B5 合併後與 PO 一起檢視進度再討論。可以考慮的項目是 Should 故事（US1.5、US1.6、US4.5）與 Must 故事中標為 Should 的驗收條件，但 Must 故事要完成，才能走完 `vision.md` §5 的端到端情境。
