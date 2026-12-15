# 使用者故事：AWS Security Agent 掃描功能

> 依據：`../requirements-analysis/requirements.md`（已核准）、`personas.md`、`user-stories-questions.md`（Q1～Q4 皆 A，彙整 `Looks correct`）。
> 本工作的故事細化並取代主線 US1.6、US1.7 的驗收條件（主線 15 分鐘逾時與後備去重已不適用，見需求 OQ3）。
> 人物：P-SEC 資安人員林資安。優先級採 MoSCoW；正式 MVP 範圍在 Delivery Planning 決定。

## 故事總覽

| ID | 故事 | 優先級 | 依賴 | 需要主線骨架 |
|----|------|--------|------|--------------|
| US1.1 | 上傳報告，把 finding 匯入成待分級漏洞 | Must | — | 是（路由、資料表、畫面） |
| US1.2 | 重複匯入或報告有瑕疵時不產生重複或錯誤資料 | Must | US1.1 | 否（領域邏輯可先以記憶體 store 完成） |
| US1.3 | 從漏洞連回它來自的掃描 | Must | US1.1、US2.1 | 是 |
| US2.1 | 查看掃描紀錄與報告摘要 | Must | US1.1 | 是 |
| US3.1 | 輸入目標 GitHub URL 開始自動掃描 | Should | US1.1、US2.1 | 是（領域部分可先做） |
| US3.2 | 自動掃描帶回細節並重用 AWS code review | Should | US3.1 | 否（領域部分） |
| US3.3 | 掃描失敗、逾時或平台重啟時看得懂原因與下一步 | Should | US3.1 | 否（領域部分） |
| US4.1 | 手動新增漏洞時可選來源「AWS Security Agent」 | Should | 主線 FR1.1 | 是 |

依使用流程排列：上傳匯入 → 去重與瑕疵處理 → 掃描紀錄 → 漏洞連回掃描 → 自動掃描 → 細節與重用 → 失敗處理 → 手動備案。

---

## US1 上傳報告匯入

### US1.1 上傳報告，把 finding 匯入成待分級漏洞 — Must

身為**資安人員**，我想要上傳 AWS Security Agent 的報告檔並填寫目標系統的 GitHub URL，讓平台把裡面的 finding 匯入成待分級漏洞，以便在 Claude Code 或 CLI 跑的掃描、以及逾時的大型 repo 掃描，結果都能進平台而不必手抄。[FR4.1、FR2.1、FR2.2、FR2.3][Q1]

- **AC1.1.1** Given 一份 `aws securityagent list-findings` 格式的報告，含 3 筆 `status` 為 `ACTIVE` 的 finding，目標 URL 為白名單內的 `https://github.com/opendiamonds/juice-shop` When 送出 Then 建立 1 筆方式「上傳」的掃描紀錄與 3 筆漏洞：來源「AWS Security Agent」、狀態「新發現」、待分級（曝露與攻擊程式「未判斷」）、受影響系統 `juice-shop`。[FR4.1、FR2.3]
- **AC1.1.2** Given finding 的 `riskLevel` 為 CRITICAL／HIGH／MEDIUM／LOW／其他值 When 匯入 Then 嚴重度分別為 Critical／High／Medium／Low／空白（待人補）；標題取 finding 名稱，合併空白後超過 200 字截斷；發現日期為 finding 建立時間換成本機日曆日，無法解析時用匯入當天（測試可指定「今天」）。[FR2.3]
- **AC1.1.3** Given 報告含 1 筆 `status` 不是 `ACTIVE` 的 finding When 匯入 Then 那一筆不建立漏洞。[FR2.2]
- **AC1.1.4** Given 沒有選檔或檔案為空／檔案超過 1 MB／不是 JSON 或格式不符 When 送出 Then 分別顯示「請選擇要上傳的報告檔」／「檔案超過 1 MB」（不讀內容）／「檔案不是有效的 AWS Security Agent 報告（JSON）」，不建立任何資料，不回 HTTP 500。[FR4.1、FR2.1]
- **AC1.1.5** Given finding 標題含 `<script>alert(1)</script>` When 在列表與詳細頁顯示 Then 以純文字顯示，不執行。[FR2.3、NFR4]
- **AC1.1.6** Given 「自動掃描」未啟用（`SECURITY_AGENT_ENABLED` 不是 `true`） When 上傳報告 Then 照常匯入。[FR4.1]

