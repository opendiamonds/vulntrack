## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-17
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | aidlc/spaces/default/intents/261217-u3-detail-and-404/construction/u3-detail-and-404/code-generation/code-summary.md > 給 U6、U7、U13 的注意事項；src/web/routes/vulnNotFound.tsx | 萬用路由 `app.all("/vulns/:id/*")` 也接走 `/vulns/:id` 本身（含 `POST /vulns/1`、`GET /vulns/1/`），與 `functional-spec.md` W4 第 5 點「`/vulns/:id` 本身 U3 不處理」不一致。程式摘要已記下實際行為，註冊順序也有測試把守；但 `functional-spec.md` 沒有同步更新。 | 請在核准前決定：把 W4 第 5 點改成實際行為，或在 U6、U7、U13 的設計輸入中明確標註「`/vulns/:id` 的路由要註冊在 `registerDetail` 之後、`registerVulnNotFound` 之前」。 | New |
| R-02 | Minor | aidlc/spaces/default/intents/261217-u3-detail-and-404/construction/u3-detail-and-404/code-generation/traceability.json > AC6.3.1 | AC6.3.1 標為 Deferred：「是否逾期」待 u5-overdue、「狀態變更紀錄」待 u6-status-workflow。`getById` 的 `changes` 目前固定回 `[]`，詳細頁顯示「尚無狀態變更紀錄」。這是設計決定（Q1、Q5 = B），不算缺陷，但這條驗收準則在 U3 結束時尚未完整。 | 請確認 u5、u6 的計畫確實承接這兩項，以免 AC6.3.1 無人接手。 | New |
| R-03 | Minor | src/web/routes/detail.tsx > SourceUrlValue、IssueSection | 來源連結與 Issue 連結直接拿完整網址當連結文字，網址很長時版面可能被撐開。這只影響版面；跳脫、`http(s)` 限制與 `rel` 都正確。 | 可選：在 `public/style.css` 為 `.detail-list dd` 加 `overflow-wrap: anywhere`（若尚未有）。 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx vitest run test/web/vulnId.test.ts test/web/detail.test.ts test/registry/vulnRegistry.test.ts` | PASS：3 個檔案、53 個測試全過 | 與 code-summary.md 的數字一致 |
| `npm run check` | PASS：tsc 無錯誤、ESLint 無錯誤、Prettier 全部符合；18 個檔案、297 個測試全過 | 型別、格式、lint、測試皆通過 |

**逐項檢查結果**

- 安全性：標題、系統名稱等文字都以 JSX 插值輸出，會自動跳脫；測試涵蓋 `<script>` 標題。`ExternalLink` 只對 `/^https?:\/\//i` 輸出 `<a>`，不去空白，並有 `target="_blank" rel="noopener noreferrer"`，其他值以純文字顯示。404 頁只用 `requestPath` 計算相對前綴，不回顯網址，測試也檢查回應不含 `xss`。
- `parseVulnId`：`/^[1-9][0-9]{0,15}$/` 再加 `Number.isSafeInteger`，能擋前導 0、小數、負數、空白與超過安全整數的值。
- 設定與 logger：`detail.tsx`、`vulnNotFound.tsx` 都不讀 `deps.settings`、不呼叫 `deps.logger`，也不呼叫 `isOverdue`；有測試覆蓋。
- 路由順序：`src/app.ts` 的順序是 list、sync、detail、vulnNotFound、serveStatic，並附註解；測試把守順序與 `getById` 呼叫次數。
- CSP：新增的 `.tsx` 檔案沒有 inline `style=`、`<script>` 或 `onclick`；樣式放在 `public/style.css`。
- 型別：`tsc --noEmit` 通過，沒看到 `any`。
- 繁體中文：使用者看得到的文字皆為繁體中文。
- 測試：斷言具體（欄位內容、狀態碼、呼叫次數、跳脫、404 不回顯），不是永遠通過的測試。
- traceability：每個 OK 目標檔案都存在。
- manifest：`git status` 顯示的改動都在 `source-manifest.json` 列出的 12 個路徑內，沒有清單以外的檔案被改動，也沒有看起來與本 Unit 無關的路徑。
- 設計差異：`getById` 在 `src/contracts/registry.ts` 只新增型別，沒有改動既有簽章。

### Summary

實作符合 W1–W4 與 S2、S6 的欄位格式。逐項檢查結果見上，沒有發現 Critical 或 Major 問題，驗證指令也全數通過。三項 Minor 都屬文件對齊或後續 Unit 承接的確認，不阻擋核准。
