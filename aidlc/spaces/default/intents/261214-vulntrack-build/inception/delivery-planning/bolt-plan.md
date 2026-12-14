# VulnTrack Bolt 計畫（Delivery Planning）

> 依據：`delivery-planning-questions.md` Q1～Q8（已確認）、`unit-of-work.md`、`unit-of-work-dependency.md`、`unit-of-work-story-map.md`、`components.md`（元件與負責 Dev）、`contract-summary.md`、`team.md`（Way of Working、Walking Skeleton、Deployment）、`docs/team-plan.md`。
> **Bolt** 是一次從設計到寫完程式、最後能執行的建置過程；在本專案，一個 Bolt 就是從最新 `main` 開的一條短分支、一個 PR，在 GitHub 上 squash 合併（`team.md`）。**Walking skeleton（骨架）** 是第一個 Bolt：從頭走到尾的最薄可執行切片，人確認後才做其他 Bolt。
> 本計畫記錄「為什麼這樣排」；實際建置時由依賴圖（`unit-of-work-dependency.md`）決定哪些 Unit 可以開始。合併 Unit 只影響 PR 怎麼包，不改依賴。

## 共通的完成條件（每個 Bolt 都適用）

- `npm test` 全綠、`npx tsc --noEmit` 無錯誤、Prettier 與 ESLint 通過（`team.md`）。
- 該 Bolt 涵蓋的故事，其驗收條件都有測試；測試用假 GitHub client、獨立的記憶體 SQLite、可注入的「今天」（NFR1）。
- 符合 `contract-summary.md` 的約定；新增的 `notice` 代碼、原因代碼、資料表欄位依約定的「新增」規則處理。
- 一個 PR，說明列出涵蓋的 Issue 與受影響的 Unit；在 GitHub 上 squash 合併進 `main`。

## Bolt 順序

| 順序 | Bolt | Unit | Issue | Dev | 依賴的 Bolt | 骨架 |
|------|------|------|-------|-----|-------------|------|
| 1 | B1 骨架 | U1 | #1、#2、#6 | Dev 1（Dev 2 寫 #6；Dev 3 一起定 `GitHubClient`） | — | ✅ |
| 2 | B2 版面與詳細頁 | U2＋U3 | #3、#4 | Dev 1 | B1 | |
| 3 | B3 Octokit client | U9 | #11 | Dev 3 | B1 | |
| 4 | B4 狀態流程 | U6 | #8 | Dev 2 | B2 | |
| 5 | B5 Dependabot 匯入 | U10 | #12 | Dev 3 | B3 | |
| 6 | B6 逾期判斷 | U5 | #7 | Dev 2 | B2 | |
| 7 | B7 列表篩選排序分頁 | U4 | #5 | Dev 1 | B6 | |
| 8 | B8 開 Issue | U13 | #15 | Dev 3 | B2、B3、B4 | |
| 9 | B9 新增與編輯表單 | U7 | #9 | Dev 2 | B2、B4 | |
| 10 | B10 回寫已修復 | U12 | #14 | Dev 3 | B4、B5 | |
| 11 | B11 總覽 | U8 | #10 | Dev 2 | B4、B6 | |
| 12 | B12 審查意見匯入與來源可擴充 | U11＋U15 | #13、#17 | Dev 3 | B5 | |
| 13 | B13 錯誤處理 | U14 | #16 | Dev 3 | B5、B8 | |
| 14 | B14 plugin 實驗功能 | U16 | #25、#26 | Dev 3 | B5（且 #25 技術驗證通過） | |

順序欄是「最早可以開始」的大致先後；B1 合併並經人確認後，三位 Dev 各自一條線同時進行（Q4），每人一次做一個 Bolt，依賴的 Bolt 合併進 `main` 後才開下一條分支。各線的順序：

- Dev 1：B1 → B2 → B7
- Dev 2：（B1 中寫 #6）→ B4 → B6 → B9 → B11
- Dev 3：（B1 中一起定介面）→ B3 → B5 → B8 → B10 → B12 → B13 → B14；#25 技術驗證在等待依賴的空檔就先做（Q1）

