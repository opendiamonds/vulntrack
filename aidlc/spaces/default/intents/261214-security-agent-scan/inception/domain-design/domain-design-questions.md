# Domain Design 問題：AWS Security Agent 掃描功能

依你的要求，答案明確的部分直接採用預設；只問一題，請你確認整體切法。

## 設計計畫（預設）

- 沿用既有 `src/securityAgent/` 邊界：TargetUrl、ReportIntake（`report.ts`＋`mapping.ts`）、ScanRunnerAdapters、ScanService、ScanImporter。
- 新增 CodeReviewRegistry（repo → AWS code review 編號，獨立表）與 ScanWeb（掃描頁路由與畫面，骨架後接上）。
- 漏洞資料屬主線 VulnCatalog；ScanImporter 經 `ScanImportStore` 介面寫入，Drizzle 實作等骨架合併後做。
- 自動掃描在背景執行，HTTP 立即回「進行中」；平台啟動時把殘留「進行中」改為失敗。
- finding 細節由 Claude Code plugin 在同一次執行中取回；平台不直接呼叫 AWS。

## Q1 元件切法

A. 照上面的預設切法（建議）
B. 不新增 CodeReviewRegistry，code review 編號直接記在掃描紀錄上，從最新一筆推出
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Q1：照預設切法：沿用既有 5 個模組，新增 CodeReviewRegistry 與 ScanWeb；漏洞資料屬主線、經 `ScanImportStore` 介面寫入；掃描在背景執行；細節由 plugin 同一次執行取回。

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
