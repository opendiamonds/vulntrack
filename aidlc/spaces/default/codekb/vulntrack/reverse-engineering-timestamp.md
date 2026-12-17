# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-17
- Commit: e075879fd3213df6cd6a1f29bd3ae506b34501a6

本次為 focused scan，併入判定為 STALE 的既有 store（上一次為 full scan，commit `68ef836ed98abf508cf2adce9befd64a4ec047d9`，之後 main 合併了掃描頁、SOC 通報、受影響系統、詳細頁與狀態規則）。分支 `unit/agent-20-analysis-agent`，從 main `e075879` 開出。只讀程式碼，未執行測試、建置或程式。涵蓋本次分析區域的章節已更新，其他章節沿用前一次內容（`component-inventory.md` 中標「本次未重讀」者）。掃描明細見本工作的 `inception/reverse-engineering/developer-scan.md`。

- 深入分析：`src/securityAgent/`、`src/settings.ts`、`src/contracts/`、`src/web/`、`src/app.ts`、`src/server.ts`、`src/registry/`、`src/logger.ts`、`test/helpers/`、`test/securityAgent/`。
- 只略讀：`.env.example`、`README.md`、`scripts/scan-once.ts`（grep 等級）；前一次 full scan 的分析範圍降級為略讀紀錄。
- 未開啟：`node_modules/`、`data/`、`package-lock.json`、`.env`、AI-DLC 自身安裝。

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: analysis-agent
fingerprint: 9d1c04ce7377b78cfcd3c9781ad04ec371d5a759
analyzed:
  paths:
    - src/securityAgent/
    - src/settings.ts
    - src/contracts/
    - src/web/
    - src/app.ts
    - src/server.ts
    - src/registry/
    - src/logger.ts
    - test/helpers/
    - test/securityAgent/
  components:
    - Server Bootstrap
    - App Assembly
    - Contracts
    - VulnRegistry
    - Settings and Clock
    - Logger
    - Web Layout
    - Not Found Pages
    - List Route
    - Sync Route
    - Systems Route
    - SOC Route
    - Detail Route
    - Target URL Validation
    - Report Parser
    - Finding Mapping
    - Scan Importer
    - Scan Service
    - Scan Adapters
    - Code Review Registry
    - Scan Store (Drizzle)
    - Scan Web Routes
    - Test Support
shallow:
  paths:
    - ./
    - test/
    - public/style.css
    - docs/
    - scripts/scan-once.ts
```
