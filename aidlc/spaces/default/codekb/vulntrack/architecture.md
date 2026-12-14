# 架構（vulntrack）

## Architecture Analysis

### System Overview

目前的程式碼是單一 TypeScript 套件中的一個領域模組 `src/securityAgent/`，加上一支開發用 CLI `scripts/scan-once.ts`。規格中的 Hono 伺服器、Drizzle + SQLite、Hono JSX 畫面與 GitHub 同步尚未存在；掃描模組刻意不依賴 Hono 與資料庫，等骨架合併後由路由與 DB store 接上。

### Architectural Style

本機單體（monolith）＋ 埠與轉接器（ports & adapters）。證據：
- `ports.ts` 定義 `RepoCloner`、`ScanRunner`、`ScanWorkspace`；`importer.ts` 定義 `ScanImportStore`。
- `scanService.ts`、`mapping.ts`、`report.ts`、`targetUrl.ts`、`importer.ts` 只依賴介面與 zod，不碰 fs／子程序。
- `adapters.ts` 是唯一做 I/O 的檔案（`execFile`、`fs/promises`）。
- 測試全部以假實作注入（見 `code-quality-assessment.md`）。

### Component Relationships

```mermaid
flowchart LR
  CLI["scripts/scan-once.ts"] --> SVC["ScanService"]
  CLI --> ADP["Adapters"]
  SVC --> URL["TargetUrl"]
  SVC --> REP["Report"]
  SVC --> MAP["Mapping"]
  SVC --> PORTS["Ports"]
  ADP --> PORTS
  IMP["Importer"] --> MAP
  IMP --> SVC
  MAP --> REP
  MAP --> URL
  ADP -->|execFile| GIT[("git")]
  ADP -->|execFile| CC[("Claude Code CLI + aws-agents-for-devsecops")]
  CC -->|aws CLI| AWS[("AWS Security Agent / S3")]
  ADP -->|fs| WS[("data/scans/&lt;scanId&gt;/")]
  FUT["未來：Hono 路由 + Drizzle store"] -.-> SVC
  FUT -.-> IMP
```

文字版：`scan-once.ts` 組裝真實 adapter 並呼叫 `ScanService`。`ScanService` 使用 `TargetUrl` 驗證網址、`Report` 解析報告、`Mapping` 轉成候選漏洞，並透過 `Ports` 介面使用 clone、runner、工作目錄。`Adapters` 實作這些介面，以子程序呼叫 `git` 與 Claude Code（後者再呼叫 AWS CLI），並在 `data/scans/` 建立與刪除工作目錄。`Importer` 把 `ScanService` 的結果經 `ScanImportStore` 寫入（目前只有記憶體實作）。虛線是尚未存在的 Hono 路由與 DB store。

### Data Flow

1. 輸入：目標 URL（自動掃描）或 URL + 報告檔（上傳）。
2. `parseTargetUrl` → `TargetRepo { owner, repo, url }`。
3. 自動：`workspace.create` → `cloner.clone`（取得 commit）→ `runner.run`（回傳報告文字）→ `workspace.remove`。上傳：直接用檔案文字。
4. `parseReport`（大小 → JSON → zod）→ `ReportFinding[]`。
5. `toCandidates`（只取 ACTIVE、報告內去重）→ `VulnImportCandidate[]`。
6. `importScanResult` → `findExistingDedupKeys` → `splitByExisting` → `saveScan(record, toCreate)`（單一交易）→ `ScanRecord`。

### Key Design Decisions

