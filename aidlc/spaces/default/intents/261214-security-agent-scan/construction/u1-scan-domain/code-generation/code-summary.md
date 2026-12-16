# 程式摘要：U1 `u1-scan-domain`

## 檔案

**新增**
- `src/securityAgent/types.ts`：共用結果型別與失敗類別（`SCAN_FAILURE_KINDS`）
- `src/securityAgent/codeReviewRegistry.ts`：`CodeReviewRegistry` 介面與記憶體實作
- `test/securityAgent/codeReviewRegistry.test.ts`

**修改**
- `tsconfig.json`：`include` 加入 `scripts`
- `src/securityAgent/`：`ports.ts`、`targetUrl.ts`、`report.ts`、`mapping.ts`、`importer.ts`、`scanService.ts`、`adapters.ts`
- `scripts/scan-once.ts`
- `test/securityAgent/`：`adapters`、`importer`、`mapping`、`report`、`scanService`、`targetUrl` 的測試

沒有刪除任何檔案；沒有碰主線程式、HTTP 或 Drizzle。

## 關鍵實作決定

- `scanService.ts` 不再匯入 `importer.ts`，型別循環消除（設計審查 R-01）。
- TargetUrl：`isExcludedName()` 排除 `.`、`..`、`-` 開頭、`.git` 結尾；`repoKey()` 產生小寫 `owner/repo`，去重鍵、紀錄與 code review 對應都用它。
- 報告：細節欄位與外層 `codeReviewId`、`codeReviewJobId`、`detailsFailed` 寬鬆驗證（格式不符視為沒有）；編號以 `cr-…`、`cj-…` 格式驗證。
- 對應：先篩 ACTIVE 再判斷缺識別碼；說明為「檔案：…（第 a～b 行）」＋「修補建議：…」，修補建議 2000 字、整段 4000 字上限（OQ2）。
- store：`finish()` 單一交易；寫入失敗時紀錄改 `failed`（原因 `other`）；記憶體實作以建構子選項 `failOnVulnWrite` 模擬失敗。
- CodeReviewRegistry：`clearForAgentSpace(id)` 刪除不屬於目前 Agent Space 的對應。
- ScanService：
  - `start()` 改為 async；執行鎖在第一個 `await` 之前設好，同時兩個請求只會接受一個。
  - `done` 一律 resolve 成存下的紀錄。
  - 逾時後最多再等 `abortGraceMs`（預設 10 秒）取回 runner 已知的編號。
  - log 只記 `scanId`、`targetRepo`、`status`、`reason`。
- adapters：
  - `FsScanWorkspace.remove` 刪除前以 `realpath` 檢查路徑在根目錄之下，否則回報 `cleanup_refused`。
  - `removeAll` 只刪符合掃描編號格式的目錄，不跟隨符號連結。
  - 審查指示要求 plugin 把編號寫進 `.security-agent/config.json`。

## 測試

- `npx vitest run test/securityAgent`：7 個檔、173 個測試全部通過（基準 72，新增 101）。
- `npm run check`：typecheck（含 `scripts/`）、ESLint、Prettier、Vitest 全部通過（2026-12-14 09:26 重新執行確認）。
- 驗收條件與測試檔的對應見 `traceability.json`。

## 寫了但這個階段沒有執行的測試

- 無。`scripts/scan-once.ts` 是需要真實 git、Claude Code 與 AWS 的手動檢查，依團隊做法不放進 `npm test`，這個階段也沒有執行。

## 與計畫的偏離

1. 新增失敗類別 `scan_failed`（AWS 掃描工作失敗，帶 OQ1 的提示）；`runner_failed` 只代表 Claude Code 自己回報的錯誤。原因：FR1.8／AC3.3.1 要求兩者各有訊息，計畫的 OQ1 假設也寫了 `scan_failed`。
2. `severityCounts` 多一個 `unrated` 鍵，計算沒有嚴重度的筆數；這是既有欄位的內部形狀，不是新欄位。
3. `start()` 除 `{ ok, scanId }` 外，還回傳 `target` 與 `done`，方便測試與腳本等待結果。
4. 計畫沒有逐一列出、但實作需要的介面元素（都不是資料模型欄位）：
   - 原因代碼 `store_failed`、`registry_failed`、`cleanup_failed`、`busy`。
   - `missingSettings`／`findMissingSettings()`。
   - `startRejectionMessage()`、`uploadRejectionMessage()`。
   - `ScanStepError.reported`、`abortGraceMs`、`readReportedIds()`，以及匯出 `scrubbedEnv()`（為 AC3.1.6 補測試）。
5. adapter 測試沿用既有寫法，在專案根目錄建立 `data-test-*` 暫存目錄，結束時刪除，執行後沒有殘留。
6. plugin 設定檔的鍵名 `code_reviews.current`、`last_job_id` 是本次自訂的格式，尚未對真實 plugin 驗證；要用 `scripts/scan-once.ts` 實測確認。

## 程式審查後的修正（2026-12-14）

- Major 2（上傳紀錄卡在進行中）：`ScanService` 新增 `persistFailure()`；上傳或自動掃描在匯入寫入失敗時，盡力把進行中紀錄改為 `failed`（原因 `other`，不寫入漏洞），再失敗只記 `store_failed`，殘留紀錄由 `recover()` 收尾。
- Minor（對應表寫入被拒未記錄）：`codeReviews.set()` 回傳 `ok: false` 時記 `registry_failed`，掃描結果不受影響。
- 新增 3 個測試（`scanService.test.ts`）：上傳寫入失敗、自動掃描寫入失敗、對應表拒絕寫入。`npm run check` 全部通過，共 176 個測試。
- 未修改、留作已知風險或交給 U2 的審查意見：Major 1（Claude Code 工具權限範圍，屬已接受的 NFR2 風險）、子目錄 `CLAUDE.md` 未移除、`scrubbedEnv` 只清 GitHub token、`dedupKey` 需在 U2 加唯一約束、U2 需 `await start()`。

## 留給 U2

- 畫面：AC1.1.1、AC1.1.4、AC1.1.5 的跳脫、AC2.1.1、AC2.1.5、AC3.1.1 的停用說明，以及報告摘要文字的組字。
- AC1.2.4 的 Drizzle 交易、US1.3、US4.1。
- 啟動時呼叫 `recover()` 與 `clearForAgentSpace()`。
