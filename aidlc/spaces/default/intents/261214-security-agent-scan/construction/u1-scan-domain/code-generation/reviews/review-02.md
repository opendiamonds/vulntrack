## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14T09:45:00Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | src/securityAgent/adapters.ts > ALLOWED_TOOLS（第 274～289 行）與 REVIEW_PROMPT（第 256～258 行） | 被掃描的 repo 是不可信的，但授權給 Claude Code 的工具讓它可以讀任何檔（`Read`、`Glob`、`Grep` 沒有路徑限制，例如 `~/.aws`），又可以用 `Bash(aws s3api put-object:*)` 往任意 bucket 上傳。`--expected-bucket-owner` 只寫在提示裡，沒有任何程式強制；`Bash(zip:*)` 也可寫到任意路徑。repo 內的提示注入因此有一條可行的外洩路徑（AWS 憑證、本機檔案），而這是本單元安全邊界裡最大的殘餘風險。 | 評估後擇一處理：把 `Read`／`Glob`／`Grep` 限縮到工作目錄，並在 `--allowedTools` 之外用 `--disallowedTools` 或權限規則限定可寫的 bucket；或明確記錄這是已知殘餘風險（掃描只限白名單 owner 的 repo、只在本機手動啟用），並寫進 code-summary 供 U2 與 PO 判斷。 | New |
| R-02 | Major | src/securityAgent/scanService.ts > `upload()`（第 285～295 行） | 上傳報告先 `createRunning` 再 `importScanResult`。若 `finish` 丟出例外，`catch` 只回傳 `store_failed`，`method: "upload"` 的紀錄會一直是 `running`，直到下次平台重啟才被 `markInterrupted` 改成失敗。紀錄清單會長期出現一筆永遠進行中的上傳。自動掃描路徑有 `fallbackRecord`，上傳沒有。 | 在 `catch` 內盡力把這筆紀錄改成 `failed`（原因 `other`），或在 `finish` 失敗時由 store 契約保證會改狀態；補一個測試覆蓋「上傳時 store 寫入失敗」後紀錄的狀態。 | Resolved (reviewer) |
| R-03 | Minor | src/securityAgent/adapters.ts > `UNTRUSTED_AGENT_FILES`（第 306～318 行） | 只移除 repo 根目錄的 `.claude`、`CLAUDE.md`、`.mcp.json` 等。子目錄中的 `CLAUDE.md` 在 Claude Code 讀到該目錄的檔案時仍可能被載入，成為提示注入的途徑；測試（adapters.test.ts 第 222 行起）只涵蓋根目錄。 | 遞迴移除（或至少在 code-summary 註明）子目錄中的 `CLAUDE.md`、`CLAUDE.local.md`、`.claude/`，並補測試。 | New |
| R-04 | Minor | src/securityAgent/adapters.ts > `GitCloner.clone`（第 149 行）、`ClaudeCodeRunner.run`（第 412 行） | `scrubbedEnv()` 只拿掉 `GITHUB_TOKEN` 與 `GH_TOKEN`，其餘環境變數（含其他雲端或 API 憑證）都會傳給 `git` 與 `claude`。`git clone` 其實不需要這些。 | 讓 `git` 只拿 `PATH`、`HOME` 等最小環境；`claude` 只傳需要的 AWS 與 Anthropic 變數，或在文件中列出傳遞的清單。 | New |
| R-05 | Minor | src/securityAgent/scanService.ts > `updateCodeReview`（第 435～437 行） | `codeReviews.set()` 回傳 `{ ok: false, error: "invalid_code_review_id" }` 時（結果型別，不是例外）沒有檢查，也沒有 log；只有丟例外才記 `registry_failed`。這違反團隊「不靜默吞掉」的做法。 | 檢查 `set` 的回傳值，失敗時同樣記 `registry_failed`，並補測試。 | Resolved (reviewer) |
| R-06 | Minor | src/securityAgent/scanService.ts > `start()`／`upload()` 與 `ScanImportStore` 契約 | 去重靠 `findExistingDedupKeys` 先查再寫，上傳與自動掃描之間（或兩個同時上傳）沒有互斥，會競爭寫入同一個去重鍵。記憶體實作無法暴露此問題，U2 的 Drizzle store 必須以 `dedupKey` 的唯一限制處理。 | 在 `ScanImportStore.finish` 的契約註解中寫明：去重鍵必須有唯一限制，衝突時視為「已存在」而不是整筆失敗；列入 U2 的交接事項。 | New |
| R-07 | Minor | src/securityAgent/scanService.ts > `ScanService.start()` 與 `execute()` 的 `.catch`（第 243～254 行）、code-summary 偏離 3 | `start()` 改成 async、並多回傳 `done`；`execute` 的最後保險 `.catch` 只回傳記憶體中的 fallback，沒有把紀錄寫回 store，紀錄可能維持 `running`。偏離合理（FR1.8 要求兩種失敗訊息各有類別；async 修正了鎖的競爭），但 U2 必須 `await start()`，且不能依賴 `done` 來持久化。 | 在 code-summary「留給 U2」中補一句：路由要 `await start()`；未預期錯誤時紀錄仍靠重啟時的 `recover()` 收尾。 | New |
| R-08 | Minor | src/securityAgent/scanService.ts > `execute()` 匯入 catch 與結尾 log | 匯入寫入失敗時會記兩筆：`persistFailure` 後記一筆 `store_failed`，結尾又記一筆 `failed／other`。兩筆都只含四個允許欄位，不洩漏內容，只是同一次失敗有兩行 log。 | 可接受；若想精簡，結尾 log 在已記過 `store_failed` 時略過。不阻擋。 | New |

