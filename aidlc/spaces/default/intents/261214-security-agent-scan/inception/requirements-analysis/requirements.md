# 需求：AWS Security Agent 掃描功能（261214-security-agent-scan）

> 依據：主線工作已核准的 FR4.9、FR4.10、FR4.11、A17、OQ4（`aidlc/spaces/default/intents/261214-vulntrack-build/inception/requirements-analysis/requirements.md`）、技術驗證（`docs/spikes/oq4-security-agent-plugin.md`）、程式知識庫（`aidlc/spaces/default/codekb/vulntrack/`）、團隊做法（`../practices-discovery/team-practices.md`），以及本階段訪談 Q1～Q7（`requirements-analysis-questions.md`，人已確認 `Looks correct`）。
> 深度：Standard；測試策略：Minimal；scope：workshop。

## 1. 意圖分析

VulnTrack 是在漏洞來源之上的統一管理平台：不管漏洞來自哪個工具，都統一排優先級、追修補期限。AWS Security Agent 是其中一個漏洞來源，不是本專案 PR 的合併關卡。

這份工作要讓使用者把「目標系統」的 GitHub URL 交給平台，平台觸發 AWS Security Agent 掃描，再把結果變成 VulnTrack 裡待分級的漏洞，不必手動抄寫；自動掃描不可用時，可以上傳報告或手動登錄。

- **目標**：從「掃描」到「漏洞進入追蹤」不需要人工轉錄；同一個 finding 不重複建立；掃描失敗時資料不受影響、原因看得懂。
- **類型**：既有程式的功能擴充（brownfield）。純領域模組 `src/securityAgent/` 已存在（見 `codekb/vulntrack/component-inventory.md`、`architecture.md`），HTTP 路由、資料表與畫面要等主線骨架（彥志）合併後接上（`team-practices.md` Walking Skeleton）。
- **複雜度**：Standard。外部依賴多（git、Claude Code CLI、plugin、AWS 認證），單人本機使用。

## 2. 功能需求

### FR1 依目標系統的 GitHub URL 自動掃描（實驗功能）

- **FR1.1 目標 URL 驗證**：只接受 `https://github.com/<owner>/<repo>` 格式；owner 必須在 `.env` 的 `SECURITY_AGENT_ALLOWED_OWNERS` 白名單內；owner 與 repo 名稱只允許英數、`-`、`_`、`.`。[主線 FR4.9、A17]
  - Given URL 不是上述格式，或 owner 不在白名單 When 開始掃描 Then 拒絕並以繁體中文說明原因，不 clone、不啟動掃描。
  - Given `https://github.com/OpenDiamonds/Juice-Shop/` When 開始掃描 Then 正規化後與 `opendiamonds/juice-shop` 視為同一個目標（大小寫、結尾斜線不影響去重）。
- **FR1.2 啟用開關**：自動掃描預設關閉，只有 `.env` 設 `SECURITY_AGENT_ENABLED=true` 才啟用。[主線 FR4.9、A17]
  - Given 未啟用 Then 「開始掃描」按鈕停用並說明原因；「上傳報告」與其他功能照常。
  - Given 已啟用但缺 `SECURITY_AGENT_SPACE_ID` 或 `SECURITY_AGENT_PLUGIN_DIR` Then 「開始掃描」停用並指出缺哪一個設定。
- **FR1.3 準備掃描**：平台把目標 repo 預設分支的最新版本淺層 clone（`--depth 1`、單一分支、不帶 tag、不提示輸入帳密、子程序不帶 GitHub token）到 `data/scans/<掃描編號>/`；clone 後先刪除 repo 內的 Claude Code 設定（`.claude/`、`CLAUDE.md`、`CLAUDE.local.md`、`.mcp.json`、舊的 `.security-agent/`），再寫入 plugin 設定 `.security-agent/config.json`（Agent Space 編號、區域，以及 FR1.4 的 code review 編號），讓 plugin 不會自己執行 setup 建立 AWS 資源。[主線 FR4.9、OQ4、技術驗證]
  - Given clone 失敗（repo 不存在、私有、網路錯誤） Then 掃描紀錄為「失敗」，原因「clone 失敗：請確認 repo 存在且為公開」。
  - Given 被掃描的 repo 內含 `.claude/settings.json` Then 執行審查前該檔已被刪除，審查用的 Claude Code 不會載入它。
