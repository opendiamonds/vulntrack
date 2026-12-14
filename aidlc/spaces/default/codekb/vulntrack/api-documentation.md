# API 文件（vulntrack）

## HTTP API

目前沒有任何 HTTP 端點（Hono 伺服器尚未建立）。掃描頁（S7）的路由預計直接呼叫下列模組 API；`readReportUpload` 刻意不依賴 Hono，路由取得 `FormData` 後直接傳入。

## 內部模組 API（`src/securityAgent/`）

### ScanService（`scanService.ts`）

| 方法 | 輸入 | 輸出 | 說明 |
|------|------|------|------|
| `new ScanService(opts)` | `ScanServiceOptions { enabled, allowedOwners, cloner, runner, workspace, now?, timeoutMs?, newId? }` | — | `timeoutMs` 預設 `SCAN_TIMEOUT_MS`（60 分鐘） |
| `start(targetUrl)` | string | `StartScanResult`：`{accepted:false, reason:"disabled"\|"busy"\|"invalid_format"\|"owner_not_allowed"}` 或 `{accepted:true, scanId, target, done: Promise<ScanSuccess\|ScanFailure>}` | 立即回傳，背景執行；檢查順序：啟用 → 網址 → 忙碌 |
| `upload(targetUrl, reportText)` | string, string | `UploadResult`：`{ok:true, result: ScanSuccess}` 或 `{ok:false, reason: TargetUrlError\|ReportError}` | 同步；不受 `enabled` 影響 |
| `isRunning` | — | boolean | |
| `failureMessage(kind)` | `ScanFailureKind` | 繁中訊息 | |

`ScanFailureKind`：`clone_failed`、`runner_missing`、`setup_missing`、`runner_failed`、`timeout`、`invalid_output`、`other`。

### Importer（`importer.ts`）

- `importScanResult(result, store): Promise<ScanRecord>`：失敗結果只寫紀錄；成功結果去重後 `saveScan(record, toCreate)`。
- `interface ScanImportStore { findExistingDedupKeys(keys): Promise<ReadonlySet<string>>; saveScan(record, toCreate): Promise<void> }`：`saveScan` 合約要求單一交易。
- `ScanRecord { scanId, method: "auto"|"upload", target: "owner/repo", commit|null, startedAt, finishedAt, status: "completed"|"failed", failure|null, findingCount, createdCount, skippedCount }`。
- `InMemoryScanImportStore`：測試與未接 DB 時使用。

### Report（`report.ts`）

- `parseReport(text): ReportResult` — 錯誤：`too_large`（> `MAX_REPORT_BYTES` = 1 MiB）、`not_json`、`invalid_format`。
- `readReportUpload(value: unknown)` — 錯誤：`missing`（非 Blob 或空檔）、`too_large`（不讀內容）。
- `reportErrorMessage(error)`。

輸入合約（`aws securityagent list-findings --output json`，額外欄位忽略）：

```json
{ "findingsSummaries": [ { "findingId": "≤200", "name": "≤5000", "status": "≤50",
  "riskLevel": "選填", "riskType": "選填", "confidence": "選填", "createdAt": "≤100" } ] }
```

陣列上限 5000 筆。

### TargetUrl（`targetUrl.ts`）

- `parseTargetUrl(input, allowedOwners): TargetUrlResult` — 只接受 `https://github.com/<owner>/<repo>[.git][/]`，不得含帳密、port、query、hash；名稱 `[A-Za-z0-9_.-]{1,100}`；錯誤 `invalid_format`、`owner_not_allowed`。
- `parseAllowedOwners(raw)`、`targetUrlErrorMessage(error, allowedOwners)`。

### Mapping（`mapping.ts`）

- `toCandidates(findings, target, today): VulnImportCandidate[]`、`splitByExisting(candidates, existingKeys)`、`mapSeverity`、`truncateTitle`、`toLocalDate`、`dedupKeyFor`（格式 `aws-security-agent:<owner>/<repo>:<findingId>`，小寫）。
- 常數 `SECURITY_AGENT_SOURCE = "AWS Security Agent"`、`MAX_TITLE_LENGTH = 200`。

### Ports 與 Adapters

介面 `RepoCloner.clone`、`ScanRunner.run`、`ScanWorkspace.create/remove`（`ports.ts`）；實作 `GitCloner`、`ClaudeCodeRunner`、`FsScanWorkspace` 與匯出常數 `REVIEW_PROMPT`、`ALLOWED_TOOLS`、`UNTRUSTED_AGENT_FILES`、`SETUP_MISSING_MARKER`、`SCAN_FAILED_MARKER`、函式 `extractReportJson`、`writePluginConfig`、`removeUntrustedAgentFiles`（`adapters.ts`）。職責見 `component-inventory.md`。

## 外部介面（平台呼叫的）

| 介面 | 呼叫方式 | 合約 |
|------|----------|------|
| git | `git clone --depth 1 --single-branch --no-tags -- <url>.git <dir>`；`git -C <dir> rev-parse HEAD` | `GIT_TERMINAL_PROMPT=0`，環境移除 GitHub token |
| Claude Code CLI | `claude -p <REVIEW_PROMPT> --output-format json --plugin-dir <dir> --setting-sources user --strict-mcp-config --allowedTools ...`，cwd 為 clone 目錄 | 輸出 `{ result: string, is_error?: boolean }`；`result` 內取第一個 `{` 到最後一個 `}`；約定標記 `SETUP_MISSING`、`SCAN_FAILED` |
| `.security-agent/config.json` | 平台預寫 | `{ agent_space_id: "as-...", region, code_reviews: {} }` |

## 開發 CLI

`npx tsx scripts/scan-once.ts https://github.com/<owner>/<repo>`；需 `SECURITY_AGENT_SPACE_ID`、`SECURITY_AGENT_PLUGIN_DIR`；結果寫入 `data/scans/last-run.json`；結束碼 0 成功、1 失敗或未啟動、2 參數不足。