> R-01 Not re-checked this round

> R-02 Reviewer note: `upload()` 的匯入 catch 與 `execute()` 的匯入 catch 都改呼叫 `persistFailure()`，盡力用 `store.finish(failed, [])` 把進行中紀錄改為 `failed`（原因 `other`，不寫漏洞）；再失敗只記 `store_failed`，交給 `recover()`。新測試用 `FirstFinishFailsStore` 驗證上傳後 `store.list()` 只有一筆 `failed／other` 且沒有漏洞。

> R-03 Not re-checked this round

> R-04 Not re-checked this round

> R-05 Reviewer note: `updateCodeReview()` 現在檢查 `set()` 的 `ok`，為 false 時記 `registry_failed`；新測試用 `RejectingRegistry` 驗證，且掃描仍為 `completed`。

> R-06 Not re-checked this round

> R-07 Not re-checked this round

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx vitest run test/securityAgent` | PASS：7 檔、176 測試全過 | 與 code-summary 的數字一致（新增 3 個）。 |
| `npx tsc --noEmit` | PASS：無輸出 | 型別乾淨。 |

已確認的點：
- 兩次 `finish` 沒有副作用風險：`ScanImportStore.finish` 契約是單一交易，失敗就不寫任何漏洞；第二次呼叫只帶空陣列的失敗紀錄，不會重複寫入。
- 移除修正時測試會失敗：上傳與自動掃描的新測試都斷言 `store.list()` 的紀錄為 `failed／other`，沒有 `persistFailure` 時會停在 `running`；registry 測試斷言有 `registry_failed` log，沒有檢查 `set()` 結果時不會出現。
- log 欄位仍只有 `scanId／targetRepo／status／reason`；其他來源檔的差異（adapters、importer、mapping、report、targetUrl）沒有發現回歸，全套測試通過。
- 前一輪其餘意見人已決定留作已知風險或交給 U2，這次不重提。

### Summary

Major 2 與 Minor（`set()` 結果未檢查）都已正確修好，測試能抓到修正被拿掉的情況，沒有新的阻擋問題；只有一個關於重複 log 的 Minor 備註。