- **平台呼叫 Claude Code 執行 plugin（spike 選項 A）**，而非平台直接呼叫 AWS CLI（選項 B）。取捨：A 符合需求「平台本身不呼叫 AWS API」，但依賴 45 分鐘的 LLM 工作階段且需放寬工具權限；B 較穩定、可逐步測試、無提示注入，但需要 PO 改範圍。`ScanRunner` 介面讓 B 可之後以 `AwsCliRunner` 加入（`docs/spikes/oq4-security-agent-plugin.md`）。
- **子程序一律 `execFile` 參數陣列、不經 shell**；子程序環境移除 `GITHUB_TOKEN`／`GH_TOKEN`。
- **審查前移除被掃描 repo 的 `.claude`、`CLAUDE.md`、`CLAUDE.local.md`、`.mcp.json`、`.security-agent`**，並以 `--setting-sources user --strict-mcp-config` 啟動，避免不可信的 hooks／MCP 被載入。
- **預寫 `.security-agent/config.json`**，提示詞禁止 plugin 跑 setup；缺設定時輸出 `SETUP_MISSING`。
- **逾時 60 分鐘、單一執行**，以 `AbortController` + `withAbort` 保證逾時一定結束等待。
- **匯入與掃描紀錄同交易**（`ScanImportStore.saveScan` 合約）。

### Improvement Opportunities

- 收窄 `ALLOWED_TOOLS`（尤其 `zip`、`aws s3api put-object`、`aws securityagent` 前綴），或改採 spike 選項 B，降低提示注入的影響（細節見 `code-quality-assessment.md`）。
- 單一執行旗標改由持久層或程序級鎖保證。
- 候選漏洞加上 `scanId` 連結以符合 FR4.9。

## Interaction Diagrams

### 自動掃描（FR4.9／US1.6）

```mermaid
sequenceDiagram
  participant U as 呼叫端（未來路由 / scan-once）
  participant S as ScanService
  participant W as FsScanWorkspace
  participant G as GitCloner
  participant R as ClaudeCodeRunner
  participant I as importScanResult
  participant D as ScanImportStore
  U->>S: start(url)
  S->>S: enabled? parseTargetUrl? running?
  S-->>U: accepted + scanId + done
  S->>W: create(scanId)
  W-->>S: dir
  S->>G: clone(target, dir, signal)
  G-->>S: commit
  S->>R: run(dir, signal)
  R->>R: removeUntrustedAgentFiles + writePluginConfig
  R->>R: claude -p (plugin, ALLOWED_TOOLS)
  R-->>S: 報告 JSON 文字
  S->>S: parseReport + toCandidates
  S->>W: remove(dir)
  S-->>U: done 解析為 ScanSuccess 或 ScanFailure
  U->>I: importScanResult(result, store)
  I->>D: findExistingDedupKeys
  I->>D: saveScan(record, toCreate)
  I-->>U: ScanRecord
```

文字版：呼叫端呼叫 `start`；服務檢查啟用、網址與是否忙碌後立即回傳 `scanId` 與 `done`。背景中建立工作目錄、clone、清除不可信設定並寫入 plugin 設定、執行 Claude Code、解析報告並轉成候選，最後一定刪除工作目錄。任一步驟丟出 `ScanStepError` 或逾時，`done` 解析為帶失敗類別的 `ScanFailure`。呼叫端再以 `importScanResult` 查既有去重鍵並在單一交易中寫入紀錄與新漏洞。

### 上傳報告（FR4.11／US1.7）

```mermaid
sequenceDiagram
  participant U as 呼叫端（未來路由）
  participant RU as readReportUpload
  participant S as ScanService
  participant I as importScanResult
  U->>RU: FormData 檔案
  RU-->>U: text 或 missing / too_large
  U->>S: upload(url, text)
  S->>S: parseTargetUrl + parseReport + toCandidates
  S-->>U: ScanSuccess(method=upload) 或錯誤原因
  U->>I: importScanResult(result, store)
  I-->>U: ScanRecord
```

文字版：路由先以 `readReportUpload` 依檔案大小拒絕空檔或超過 1 MB 的檔案，再呼叫同步的 `upload`；驗證網址與報告後產生方式為「upload」的成功結果，再交給 `importScanResult` 寫入。上傳不受自動掃描啟用設定影響。