- **FR1.4 重用 AWS code review**：同一個目標 repo（正規化後的 `owner/repo`）重用同一個 AWS code review。平台記住每個目標 repo 對應的 code review 編號，掃描前寫進 plugin 設定；第一次掃描某個 repo 時由 plugin 建立，完成後平台記下它的編號。[Q7]
  - Given `opendiamonds/juice-shop` 已有記錄的 code review 編號 When 再次掃描 Then plugin 設定帶入該編號，AWS 上不新增 code review。
  - Given 記下的 code review 編號在 AWS 已不存在 Then 該次掃描失敗並說明原因，平台清除這筆對應，下次掃描重新建立。
- **FR1.5 觸發審查**：平台以參數陣列（不經過 shell）呼叫本機的 Claude Code CLI 非互動模式，以 `--plugin-dir` 載入 `aws-agents-for-devsecops` plugin、只讀使用者層級設定、不載入 repo 的 MCP 設定，由 plugin 對整個 repo 執行完整掃描；Claude Code 的指示與參數由程式固定組成，不含使用者輸入。[主線 FR4.9、A17、技術驗證]
- **FR1.6 同時只跑一個**：同一時間只允許一個自動掃描。[主線 FR4.9]
  - Given 已有一個掃描進行中 When 又開始一個 Then 不啟動第二個，顯示「AWS Security Agent 掃描進行中」。
- **FR1.7 逾時**：自動掃描固定 60 分鐘逾時；逾時時平台中止本機的 Claude Code，不建立任何漏洞。掃描紀錄狀態為「逾時」，顯示 AWS 的掃描工作編號（拿得到時），並提示「AWS 上的掃描可能仍在進行，完成後可以用『上傳報告』匯入結果」。平台不要求 AWS 停止掃描。[Q1、Q5]
  - Given 掃描執行到第 60 分鐘仍未完成 Then 掃描紀錄為「逾時」，0 筆漏洞，工作目錄已刪除。
- **FR1.8 失敗分類**：clone 失敗、找不到 Claude Code、Agent Space 未設定（plugin 回報 `SETUP_MISSING`）、AWS 掃描工作失敗（`SCAN_FAILED`）、Claude Code 回報錯誤、逾時、輸出格式不符，各自顯示對應的繁體中文原因；一律不建立任何漏洞，不回 HTTP 500。[主線 FR4.9]
- **FR1.9 清理**：不論成功或失敗，掃描結束後刪除 `data/scans/<掃描編號>/`；刪除只限掃描根目錄之下。[主線 A17]

### FR2 解析結果並匯入為漏洞

- **FR2.1 驗證**：審查輸出與上傳的報告一律當成不受信任的資料：先檢查大小（1 MB 上限），再解析 JSON，以 zod 驗證後才使用。格式至少支援 `aws securityagent list-findings` 的輸出（`findingsSummaries[]`）。[主線 FR4.11、A17]
- **FR2.2 只匯入有效的 finding**：只匯入 `status` 為 `ACTIVE` 的 finding。[codekb `component-inventory.md` Mapping]
- **FR2.3 對應欄位**：每筆 finding 匯入為一筆漏洞：來源「AWS Security Agent」、狀態「新發現」、待分級（曝露與攻擊程式為「未判斷」）；嚴重度依 `riskLevel` 對應（CRITICAL／HIGH／MEDIUM／LOW → Critical／High／Medium／Low，其他值留空待人補）；標題取 finding 名稱，合併空白後超過 200 字截斷；受影響系統為 repo 名稱；發現日期為 finding 建立時間換成本機日曆日（無法解析時用匯入當天）。[主線 FR4.9]
  - Given finding 標題含 `<script>` Then 畫面以純文字顯示，不執行（NFR4）。
- **FR2.4 去重**：以「目標 repo（正規化）＋ finding 識別碼」去重；已存在的 finding 不重複建立，計為「已存在略過」。[主線 FR4.9]
  - Given 同一份報告匯入兩次 Then 第二次 0 筆新建立，全部計為已存在略過。
- **FR2.5 識別碼必填**：finding 缺識別碼時，那一筆略過並計為「缺識別碼略過」，其他照常匯入；不使用「repo＋檔案＋行號＋標題」的後備去重。[Q4]
  - Given 報告 3 筆中 1 筆沒有 `findingId` Then 匯入 2 筆，掃描紀錄記「缺識別碼略過 1」。
- **FR2.6 帶入細節**：自動掃描完成後，平台另取每筆 finding 的細節（檔案路徑、起訖行號、修補建議），寫進漏洞的說明；上傳報告只要求摘要格式，報告中有這些細節就一起帶入，沒有就只匯入摘要。說明一律以純文字儲存與顯示，長度設上限。[Q3]
  - Given 細節取得失敗 Then 仍以摘要匯入，掃描紀錄註明「細節取得失敗」，不視為整次掃描失敗。
