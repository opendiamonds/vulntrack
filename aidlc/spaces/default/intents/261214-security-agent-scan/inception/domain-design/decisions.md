# 架構決策紀錄（ADR）：AWS Security Agent 掃描功能

> 狀態：Proposed（在 Domain Design 核准時成為 Accepted）。日期：2026-12-14。切法經人確認（`domain-design-questions.md` Q1 選 A）。

## ADR-001：沿用既有 `src/securityAgent/` 的邊界，只新增兩個元件

- **Context**：純領域模組已實作並有 72 個測試通過（`codekb/vulntrack/component-inventory.md`）。新需求（FR1.4 重用 code review、FR2.6 細節、FR3 掃描頁、A3 重啟）需要新的責任。重寫的代價高，而且會讓已通過的測試失效。
- **Decision**：保留 TargetUrl、ReportIntake（`report.ts`＋`mapping.ts`）、ScanRunnerAdapters、ScanService、ScanImporter 的邊界；新增 CodeReviewRegistry 與 ScanWeb。
- **Consequences**：
  - 正面：既有測試持續有效；變更集中在新增檔案與少量擴充。
  - 負面：ScanService 責任變多（重啟復原、code review 協調），檔案會變大。
  - 安全：安全邊界仍集中在 TargetUrl（輸入）、ReportIntake（不受信任資料）、ScanRunnerAdapters（子程序），審查範圍不變。
- **Alternatives Rejected**：
  - 依主線分層（routes／services／repositories）重新切成橫向元件：與現有 port／adapter 結構不一致，要重寫測試。
  - 把 code review 重用併進 ScanRunnerAdapters：會讓 adapter 帶狀態，假實作測試變難。

## ADR-002：ScanImporter 透過介面寫入主線漏洞，Drizzle 實作等骨架合併後再做

- **Context**：漏洞資料表與 `Vuln` 型別屬主線（彥志），骨架尚未合併；本工作不能改主線的程式（`project.md` Way of Working）。FR2.8 要求漏洞與掃描紀錄在同一交易寫入。
- **Decision**：ScanImporter 依賴 `ScanImportStore` 介面（查既有去重鍵、單一交易寫入紀錄與新漏洞）；先以記憶體 store 測試，骨架合併並經 PO 核准後，以 Drizzle 實作接到主線的漏洞表與同一個 `data/app.db`。
- **Consequences**：
  - 正面：骨架前就能完成並測試領域邏輯；主線欄位改名只影響 Drizzle 實作。
  - 負面：要和主線約定漏洞表需要的欄位（`dedupKey`、`scanId`、說明）；若主線不收，需要另開 PR 與彥志協調。
  - 安全：寫入一律經 Drizzle 參數化查詢（`project.md` Forbidden）。
- **Alternatives Rejected**：
  - 由主線提供 HTTP 匯入 API：同一個行程內多一層序列化，也無法保證單一交易。
  - 掃描模組自建漏洞表：兩份漏洞資料，列表、優先級與期限都要重做。

## ADR-003：自動掃描在背景執行，結束時由 ScanService 匯入

- **Context**：完整掃描可能接近或超過 60 分鐘（需求 A5）；HTTP 請求不能等那麼久。
- **Decision**：開始掃描時先建立狀態為「進行中」的掃描紀錄並立即回應；ScanService 在背景執行，結束時（成功、失敗、逾時）呼叫 ScanImporter 更新紀錄。平台啟動時把殘留的「進行中」改為「失敗（平台重新啟動）」並清除 `data/scans/` 殘留目錄（A3、AC3.3.4）。
- **Consequences**：
  - 正面：畫面立即有回應；重啟後狀態一致。
  - 負面：掃描狀態只在單一行程的記憶體中追蹤，不支援多個行程或重啟後接續（需求 A2、A3 已接受）。
  - 安全：同時只跑一個（FR1.6）由 ScanService 的記憶體鎖把守。
- **Alternatives Rejected**：
  - HTTP 同步等待結果：請求會逾時，使用者也無法操作其他頁面。
  - 另設工作佇列或排程行程：超出本機單人工具的需要（需求第 6 節不做排程）。

## ADR-004：code review 編號存在獨立的 CodeReviewRegistry

- **Context**：FR1.4 要同一個 repo 重用同一個 AWS code review；逾時或失敗時已取得的編號也要記下（AC3.2.5），編號失效時要清除（AC3.2.6），換 Agent Space 時要整份清除（A4）。
- **Decision**：以正規化的 owner/repo 為鍵，存在 `data/app.db` 的獨立對應表；ScanService 掃描前查詢、掃描後記錄或清除。
- **Consequences**：
  - 正面：清除與更換 Agent Space 的規則清楚，不必回溯掃描紀錄。
  - 負面：多一張表與一個介面。
  - 安全：編號只寫入 plugin 設定檔，不經過 shell；格式在寫入前驗證。
- **Alternatives Rejected**：
  - 從最新一筆掃描紀錄推出編號：清除對應時要改歷史紀錄，失敗紀錄也可能沒有編號。

## ADR-005：finding 細節由 Claude Code plugin 在同一次執行中取回

- **Context**：FR2.6 要檔案、行號與修補建議，這需要 `batch-get-findings`；限制條款規定平台程式本身不直接呼叫 AWS API（需求第 4 節）。
- **Decision**：審查指示要求 plugin 在輸出摘要之外，取回並一起輸出每筆 finding 的細節；ReportIntake 對細節欄位做選擇性驗證，缺少或失敗時只匯入摘要並註明「細節取得失敗」。
- **Consequences**：
  - 正面：平台不需要 AWS 認證或 SDK。
  - 負面：細節取得受 Claude Code 執行的穩定度影響；輸出變大，仍受 1 MB 上限限制（OQ2 的長度上限在 Code Generation 決定）。
  - 安全：細節是不受信任的文字，一律以純文字儲存與顯示（NFR4）。
- **Alternatives Rejected**：
  - 平台以 aws CLI 自行呼叫 `batch-get-findings`：違反限制條款，也要另外處理認證。
  - 不取細節：與 PO 在需求 Q3 的決定不符。
