# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-17
- Commit: 68ef836ed98abf508cf2adce9befd64a4ec047d9

本次為 focused scan（Issue #19 漏洞趨勢分析頁），併入判定為 STALE 的既有 store（上一次為 2026-12-16 的 full rescan，commit `82f907411b4e427eee4a90a44aa058ae8c532a2d`）。只更新或擴充與本次分析區域有關的章節，其他章節保留原文。只讀程式碼，未執行測試、建置或程式。

- 深入分析：`src/web/`、`src/registry/`、`src/contracts/`、`src/dates.ts`、`src/app.ts`、`test/web/`、`test/helpers/`。
- 只略讀：`src/settings.ts`、`src/sources/sourceCatalog.ts`（只查一兩個符號）；上一次 full rescan 的範圍（`./`）因 store 已 STALE，降級為只略讀。
- 未開啟：本次範圍以外的資料夾。

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: vuln-trends
fingerprint: 0ec4eae682e77433ea65dcd24cd0eff6d4051c0a
analyzed:
  paths:
    - src/web/
    - src/registry/
    - src/contracts/
    - src/dates.ts
    - src/app.ts
    - test/web/
    - test/helpers/
  components:
    - App Assembly
    - Contracts
    - VulnRegistry
    - Dates
    - Web Layout
    - List Route
    - Sync Route
    - Test Support
shallow:
  paths:
    - ./
    - src/settings.ts
    - src/sources/sourceCatalog.ts
    - public/style.css
    - docs/po-report.md
    - docs/team-plan.md
    - docs/team-roles.md
```