**INVEST**：可獨立交付（不依賴自動掃描）；畫面與路由需要主線骨架，解析與匯入邏輯已有 `report.ts`、`importer.ts`。

### US1.2 重複匯入或報告有瑕疵時不產生重複或錯誤資料 — Must

身為**資安人員**，我想要同一個 finding 不管匯入幾次都只有一筆，報告裡個別有問題的 finding 不影響其他筆，以便放心重複上傳或在自動掃描後補匯入。[FR2.4、FR2.5、FR2.8、FR4.2]

- **AC1.2.1** Given 同一份報告、同一個目標 repo 已匯入過 When 再匯入一次 Then 0 筆新建立，全部計為「已存在略過」。[FR2.4]
- **AC1.2.2** Given 目標 URL 為 `https://github.com/OpenDiamonds/Juice-Shop/` 與 `https://github.com/opendiamonds/juice-shop` When 先後匯入同一份報告 Then 視為同一個目標，第二次 0 筆新建立。[FR1.1、FR2.4]
- **AC1.2.3** Given 報告 3 筆中 1 筆沒有 `findingId` When 匯入 Then 建立 2 筆，掃描紀錄記「缺識別碼略過 1」。[FR2.5]
- **AC1.2.4** Given 寫入第 2 筆漏洞時資料庫寫入失敗 When 匯入 Then 這次的漏洞全部不寫入，掃描紀錄記「失敗」。[FR2.8]
- **AC1.2.5** Given 自動掃描逾時後，使用者上傳 `list-findings` 報告匯入了 5 筆 When 之後再自動掃描同一個 repo 並得到同樣 5 筆 Then 0 筆新建立。[FR4.2、FR2.4]

**INVEST**：可用記憶體 store 完整測試，不需要骨架。

### US1.3 從漏洞連回它來自的掃描 — Must

身為**資安人員**，我想要在漏洞詳細頁看到它來自哪一次掃描，並點進那筆掃描紀錄，以便追查漏洞的出處與當時的掃描結果。[FR2.7]

- **AC1.3.1** Given 一筆由掃描（自動或上傳）匯入的漏洞 When 開啟漏洞詳細頁 Then 顯示掃描編號，點擊後進到該掃描紀錄。[FR2.7]
- **AC1.3.2** Given 一筆手動新增的漏洞 When 開啟詳細頁 Then 不顯示掃描連結。[FR2.7]
- **AC1.3.3** Given 同一個 finding 在第二次掃描被計為「已存在略過」 When 開啟該漏洞 Then 仍連回第一次建立它的掃描。[FR2.4、FR2.7]

---

## US2 掃描紀錄

### US2.1 查看掃描紀錄與報告摘要 — Must

身為**資安人員**，我想要在「掃描」頁看到每次掃描的結果摘要，以便知道哪次掃描成功、帶進了多少新漏洞，以及失敗的原因。[FR3.1、FR3.2、FR3.3]

- **AC2.1.1** Given 還沒有任何掃描 When 開啟「掃描」頁 Then 顯示「還沒有掃描紀錄」。[FR3.3]
- **AC2.1.2** Given 有 3 筆掃描紀錄 When 開啟「掃描」頁 Then 新到舊排序，每筆顯示掃描編號、方式（自動／上傳）、目標 repo、開始與結束時間、狀態（完成／失敗／逾時）。[FR3.1、FR3.3]
- **AC2.1.3** Given 一次匯入含 Critical 1、High 2，其中 1 筆已存在 When 查看該掃描紀錄 Then 報告摘要為「Critical 1、High 2；新建立 2、已存在略過 1、缺識別碼略過 0」。[FR3.2]
- **AC2.1.4** Given 一次失敗的掃描 When 查看 Then 顯示失敗原因類別對應的繁體中文訊息，不顯示原始錯誤內容。[FR3.1、NFR6]
- **AC2.1.5** Given 一個自動掃描正在進行 When 開啟「掃描」頁 Then 該筆顯示「進行中」與開始時間。[FR3.3]