## 各 Bolt 說明

### B1 骨架（U1）✅ walking skeleton

- **涵蓋**：專案初始化（已在 `unit/project-init` 分支完成）、Hono app 與組裝處 `createApp(deps)`、漏洞表與自動補欄位、種子資料、`TriageRules` 的優先級與期限、列表、`GitHubClient` 介面與假 client、最小同步 `skeletonSync`、最小訊息區、`src/contracts/` 全部共用約定（`contract-summary.md` C1～C14 的型別）。
- **證明的架構部分**：瀏覽器 → Hono 路由 → 服務 → `VulnRegistry` → SQLite，以及 `POST /sync` → `GitHubSync` → 假 `GitHubClient` → 寫入，全部接通。
- **完成條件**：共通條件，加上：`npm run dev` 開 `http://127.0.0.1:3000` 看到繁體中文列表與 P1～P4 種子資料；按「同步 GitHub」後列表多一筆待分級漏洞並顯示同步成功訊息；至少一個經 `app.request()` 的測試；`src/contracts/` 經三位 Dev 一起審過（Q6）。
- **驗證**：`npm test && npx tsc --noEmit`，再由人開頁面確認畫面與同步結果（`team.md`）。人核准骨架檢查點後，才開始其他 Bolt。
- **信心假設**：三位 Dev 共用的約定（型別、資料表、路由註冊、組裝方式）足以讓之後的 Bolt 各自開發而不互相改到對方的檔案。
- **展示**：開頁面、看列表、按同步、看到新的一筆。

### B2 版面與詳細頁（U2＋U3）

- **完成條件**：共通條件；所有頁面套用共同版面與 `style.css`（含窄螢幕）；`GET /vulns/:id` 顯示 S2-a、S2-d、S2-e；不存在的 id 回 404 與 S6。
- **信心假設**：詳細頁的區塊位置（變更狀態、開 Issue、逾期標籤）預留得夠，B4、B6、B8 加進來時不用改版面。
- **展示**：從列表點進一筆漏洞、輸入不存在的 id 看到 404 頁。

### B3 Octokit client（U9）

- **完成條件**：共通條件；`GitHubClient` 四個操作的 Octokit 實作、10 秒逾時、HTTP 錯誤轉成 `GitHubErrorKind`；`src/server.ts` 改用真實 client。
- **信心假設**：fine-grained token 的權限（Issues 讀寫、Pull requests 唯讀、Dependabot alerts 唯讀）足夠，真實回應能轉成約定的型別。這是 Q1 選風險優先的主要原因。
- **展示**：對示範 fork 手動執行一次讀取（不在測試中），確認取得警示。

### B4 狀態流程（U6）

- **完成條件**：共通條件；`StatusWorkflow` 表格式測試（P1 不可接受風險、新發現不能直接關閉等）；`status_changes` 表；詳細頁的變更狀態區塊與紀錄。
- **信心假設**：狀態規則能用一份純函式同時服務畫面、編輯、同步回寫與開 Issue 四個呼叫端。
- **展示**：把一筆漏洞改成處理中、已修復、已關閉，看到紀錄；P1 選接受風險被拒。

### B5 Dependabot 匯入（U10）

- **完成條件**：共通條件；`DependabotConnector`、`VulnImport`、正式 `GitHubSync` 取代 `skeletonSync`；同步兩次不重複；取回失敗不寫入；同步鎖。
- **信心假設**：「先全部取回、再一次寫入」的同步結構可以讓 B10、B12、B13 只加步驟、不改結構。
- **展示**：對示範 fork 同步，匯入 Dependabot 警示；再同步一次，筆數不變。

### B6 逾期判斷（U5）

- **完成條件**：共通條件；`isOverdue` 表格式測試（P1 第 3 天不逾期、第 4 天逾期、已關閉不逾期）；列表與詳細頁顯示逾期標籤。
- **信心假設**：以注入的「今天」計算逾期，測試完全可重現。
- **展示**：注入不同的今天，看到逾期標籤出現與消失。

