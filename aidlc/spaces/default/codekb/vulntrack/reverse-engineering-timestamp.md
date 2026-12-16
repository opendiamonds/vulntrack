# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-16
- Commit: 82f907411b4e427eee4a90a44aa058ae8c532a2d

本次為 full rescan，整批取代先前的 9 份檔案。內容依工作目錄現況（`unit/ui-style` 分支，含未提交的版面改版），不只依上列 commit。只讀程式碼，未執行測試、建置或程式。

- 深入分析：整個 repo 中人寫的程式碼與設定（`src/`、`test/`、根目錄設定檔、`vision.md`、`vision-slice2.md`、`docs/architecture-overview.md`、`CLAUDE.md`）。
- 只略讀：`public/style.css`（色票、選擇器與 media query 層級）、`docs/po-report.md`、`docs/team-plan.md`、`docs/team-roles.md`。
- 未開啟：相依套件、執行期資料、`.env`、鎖定檔。

## Scope of Analysis

```yaml
scope_version: 1
kind: full
intent: readme-screenshots
fingerprint: dc1cb818d3bacf5f70b62e957b1c663be1b27a8b
analyzed:
  paths:
    - ./
  components:
    - Server Bootstrap
    - App Assembly
    - Contracts
    - Database Layer
    - TriageRules
    - VulnRegistry
    - SeedData
    - SourceCatalog
    - SkeletonSync
    - DemoGitHubClient
    - Settings and Clock
    - Logger
    - Web Layout
    - List Route
    - Sync Route
    - Stylesheet
    - Test Support
shallow:
  paths:
    - public/style.css
    - docs/po-report.md
    - docs/team-plan.md
    - docs/team-roles.md
```