---

## US3 自動掃描（實驗功能）

### US3.1 輸入目標 GitHub URL 開始自動掃描 — Should

身為**資安人員**，我想要輸入目標系統的 GitHub URL，讓平台觸發 AWS Security Agent 對整個 repo 做完整掃描並把結果匯入，以便小型 repo 不必離開平台就能從掃描走到漏洞追蹤。[FR1.1、FR1.2、FR1.3、FR1.5、FR1.6、NFR1][Q1]

- **AC3.1.1** Given 未啟用，或已啟用但缺 `SECURITY_AGENT_SPACE_ID`／`SECURITY_AGENT_PLUGIN_DIR` When 開啟「掃描」頁 Then 「開始掃描」停用，並說明「自動掃描未啟用」或指出缺哪一個設定；「上傳報告」照常可用。[FR1.2]
- **AC3.1.2** Given URL 不是 `https://github.com/<owner>/<repo>`、owner 不在 `SECURITY_AGENT_ALLOWED_OWNERS`，或 owner／repo 是 `.`、`..`、以 `-` 開頭、以 `.git` 結尾 When 開始掃描 Then 拒絕並以繁體中文說明原因，不 clone、不啟動 Claude Code。[FR1.1、NFR1][Q3、R-02]
- **AC3.1.3** Given 假 cloner 成功、假 runner 回傳 2 筆 ACTIVE finding When 掃描完成 Then 掃描紀錄為「完成」、方式「自動」、有 commit，建立 2 筆待分級漏洞並連回這次掃描；`data/scans/<掃描編號>/` 已刪除。[FR1.3、FR1.5、FR1.9、FR2.7]
- **AC3.1.4** Given 被掃描的 repo 含 `.claude/settings.json`、`CLAUDE.md`、`.mcp.json` When 執行審查前 Then 這些檔案已刪除，並寫入 `.security-agent/config.json`（Agent Space 編號、區域）。[FR1.3]
- **AC3.1.5** Given 已有一個掃描進行中 When 再開始一個 Then 不啟動第二個，顯示「AWS Security Agent 掃描進行中」。[FR1.6]
- **AC3.1.6** Given 呼叫 Claude Code 時 Then 以參數陣列呼叫（不經 shell），子程序環境不含 `GITHUB_TOKEN`／`GH_TOKEN`，指示與參數不含使用者輸入的文字。[FR1.5、NFR1]

**INVEST**：純領域部分（`src/securityAgent/`）已可用假 cloner／runner／workspace 測試；路由與畫面等骨架。NFR2 已接受的風險（不收緊工具權限）不產生額外驗收條件。

### US3.2 自動掃描帶回細節並重用 AWS code review — Should

身為**資安人員**，我想要自動掃描匯入的漏洞帶有檔案、行號與修補建議，同一個 repo 每次掃描都用同一個 AWS code review，以便開發人員直接知道要改哪裡，AWS 上也不會累積一堆 code review。[FR2.6、FR1.4][Q3、R-01]

- **AC3.2.1** Given 自動掃描完成，細節取得成功 When 匯入 Then 每筆漏洞的說明含檔案路徑、起訖行號與修補建議，以純文字儲存，超過上限的部分截斷（上限在 Functional Design 依 OQ2 決定）。[FR2.6、NFR4]
- **AC3.2.2** Given 細節取得失敗 When 匯入 Then 仍以摘要匯入，掃描紀錄註明「細節取得失敗」，狀態仍為「完成」。[FR2.6]
- **AC3.2.3** Given 上傳的報告含細節欄位／不含細節欄位 When 匯入 Then 有細節就一起帶入／只匯入摘要。[FR2.6]
- **AC3.2.4** Given `opendiamonds/juice-shop` 已記錄 code review 編號 When 再次掃描 Then plugin 設定帶入該編號，不新增 code review。[FR1.4]
- **AC3.2.5** Given 第一次掃描某 repo，plugin 已建立 code review 並回報編號，但掃描之後逾時或失敗 When 掃描結束 Then 平台仍記下該 repo 對應的 code review 編號。[FR1.4][Q3、R-01]
- **AC3.2.6** Given 記下的 code review 編號在 AWS 已不存在 When 掃描 Then 該次失敗並說明原因，平台清除這筆對應，下次掃描重新建立。[FR1.4]

