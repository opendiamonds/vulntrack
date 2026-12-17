# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-17
- Commit: 6b9bda61ba4c01e660b5e2eb2a3d3a0b5689e96c

本次為聚焦掃描（focused），合併進既有 store（既有狀態為 STALE，前次為 2026-12-16、commit `82f9074` 的 full rescan）。只讀程式碼，未執行測試、建置或程式。

- 深入分析：`src/`、`test/` 中與 Issue #15（`GET /systems` 依受影響系統彙總未關閉漏洞）相關的檔案：Server Bootstrap、App Assembly、Contracts、VulnRegistry、Database Layer（schema 與開啟）、Web Layout、List Route、Sync Route、SourceCatalog、TriageRules、SkeletonSync、Settings and Clock、Logger、Test Support。
- 只略讀：`src/db/ensureSchema.ts`、`src/seed/seedData.ts`、`src/github/demoGitHubClient.ts`、`src/securityAgent/`、`test/` 中 web 以外的測試與 `test/fixtures/`；建置設定與 `public/style.css` 只為技術棧與樣式慣例讀取。
- 本次範圍外的章節（產品背景、`vision.md`、`docs/`、環境變數說明等）沿用前次 full rescan 的內容，未重新驗證。
- 未開啟：相依套件、執行期資料、coverage 輸出。

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: systems-summary
fingerprint: 4dc32586fc0b6152e68766820860de905113df74
analyzed:
  paths:
    - src/
    - test/
  components:
    - Server Bootstrap
    - App Assembly
    - Contracts
    - Database Layer
    - TriageRules
    - VulnRegistry
    - SourceCatalog
    - SkeletonSync
    - Settings and Clock
    - Logger
    - Web Layout
    - List Route
    - Sync Route
    - Test Support
shallow:
  paths:
    - ./
    - public/style.css
    - docs/po-report.md
    - docs/team-plan.md
    - docs/team-roles.md
    - src/db/ensureSchema.ts
    - src/seed/seedData.ts
    - src/github/demoGitHubClient.ts
    - src/securityAgent/
    - test/securityAgent/
    - test/db/
    - test/seed/
    - test/sync/
    - test/triage/
    - test/registry/
    - test/fixtures/
    - package.json
    - tsconfig.json
    - vitest.config.ts
    - eslint.config.js
```
