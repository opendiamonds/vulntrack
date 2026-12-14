## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14T09:45:55Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261214-vulntrack-build/construction/u1-walking-skeleton/nfr-design/reliability-design.md > 第 2 節 資料庫連線（`PRAGMA journal_mode = WAL`）與第 6 節 回復 | 設計開啟 WAL，但回復方式（本文第 6 節、NFR1.9、啟動失敗訊息「可能需要刪除 data/app.db」、C3 的破壞性變更說明）都只叫人刪 `data/app.db`。WAL 模式下程式被 Ctrl+C 或 tsx 重啟殺掉時，`app.db-wal`、`app.db-shm` 會留在磁碟上；只刪 `app.db` 後，殘留的 WAL 可能被套到新建的資料庫上，造成損壞或出現舊資料。設計給的理由（「寫入中途中斷時較不易損壞」）對單人、單連線的本機程式沒有實際需求。第 2 節自己寫了 `.gitignore` 涵蓋 `-wal`、`-shm`，卻沒有讓回復步驟一起處理 | 二選一：不開 WAL（維持預設 rollback journal，回復只需刪 `data/app.db`）；或把回復方式、啟動失敗訊息與 PR 說明範本都改成「刪除 `data/app.db*`（含 `-wal`、`-shm`）」，並讓 `openDatabase` 在記憶體資料庫時略過 WAL 設定 | New |
| R-02 | Major | aidlc/spaces/default/intents/261214-vulntrack-build/construction/u1-walking-skeleton/nfr-design/reliability-design.md > 第 1 節 建表與補欄位 步驟 3、4 | 依 `getTableConfig` 組 DDL 的流程遺漏兩件會被後續 Unit 踩到的事。(a) 步驟 3 的 `CREATE TABLE` 只寫主鍵、NOT NULL、預設值，沒有外鍵；但 `contract-summary.md` C3 規定 `status_changes.vulnerability_id -> vulnerabilities.id`，第 2 節也為此開 `foreign_keys = ON`，也沒寫父表要先建。(b) 步驟 4 只擋「不可為空又沒預設值」；SQLite `ADD COLUMN` 還不能加 PRIMARY KEY 或 UNIQUE 欄位、不能用非常數預設值（如 `CURRENT_TIMESTAMP`），在 `foreign_keys = ON` 時帶 REFERENCES 的新欄位預設值必須是 NULL；Drizzle 的 `$defaultFn` 也沒有 SQL 預設值可抄。這些情況目前會到執行時才報 SQLite 錯誤，與 C3「新欄位必須可為空或有預設值」的檢查不一致。這份 DDL 產生器是全部 16 個 Unit 共用的 | 補寫：建表要輸出外鍵與依外鍵排序建表；步驟 4 的拒絕條件列全（NOT NULL 無預設、PK／UNIQUE、非常數預設、`$defaultFn`），並以明確的程式錯誤訊息指出表與欄位；為這些條件各寫一個 `ensureSchema` 測試（含舊版表補欄位的 NFR7.3 測試） | New |
| R-03 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/construction/u1-walking-skeleton/nfr-design/security-design.md > 第 2 節 安全標頭與 CSP | 表格與驗證表都說 `X-Frame-Options: DENY`，但示意程式沒設 `xFrameOptions`，文字又說「其餘標頭用 `secureHeaders` 的預設值」。Hono `secureHeaders` 的預設是 `SAMEORIGIN`，照設計實作會讓驗證項「回應含 `X-Frame-Options: DENY`」失敗 | 在示意與文字中明確加上 `xFrameOptions: 'DENY'`，並寫清 `xContentTypeOptions` 保持預設的 `nosniff` | New |
| R-04 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/construction/u1-walking-skeleton/nfr-design/security-design.md > 第 7 節 機密處理 與 traceability.json NFR3.1 | token 放在 `AppSettings` 閉包、`github()` 只回 `{ repo }`，卻說「token 只傳給 GitHubClient 的建立函式」，沒說 token 怎麼從閉包取出來給 U9 的 Octokit client（沒有 getter 就拿不到，有 getter 就等於外露）。另外 `traceability.json` 的 NFR3.1 target 寫「第 7 節……`.env` 列入 `.gitignore`」，但第 7 節沒有這句，`.gitignore` 只在 reliability-design 第 2 節提到 `data/`。`github()` 實際型別也是 C14 的 `Result<{ repo }, github_not_configured>`，不是單純 `{ repo }` | 寫明 token 交接方式（例如 `server.ts` 同時建立 settings 與 GitHubClient，只在那一處讀 `process.env.GITHUB_TOKEN`）；在第 7 節加上 `.env` 列入 `.gitignore`；`github()` 的回傳型別對齊 C14 | New |
| R-05 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/construction/u1-walking-skeleton/nfr-design/reliability-design.md > 第 4 節 啟動失敗 | port 被占用（`EADDRINUSE`）在 `@hono/node-server` 的 `serve()` 是以 server 的 `error` 事件非同步通知，不會被步驟順序的 try/catch 接到；設計只寫「每一步失敗都轉成中文原因」，沒說要掛 `server.on('error')`，也沒說失敗後如何確保程序結束。NFR1.8 唯一的驗證就是這一項 | 在設計裡寫明對 `serve()` 回傳的 server 掛 `error` 事件處理，處理中關閉資料庫並設 `process.exitCode = 1` | New |
| R-06 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/construction/u1-walking-skeleton/nfr-design/traceability.json > upstream_ids 與 coverage | 上游需求有 NFR2.1～2.3、NFR8.1～8.2、NFR9.1～9.3（NFR5 為 N/A），`logical-components.md` 與 `observability-design.md` 也引用它們，但 `upstream_ids` 與 `coverage` 完全沒有這些編號，覆蓋清單不完整 | 補上 NFR2、NFR8、NFR9 各子編號（指向 `logical-components.md`、`observability-design.md`）與 NFR5（N/A，屬 `u9-octokit-client`） | New |
| R-07 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/construction/u1-walking-skeleton/nfr-design/observability-design.md > 第 1 節 `LogEvent` | `schema_warning` 事件不在 NFR9.1「終端機只印這些事件」的清單內（啟動、種子、同步結果、程式錯誤），設計與需求不一致；且 `ensureSchema` 在建立 logger 之前就要印，依賴順序沒交代 | 把 `schema_warning` 補進需求，或改為只在 `ensureSchema` 回傳值報告、由 `server.ts` 決定是否印；並寫明 logger 先於 `ensureSchema` 建立 | New |
| R-08 | Minor | aidlc/spaces/default/intents/261214-vulntrack-build/construction/u1-walking-skeleton/nfr-design/security-design.md > 第 1、3 節 | 只綁 127.0.0.1 擋不了 DNS rebinding：惡意網站可讓瀏覽器把自己的網域解析到 127.0.0.1:3000，並以 JavaScript 讀取回應（CSP 只管本站頁面）。文件把風險限定為「最多多匯入警示」，只考慮了 CSRF 的寫入面，沒有提到讀取面（漏洞資料外洩）。對 U1 影響低，但 `createApp` 一處的 `Host` 檢查成本很低 | 在 NFR6.2 的已接受風險說明中補一句 DNS rebinding 的評估；或在 `createApp` 加只允許 `127.0.0.1:3000`、`localhost:3000` 的 `Host` 檢查 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 無（本階段沒有可執行的驗證工具；尚無程式碼） | 不適用 | 以人工交叉比對 NFR 需求、C3／C14 契約與 traceability.json；未發現不存在的 Unit slug 或契約編號 |

### Summary

整體設計與固定技術棧、C1～C16 契約及 Forbidden／Mandated 規則一致，各 NFR 都有對應的設計與驗證方式。人在核准前最該權衡的是兩點：WAL 與「只刪 `app.db`」的回復方式互相抵觸，以及共用的 `ensureSchema` 對外鍵與 SQLite `ADD COLUMN` 限制的描述不完整；其餘為可在實作時順手修正的 Minor。