- **FR2.7 連回掃描紀錄**：每筆匯入的漏洞記下來自哪一次掃描（掃描編號），漏洞詳細頁可連到該掃描紀錄。[主線 FR4.9]
- **FR2.8 全有或全無**：同一次掃描的漏洞與掃描紀錄在同一個交易中寫入；任一筆寫入失敗就全部不寫入，掃描紀錄改記「失敗」。[codekb `component-inventory.md` Importer]

### FR3 掃描紀錄

- **FR3.1 欄位**：每次掃描（自動或上傳）建立一筆掃描紀錄：掃描編號、方式（自動／上傳）、目標 repo、commit（上傳時為空）、開始與結束時間、狀態（完成／失敗／逾時）、失敗原因類別、AWS 掃描工作編號（拿得到時）、報告摘要。[主線 FR4.9、Q5]
- **FR3.2 報告摘要**：記各嚴重度的 finding 數，以及新建立、已存在略過、缺識別碼略過的筆數，例如「Critical 1、High 2；新建立 2、已存在略過 1、缺識別碼略過 0」。[Q6]
- **FR3.3 掃描頁列表**：「掃描」頁列出掃描紀錄，新到舊排序；沒有紀錄時顯示「還沒有掃描紀錄」。進行中的掃描顯示「進行中」與開始時間。[主線 mockups S7]

### FR4 手動上傳 AWS Security Agent 報告

- **FR4.1 上傳**：使用者在「掃描」頁選擇報告檔（JSON），並填目標系統的 GitHub URL（同 FR1.1 白名單）。平台建立一筆方式為「上傳」的掃描紀錄，依 FR2 匯入並去重。不受 `SECURITY_AGENT_ENABLED` 影響。[主線 FR4.11]
  - Given 一份含 3 筆有效 finding 的報告 Then 建立 1 筆掃描紀錄（上傳）與 3 筆待分級漏洞。
  - Given 沒有選檔或檔案為空 Then 顯示「請選擇要上傳的報告檔」，不建立資料。
  - Given 檔案超過 1 MB Then 不讀內容，顯示「檔案超過 1 MB」，不建立資料。
  - Given 檔案不是 JSON 或格式不符 Then 顯示「檔案不是有效的 AWS Security Agent 報告（JSON）」，不建立資料。
- **FR4.2 逾時後補匯入**：FR1.7 逾時後，使用者用 `aws securityagent list-findings` 取得的報告可經 FR4.1 匯入；同一個 finding 不會因為之後再自動掃描而重複建立（FR2.4）。[Q5]

### FR5 手動登錄（備案）

- **FR5.1**：沿用主線 FR1.1／FR4.10：手動新增漏洞時來源可選「AWS Security Agent」，作為 FR1、FR4 都無法使用時的備案。本工作不改變該表單，只確認來源清單一致。[主線 FR4.10]

## 3. 非功能需求

- **NFR1 安全邊界**：沿用主線 A17：預設關閉、白名單、只 clone 到掃描工作目錄並在結束後刪除、子程序以參數陣列呼叫、使用者輸入只有已驗證的 owner／repo、被掃描的程式碼與 finding 一律當成不受信任的資料、輸出以 zod 驗證後才寫入、同時只跑一個、上傳 1 MB 上限且只收 JSON。
- **NFR2 已接受的風險（PO 決定 2026-12-14，Q2）**：Claude Code 的可用工具維持目前的清單，不另收緊。已知若被掃描的 repo 含提示注入，可能被利用的地方：`zip` 的 `-TT` 參數可執行任意指令；`aws s3api put-object` 可把檔案傳到任意 bucket；`aws securityagent` 包含刪除類指令。緩解：自動掃描預設關閉、只掃白名單內的 repo、執行前刪除 repo 內的 Claude Code 設定、指示要求忽略 repo 內的指示。本風險在報告與 `docs/spikes/oq4-security-agent-plugin.md` 中說明，日後可再評估改由平台自行壓縮與上傳。
- **NFR3 可測試性**：測試一律使用假的 cloner、runner、workspace 與記憶體 store，不呼叫真的 git、Claude Code、AWS 或 GitHub；「今天」、掃描編號、逾時可注入。真實外部程式的驗證只用 `scripts/scan-once.ts` 手動執行，不放進 `npm test`；`scripts/` 納入型別檢查。（`team-practices.md` Testing Posture）
- **NFR4 顯示安全**：finding 標題、說明、細節一律以純文字顯示（HTML 跳脫），不執行任何標記。
- **NFR5 記錄**：log 不寫 token、個資、finding 內容或程式碼片段；只記掃描編號、目標 repo、狀態與原因類別。
- **NFR6 文字**：使用者看得到的文字一律繁體中文；失敗原因用固定的原因類別對應固定訊息。