### US3.3 掃描失敗、逾時或平台重啟時看得懂原因與下一步 — Should

身為**資安人員**，我想要掃描失敗或逾時時看到具體原因與下一步，而且不會產生半套資料，以便知道是環境問題、repo 問題，還是該改用上傳報告。[FR1.7、FR1.8、FR1.9、NFR5、NFR6][Q2]

- **AC3.3.1** Given clone 失敗／找不到 Claude Code／plugin 回報 `SETUP_MISSING`／AWS 掃描工作 `SCAN_FAILED`／Claude Code 回報錯誤／輸出格式不符 When 掃描結束 Then 掃描紀錄為「失敗」，各自顯示對應的繁體中文原因（例如「clone 失敗：請確認 repo 存在且為公開」「AWS Security Agent 尚未設定…請先在 Claude Code 中完成 setup」），不建立漏洞，不回 HTTP 500。[FR1.8、FR1.3]
- **AC3.3.2** Given 掃描執行到第 60 分鐘仍未完成（測試以注入的逾時值模擬） When 逾時 Then 本機 Claude Code 被中止，掃描紀錄為「逾時」、0 筆漏洞，顯示 AWS 掃描工作編號（拿得到時）與「AWS 上的掃描可能仍在進行，完成後可以用『上傳報告』匯入結果」。[FR1.7]
- **AC3.3.3** Given 任何結果（成功、失敗、逾時） When 掃描結束 Then `data/scans/<掃描編號>/` 已刪除；刪除前確認該路徑解析後仍在 `data/scans/` 之下，否則不刪並記錄原因類別。[FR1.9][Q3、R-02]
- **AC3.3.4** Given 平台在掃描進行中重新啟動 When 平台再次啟動 Then 該掃描紀錄改為「失敗」、原因「平台重新啟動」，殘留的工作目錄被清除，可以再開始新的掃描。[A3][Q2]
- **AC3.3.5** Given 任一掃描結束 When 寫 log Then 只記掃描編號、目標 repo、狀態與原因類別，不含 token、finding 內容或程式碼片段。[NFR5]

---

## US4 手動登錄（備案）

### US4.1 手動新增漏洞時可選來源「AWS Security Agent」— Should

身為**資安人員**，我想要在自動掃描與上傳都不能用時，手動新增漏洞並選來源「AWS Security Agent」，以便仍能追蹤那些漏洞。[FR5.1]

- **AC4.1.1** Given 手動新增漏洞表單 When 打開來源選單 Then 有「AWS Security Agent」，名稱與匯入漏洞的來源名稱一致（取自同一份來源清單）。[FR5.1]
- **AC4.1.2** Given 手動新增來源「AWS Security Agent」的漏洞 When 儲存 Then 不連到任何掃描紀錄，之後匯入同一個 finding 不會被視為重複（手動漏洞沒有 finding 識別碼）。[FR5.1、FR2.4]

**INVEST**：表單屬主線 US1.x；本故事只確認來源清單一致，工作量小。

---

## 不做（Won't Have，這次）

- 由平台自行壓縮與上傳程式碼、收緊 Claude Code 工具權限（需求第 6 節、NFR2）。
- 差異掃描、非預設分支、私有 repo、排程掃描、多個掃描並行。
- 逾時時要求 AWS 停止掃描，或逾時後由平台自動取回結果。
- 缺識別碼時的後備去重。
