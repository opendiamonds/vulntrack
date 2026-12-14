# 元件清單（vulntrack）

API 細節見 `api-documentation.md`；依賴關係圖見 `architecture.md`。

### TargetUrl

- **位置**：`src/securityAgent/targetUrl.ts`
- **職責**：驗證並正規化目標 GitHub URL、解析 owner 白名單、產生繁中錯誤訊息（FR4.9、FR4.11、A17）。
- **依賴**：無。
- **測試**：`test/securityAgent/targetUrl.test.ts`

### Report

- **位置**：`src/securityAgent/report.ts`
- **職責**：把報告當不受信任資料處理：大小上限 1 MiB → JSON 解析 → zod 驗證；讀取上傳檔（AC1.7.3、AC1.7.4）。
- **依賴**：zod。
- **測試**：`test/securityAgent/report.test.ts`

### Mapping

- **位置**：`src/securityAgent/mapping.ts`
- **職責**：finding → `VulnImportCandidate`（來源、狀態「新發現」、待分級、嚴重度對應、標題截斷、本機日期）；只取 ACTIVE；產生去重鍵並分出新增／已存在。
- **依賴**：Report、TargetUrl（型別）。
- **測試**：`test/securityAgent/mapping.test.ts`

### Ports

- **位置**：`src/securityAgent/ports.ts`
- **職責**：定義 `RepoCloner`、`ScanRunner`、`ScanWorkspace` 介面與 `ScanStepError`（kind：`clone_failed`、`runner_missing`、`runner_failed`、`setup_missing`）。
- **依賴**：TargetUrl（型別）。

### ScanService

- **位置**：`src/securityAgent/scanService.ts`
- **職責**：自動掃描（啟用檢查、白名單、單一執行、60 分鐘逾時、失敗分類、一定刪除工作目錄）與上傳報告流程；產生 `ScanSuccess`／`ScanFailure`（US1.6、US1.7）。
- **依賴**：Ports、TargetUrl、Report、Mapping、`node:crypto`。
- **測試**：`test/securityAgent/scanService.test.ts`

### Importer

- **位置**：`src/securityAgent/importer.ts`
- **職責**：定義 `ScanRecord` 與 `ScanImportStore`（單一交易寫入）；`importScanResult` 去重後寫入；失敗掃描只留紀錄（AC1.6.4）；`InMemoryScanImportStore`。
- **依賴**：Mapping、ScanService（型別）。
- **測試**：`test/securityAgent/importer.test.ts`
- **缺口**：尚無 Drizzle／SQLite 實作。

### Adapters

- **位置**：`src/securityAgent/adapters.ts`
- **職責**：真實 I/O：`GitCloner`（淺層 clone、取 commit）、`FsScanWorkspace`（`data/scans/<scanId>/`，限制刪除範圍）、`ClaudeCodeRunner`（移除不可信 agent 設定、預寫 plugin 設定、以受限工具呼叫 `claude -p`、`extractReportJson` 解析輸出與失敗標記）；子程序環境移除 GitHub token（A17）。
- **依賴**：Ports、TargetUrl（型別）、`node:child_process`、`node:fs/promises`、`node:path`；執行期外部程式 `git`、`claude`（及其呼叫的 `aws` CLI）。
- **測試**：`test/securityAgent/adapters.test.ts`（以不存在的 `claudeBin` 與暫存目錄測試，不執行真的 git／Claude）

### ScanOnceScript

- **位置**：`scripts/scan-once.ts`
- **職責**：開發用組裝點：從環境變數建立真實 adapter 與 `ScanService`，跑一次掃描並把結果寫到 `data/scans/last-run.json`。
- **依賴**：Adapters、ScanService、TargetUrl。
- **測試**：無（且不在 `tsconfig.json` 的 `include` 內）。
