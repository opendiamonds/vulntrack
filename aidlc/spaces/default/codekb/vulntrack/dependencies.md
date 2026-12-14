# 依賴（vulntrack）

版本見 `technology-stack.md`；模組間 import 鄰接表見 `code-structure.md`。

## 外部套件依賴

- **執行期**：`zod`（只用於 `report.ts`）。其他全部是 Node.js 內建模組（`node:child_process`、`node:fs/promises`、`node:path`、`node:crypto`）。
- **開發期**：TypeScript、tsx、Vitest、ESLint 生態系、Prettier、@types/node。
- 版本以 `^` 宣告並由 `package-lock.json` 鎖定；本次掃描未執行 `npm audit`／`npm outdated`。

## 外部系統依賴（執行期，僅自動掃描）

| 依賴 | 用途 | 失敗時 |
|------|------|--------|
| `git` 與 github.com 網路存取 | 淺層 clone 公開 repo | `clone_failed` |
| Claude Code CLI（`claude`，PATH 或 `claudeBin`） | 非互動執行審查 | `runner_missing`（ENOENT）、`runner_failed` |
| `aws-agents-for-devsecops` plugin（`SECURITY_AGENT_PLUGIN_DIR`） | 審查流程指示 | `runner_failed` |
| AWS 帳號：既有 Agent Space、IAM role、S3 bucket；本機 AWS 憑證；`zip` 等系統指令 | plugin 上傳與建立 code review job | `setup_missing`、`runner_failed`、`timeout` |

上傳報告流程不需要任何外部系統。

## 內部依賴（跨元件）

- 層次：`TargetUrl`、`Report` → `Mapping` → `ScanService` → `Importer`；`Ports` 被 `ScanService` 與 `Adapters` 共用；`ScanOnceScript` 組裝 `Adapters` + `ScanService`。
- `Importer` 只以型別依賴 `ScanService`（`import type`）。
- 無循環依賴。

## 預期的未來依賴

骨架合併後：Hono 路由 → `ScanService`／`readReportUpload`／`importScanResult`；Drizzle store 實作 `ScanImportStore`，需要漏洞表上可查詢的去重鍵欄位與掃描紀錄表（`docs/team-plan.md`）。