## 4. 限制

- 固定技術棧：TypeScript strict、Node.js 24、npm、Hono＋Hono JSX、Drizzle＋better-sqlite3、zod、Vitest；不引入 agent 框架套件；平台程式本身不直接呼叫 AWS API，掃描經由 Claude Code CLI 間接執行（主線第 6 節例外條款）。
- 啟用自動掃描需要本機已安裝 git、Claude Code CLI、`aws-agents-for-devsecops` plugin 與 AWS 認證，且 Agent Space、IAM role、S3 bucket 已由人事先在 Claude Code 中完成 setup（主線 OQ4）。
- HTTP 路由、資料表與畫面依賴主線骨架；骨架合併前，本工作的 PR 以堆疊 PR 開在上游分支上（`team-practices.md` Way of Working）。
- 每次 AWS Security Agent 掃描會產生 AWS 費用。

## 5. 假設

- **A1** `aws securityagent list-findings` 的每筆 finding 一定有 `findingId`（Lab 實測與 CLI 輸出皆如此）；缺識別碼只會出現在人工編輯過的報告，因此略過並計數即可（FR2.5）。
- **A2** 單人本機使用，不處理多人同時掃描或編輯的衝突；同時只跑一個掃描（FR1.6）即可避免重複匯入。
- **A3** 平台重新啟動時，進行中的掃描視為中斷：該掃描紀錄改記「失敗」（原因「平台重新啟動」），工作目錄於下次啟動時清除。理由：掃描在記憶體中追蹤，重啟後無法接續。
- **A4** code review 對應表以目標 repo（正規化後的 `owner/repo`）為鍵，存在 VulnTrack 的資料庫中；換 Agent Space 時對應表需清除。
- **A5** 60 分鐘逾時對大型 repo 可能不夠（Lab 實測 juice-shop 完整掃描超過 60 分鐘）；這種情況依 FR1.7、FR4.2 改走上傳報告，人已接受（Q1、Q5）。

## 6. 不包含

- 由平台自行壓縮、上傳程式碼或直接呼叫 AWS API（技術驗證的選項 B）；本版維持由 Claude Code 執行 plugin（PO 決定 2026-12-14）。
- 收緊 Claude Code 工具權限（Q2，列為已接受的風險 NFR2）。
- 差異掃描（diff scan）、掃描非預設分支、私有 repo。
- 平台逾時時要求 AWS 停止掃描，或逾時後由平台自動取回結果（Q5）。
- finding 缺識別碼時的後備去重（Q4）。
- 排程或定期自動掃描、多個掃描並行。
- 匯入 CodeMender 等其他工具的結果（之後的版本）。

## 7. 待決問題

- **OQ1** 逾時後若使用者再次自動掃描同一個 repo，而 AWS 上前一次的掃描工作仍在進行：plugin 是否能在同一個 code review 上啟動新的掃描工作，要在實測時確認；不能時應顯示什麼訊息，在 Functional Design 決定。
- **OQ2** `batch-get-findings` 修補建議的長度與格式，要以實際結果確認說明欄位的長度上限（FR2.6）。
- **OQ3** 主線 `requirements.md` 的 FR4.9（15 分鐘逾時、後備去重鍵）與 A17（不允許任意 shell）已被本份需求取代，需由 PO 開 PR 同步主線文件，避免兩份需求不一致。

## Sources

- Initial description: 我開獨立的需求流程與骨架功能分開 [desc]
- Workflow-selected scope: workshop [scope]
- 主線已核准需求 FR1.1、FR4.9、FR4.10、FR4.11、A17、OQ4：`aidlc/spaces/default/intents/261214-vulntrack-build/inception/requirements-analysis/requirements.md`
- 技術驗證與 PO 決定（選項 A）：`docs/spikes/oq4-security-agent-plugin.md`
- 程式知識庫：`aidlc/spaces/default/codekb/vulntrack/business-overview.md`、`architecture.md`、`code-structure.md`、`component-inventory.md`
- 團隊做法：`aidlc/spaces/default/intents/261214-security-agent-scan/inception/practices-discovery/team-practices.md`
- 訪談 Q1～Q7：`requirements-analysis-questions.md` [Q1]～[Q7]
- Lab 實測：2026-12-14 07:22～08:22 對 `opendiamonds/juice-shop` 的完整掃描，平台 60 分鐘逾時中止，AWS 掃描工作 `cj-68f68e92-…` 仍在進行

## Assumptions & Open Questions

- 假設見第 5 節 A1～A5；待決問題見第 7 節 OQ1～OQ3。