### B7 列表篩選排序分頁（U4）

- **完成條件**：共通條件；依優先級、狀態、來源、逾期、待分級篩選；每頁 50 筆；沒有符合條件時的畫面；1,000 筆 1 秒內（NFR10）。
- **信心假設**：列表查詢在 1,000 筆時仍夠快，不需要另外的快取。
- **展示**：篩選「P1＋逾期」、翻頁。

### B8 開 Issue（U13）

- **完成條件**：共通條件；開 Issue、P1～P4 label、已有 Issue 不重開、建立中鎖；逾時提示先到 GitHub 確認。
- **信心假設**：建立 Issue 時 GitHub 會自動建立不存在的 label（`contract-summary.md` Open questions）。
- **展示**：在示範 fork 開一則 Issue，再按一次看到「已有 Issue」。

### B9 新增與編輯表單（U7）

- **完成條件**：共通條件；新增與編輯、zod 驗證、400 保留輸入、補齊待分級欄位、來源可選手動或 AWS Security Agent（AC6.1.6，也是 B14 的備案）。
- **信心假設**：編輯經 `StatusWorkflow.checkEdit` 檢查後，規則不會因入口不同而不一致。
- **展示**：新增一筆、故意填錯看到錯誤摘要、補齊一筆待分級漏洞。

### B10 回寫已修復（U12）

- **完成條件**：共通條件；同步時把被已合併 PR 關閉的 Issue 對應漏洞改成已修復並留紀錄；Issue 手動關閉時狀態不變；狀態已被人改掉時略過。
- **信心假設**：GitHub 能可靠判斷 Issue 是被已合併的 PR 關閉。
- **展示**：在示範 fork 以 PR 關閉 Issue 後同步，漏洞變成已修復。

### B11 總覽（U8）

- **完成條件**：共通條件；各優先級未關閉數、逾期數、待分級數、平均修補天數（沒有時顯示「—」）；1,000 筆 1 秒內。
- **信心假設**：總覽計算可以完全不經 HTTP 測試。
- **展示**：開總覽頁，數字與列表篩選結果一致。

### B12 審查意見匯入與來源可擴充（U11＋U15）

- **完成條件**：共通條件；依帳號名稱匯入 AWS Security Agent 的 PR 審查意見（帳號未設定時提示）；這一步失敗不寫入；加一個假來源的測試，分級、狀態、總覽的測試不需修改即通過（NFR7）。
- **信心假設**：加來源只需要在 `SourceCatalog` 加一筆並寫一個連接器。
- **展示**：同步後看到來源為 AWS Security Agent 的漏洞。

### B13 錯誤處理（U14）

- **完成條件**：共通條件；沒有 token 時同步與開 Issue 按鈕停用、其他功能照常；同步失敗顯示分類後的原因、資料不變；開 Issue 失敗顯示原因；GitHub 錯誤不回 500。
- **信心假設**：每種 GitHub 錯誤都能被分類並顯示看得懂的原因，不洩漏 token。
- **展示**：把 token 改錯後同步，看到「token 無效」；拿掉 token 看到按鈕停用。

### B14 plugin 實驗功能（U16）

- **前提**：#25 技術驗證通過（PO 先完成 #22 setup）。驗證失敗就改用 B9 的手動登錄，這個 Bolt 不做。
- **完成條件**：共通條件；runner 介面與假 runner、背景執行、同時只能一個、15 分鐘逾時、zod 驗證輸出、去重匯入、A17 安全限制；預設關閉。
- **信心假設**：Claude Code 非互動模式能穩定跑完 plugin 審查並輸出可解析的結果。
- **展示**：開啟實驗功能，按「執行 AWS Security Agent 審查」，完成後看到匯入的漏洞。

## 與依賴圖的對照

每個 Bolt 的「依賴的 Bolt」都只包含它的 Unit 在 `unit-of-work-dependency.md` 中依賴的 Unit 所在的 Bolt，沒有違反依賴方向。合併的兩組（U2＋U3、U11＋U15）彼此沒有依賴、依賴相同，合併後不影響其他 Bolt 的依賴。
