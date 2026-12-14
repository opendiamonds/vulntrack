## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14T09:27:05Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | src/securityAgent/adapters.ts > ALLOWED_TOOLS（第 274～289 行）與 REVIEW_PROMPT（第 256～258 行） | 被掃描的 repo 是不可信的，但授權給 Claude Code 的工具讓它可以讀任何檔（`Read`、`Glob`、`Grep` 沒有路徑限制，例如 `~/.aws`），又可以用 `Bash(aws s3api put-object:*)` 往任意 bucket 上傳。`--expected-bucket-owner` 只寫在提示裡，沒有任何程式強制；`Bash(zip:*)` 也可寫到任意路徑。repo 內的提示注入因此有一條可行的外洩路徑（AWS 憑證、本機檔案），而這是本單元安全邊界裡最大的殘餘風險。 | 評估後擇一處理：把 `Read`／`Glob`／`Grep` 限縮到工作目錄，並在 `--allowedTools` 之外用 `--disallowedTools` 或權限規則限定可寫的 bucket；或明確記錄這是已知殘餘風險（掃描只限白名單 owner 的 repo、只在本機手動啟用），並寫進 code-summary 供 U2 與 PO 判斷。 | New |
| R-02 | Major | src/securityAgent/scanService.ts > `upload()`（第 285～295 行） | 上傳報告先 `createRunning` 再 `importScanResult`。若 `finish` 丟出例外，`catch` 只回傳 `store_failed`，`method: "upload"` 的紀錄會一直是 `running`，直到下次平台重啟才被 `markInterrupted` 改成失敗。紀錄清單會長期出現一筆永遠進行中的上傳。自動掃描路徑有 `fallbackRecord`，上傳沒有。 | 在 `catch` 內盡力把這筆紀錄改成 `failed`（原因 `other`），或在 `finish` 失敗時由 store 契約保證會改狀態；補一個測試覆蓋「上傳時 store 寫入失敗」後紀錄的狀態。 | New |
| R-03 | Minor | src/securityAgent/adapters.ts > `UNTRUSTED_AGENT_FILES`（第 306～318 行） | 只移除 repo 根目錄的 `.claude`、`CLAUDE.md`、`.mcp.json` 等。子目錄中的 `CLAUDE.md` 在 Claude Code 讀到該目錄的檔案時仍可能被載入，成為提示注入的途徑；測試（adapters.test.ts 第 222 行起）只涵蓋根目錄。 | 遞迴移除（或至少在 code-summary 註明）子目錄中的 `CLAUDE.md`、`CLAUDE.local.md`、`.claude/`，並補測試。 | New |
| R-04 | Minor | src/securityAgent/adapters.ts > `GitCloner.clone`（第 149 行）、`ClaudeCodeRunner.run`（第 412 行） | `scrubbedEnv()` 只拿掉 `GITHUB_TOKEN` 與 `GH_TOKEN`，其餘環境變數（含其他雲端或 API 憑證）都會傳給 `git` 與 `claude`。`git clone` 其實不需要這些。 | 讓 `git` 只拿 `PATH`、`HOME` 等最小環境；`claude` 只傳需要的 AWS 與 Anthropic 變數，或在文件中列出傳遞的清單。 | New |
| R-05 | Minor | src/securityAgent/scanService.ts > `updateCodeReview`（第 435～437 行） | `codeReviews.set()` 回傳 `{ ok: false, error: "invalid_code_review_id" }` 時（結果型別，不是例外）沒有檢查，也沒有 log；只有丟例外才記 `registry_failed`。這違反團隊「不靜默吞掉」的做法。 | 檢查 `set` 的回傳值，失敗時同樣記 `registry_failed`，並補測試。 | New |
| R-06 | Minor | src/securityAgent/scanService.ts > `start()`／`upload()` 與 `ScanImportStore` 契約 | 去重靠 `findExistingDedupKeys` 先查再寫，上傳與自動掃描之間（或兩個同時上傳）沒有互斥，會競爭寫入同一個去重鍵。記憶體實作無法暴露此問題，U2 的 Drizzle store 必須以 `dedupKey` 的唯一限制處理。 | 在 `ScanImportStore.finish` 的契約註解中寫明：去重鍵必須有唯一限制，衝突時視為「已存在」而不是整筆失敗；列入 U2 的交接事項。 | New |
| R-07 | Minor | src/securityAgent/scanService.ts > `ScanService.start()` 與 `execute()` 的 `.catch`（第 243～254 行）、code-summary 偏離 3 | `start()` 改成 async、並多回傳 `done`；`execute` 的最後保險 `.catch` 只回傳記憶體中的 fallback，沒有把紀錄寫回 store，紀錄可能維持 `running`。偏離合理（FR1.8 要求兩種失敗訊息各有類別；async 修正了鎖的競爭），但 U2 必須 `await start()`，且不能依賴 `done` 來持久化。 | 在 code-summary「留給 U2」中補一句：路由要 `await start()`；未預期錯誤時紀錄仍靠重啟時的 `recover()` 收尾。 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx vitest run test/securityAgent` | PASS：7 個檔、173 個測試全過 | 與 code-summary 的數字一致；沒有發現永遠通過的斷言（`expect(true)`、`.skip`、`.todo` 皆無）。 |
| `npx tsc --noEmit` | PASS：無輸出 | 型別檢查（含 `scripts/`）乾淨。 |
| grep `any`／字串拼 SQL／`exec(`／`eval(` | 無命中（只有提示文字中的英文 "any"） | 沒有違反 Forbidden 清單；子程序一律 `execFile` 加參數陣列。 |

已確認符合計畫的部分：白名單與名稱排除（`isExcludedName`、`repoKey` 小寫化）、`git clone` 使用 `--` 與參數陣列、`GIT_TERMINAL_PROMPT=0`、刪除前以 `realpath` 檢查路徑並拒絕根目錄之外的路徑、`removeAll` 不跟隨符號連結、執行鎖在第一個 `await` 之前設好（有 `Promise.all` 並發測試）、報告大小與 zod 驗證、plugin 設定檔的編號與 agent space 格式驗證、log 只含 `scanId`／`targetRepo`／`status`／`reason`。偏離 1、2、4、5 合理；偏離 6（`code_reviews.current`、`last_job_id` 鍵名未對真實 plugin 驗證）是實際風險，已在 code-summary 標明須以 `scripts/scan-once.ts` 實測，建議在進入 U2 之前先做。

### Summary

沒有 Critical。單元的領域邏輯與結果型別一致，測試實際驗證行為且全綠。人在核准前應權衡兩點：給不受信任 repo 內 Claude Code 的工具授權過寬（外洩風險，目前只靠提示約束），以及上傳報告在 store 寫入失敗時留下永遠 `running` 的紀錄。其餘為 Minor。
