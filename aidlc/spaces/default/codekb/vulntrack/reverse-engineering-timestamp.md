# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-17
- Commit: 307c51414ad4c586eb09f02271d1764072595bf2

本次為 full rescan（分支 `unit/vuln-forms`），整批取代先前的 9 份檔案，Scope of Analysis 只依本次掃描建立。只讀程式碼，未執行測試、建置或程式。

- 深入分析：`src/` 全部主線模組與 `src/securityAgent/` 的介面、規則、store、路由；`test/helpers/`、`test/fakes/`；根目錄設定檔。
- 只略讀：`src/securityAgent/scanService.ts` 與 `adapters.ts` 的內部細節、`scripts/scan-once.ts`、`public/style.css`、各測試檔內容（只看 describe 與數量）、`README.md`、`vision.md`、`vision-slice2.md`、`docs/`、`CLAUDE.md`。
- 未開啟：`node_modules/`、`data/`、`.env`、`package-lock.json`、`docs/screenshots/`、AI-DLC 自身的安裝與工作區。

## Scope of Analysis

```yaml
scope_version: 1
kind: full
intent: dev2-vuln-forms
fingerprint: b046405ce9e9bdd40314f917e62a60c6acc02337
analyzed:
  paths:
    - ./
  components:
    - Server Bootstrap
    - App Assembly
    - Contracts
    - Database Layer
    - VulnRegistry
    - TriageRules
    - StatusWorkflow
    - SourceCatalog
    - SeedData
    - SkeletonSync
    - DemoGitHubClient
    - Settings and Clock
    - Logger
    - Web Layout
    - List Route
    - Detail Route
    - Sync Route
    - Vuln Not Found Route
    - Security Agent Scan Domain
    - Security Agent Adapters
    - Scan Store
    - Scan Web
    - Scan Once Script
    - Stylesheet
    - Test Support
shallow:
  paths:
    - src/securityAgent/scanService.ts
    - src/securityAgent/adapters.ts
    - scripts/scan-once.ts
    - public/style.css
    - README.md
    - vision.md
    - vision-slice2.md
    - docs/
```
