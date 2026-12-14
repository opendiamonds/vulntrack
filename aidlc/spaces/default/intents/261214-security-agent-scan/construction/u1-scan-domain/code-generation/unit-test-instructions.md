# 單元測試說明：U1 `u1-scan-domain`

## 測試框架與設定

- Vitest（既有 `vitest.config.ts`：node 環境，收集 `src/**`、`test/**` 的 `*.test.ts(x)`）；不新增設定。
- TypeScript strict；型別檢查範圍在 Step 1 加入 `scripts/`。

## 執行本 Unit 的測試

從 workspace 根目錄執行：

```bash
npx vitest run test/securityAgent
```

型別檢查（本 Unit 會改 `tsconfig.json` 與 `scripts/`）：

```bash
npx tsc --noEmit
```

## 覆蓋率目標

- 不設行覆蓋率門檻（`team.md` Testing Posture；專案未安裝覆蓋率工具）。
- 最低要求：`code-generation-plan.md` 每條列出的驗收條件至少一個測試；必測清單：白名單與名稱排除、去重、缺識別碼略過、掃描失敗只留紀錄、逾時、每一種失敗類別、重啟復原。
- 既有 72 個測試保持全綠（修改到的測試隨新介面更新，不刪除其驗證意圖）。

## Mock／stub 原則

- 一律使用假的 `RepoCloner`、`ScanRunner`、`ScanWorkspace`，以及 `InMemoryScanImportStore`、`InMemoryCodeReviewRegistry`；不呼叫真的 git、Claude Code、AWS 或 GitHub。
- 「現在」、掃描編號、逾時毫秒數以建構子參數注入；逾時測試用很小的毫秒數，不使用真實等待。
- adapter 測試只在系統暫存目錄建立檔案，結束時刪除；子程序測試以不存在的 `claudeBin` 驗證 `runner_missing`。

## 測試資料

- 報告 JSON 以測試檔內的小型物件建構（2～5 筆 finding），包含：ACTIVE 與非 ACTIVE、缺 `findingId`、各種 `riskLevel`、有／無細節、超長修補建議、含 `<script>` 的標題。
- 不使用真實掃描結果或任何個資。
