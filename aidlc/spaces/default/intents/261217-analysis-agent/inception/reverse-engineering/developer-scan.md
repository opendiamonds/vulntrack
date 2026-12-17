# 開發者掃描交接（Issue #20：漏洞分析代理）

針對性掃描（Focused scan），repo `vulntrack`，分支 `unit/agent-20-analysis-agent`，commit `e075879fd3213df6cd6a1f29bd3ae506b34501a6`，2026-12-17。只讀程式碼，未執行測試、建置或任何程式（含 `claude`）。

## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - `src/securityAgent/`（含 `web/`、`drizzle/`；`ports.ts`、`adapters.ts`、`scanService.ts`、`web/*` 逐行讀過，其餘模組讀檔頭與匯出）
  - `src/settings.ts`
  - `src/contracts/`
  - `src/web/`（含 `routes/`）
  - `src/app.ts`
  - `src/server.ts`
  - `src/registry/`
  - `src/logger.ts`
  - `test/helpers/`
  - `test/securityAgent/`（含 `web/`、`drizzle/`；讀 setup、假實作與 describe 結構）
- **Skimmed only**:
  - `.env.example`、`README.md`（只為確認 `SECURITY_AGENT_ENABLED` 的說明，grep 等級）
  - `scripts/scan-once.ts`（只 grep `process.env` 用法）
- **Left out**：`node_modules/`、`data/`、`.env`、AI-DLC 自身安裝；範圍外的 `src/soc/`、`src/status/`、`src/db/`、`src/seed/`、`src/sync/`、`src/github/`、`src/triage/`、`src/sources/`、`test/web/` 等未開啟。

### Packages Found
- `vulntrack` — 單一 npm 套件 — TypeScript（ESM）— 本機漏洞管理網頁。技術棧與版本見 codekb `technology-stack.md`（本次未變）。

### Build System
- **Type**：npm + tsx（不編譯）；`tsc --noEmit` 型別檢查。
- **Config Files**：`package.json`、`tsconfig.json`、`vitest.config.ts`、`eslint.config.js`（本次未重讀，沿用 store）。

### APIs Discovered
- HTTP（Hono）— `src/app.ts` 註冊 7 組路由：`/`、`/sync`、`/systems`、`/soc*`、`/scans*`、`/vulns/:id`、`/vulns/:id/*`；最後 `serveStatic` 與 `app.notFound`。完整表見 codekb `api-documentation.md`。

### Frameworks & Libraries
- hono（含 `hono/body-limit`、`hono/secure-headers`、`hono/route`）、drizzle-orm、better-sqlite3、zod；`node:child_process`、`node:fs/promises`（只在 `src/securityAgent/adapters.ts`）。

### Test Coverage
- **Test Directories**：`test/securityAgent/`（9 檔、146 個 `it`）、`test/helpers/`。
- **Test Frameworks**：Vitest；HTTP 以 `createTestApp()` + `app.request()`。
- **Coverage Config**：無。

### Code Quality Indicators
- **Linting**：ESLint flat config + Prettier（沿用 store）。
- **CI/CD**：無（刻意不建）。
- **Documentation**：每檔繁中檔頭並標需求編號。

### Technical Debt Signals
- `SECURITY_AGENT_ENABLED` 在 `.env.example`／README 有說明，但 `src/` 沒有任何地方讀它：`createScanWeb` 寫死 `enabled: false`（`src/securityAgent/web/createScanWebDeps.ts:61-66`）。
- `AppSettings.securityAgentReview()` 永遠回 `security_agent_review_disabled`，沒有使用者（`src/settings.ts:34`）。
- `src/securityAgent/web/` 相對匯入不帶 `.js`，同資料夾其他模組帶 `.js`。
- `ScanService` 預設 log 是 `console.info(JSON)`；網頁組裝時改接 `Logger` 的 `scan_finished`（`createScanWebDeps.ts:70`）。
- `LogEvent` 的 `scan_finished` 用 `status: string`、`reason: string | null`，比其他事件寬鬆（`src/contracts/logger.ts:129-135`）。

## Handoff Summary
- **Intent-relevant finding**：
  1. `ClaudeCodeRunner.run`（`src/securityAgent/adapters.ts:366-411`）以 `execFile` 不經 shell 呼叫 `claude`，參數是 `-p <REVIEW_PROMPT> --output-format json --plugin-dir <dir> --setting-sources user --strict-mcp-config --allowedTools <清單…>`；`cwd` 是 clone 下來的 repo，`env` 是 `{ ...scrubbedEnv(), AWS_REGION }`，`maxBuffer` 10 MB，`signal` 中止。**提示詞是放在參數，不是經 stdin**；模組內的 `run()` 包裝（`:98-120`）沒有 stdin 支援、也沒匯出。
  2. 可直接重用：`scrubbedEnv()`（已匯出，刪 `GITHUB_TOKEN`、`GH_TOKEN`）。需自行實作：stdin 寫入、`{ result, is_error }` 外層解析（`extractReportText` 是私有的，而且會截取 `{…}`，只適用報告）、ENOENT 判斷（`isNotFound` 私有）、空暫存 cwd（`FsScanWorkspace` 綁在 `data/scans/`）、分析專用的失敗分類（`ScanStepError.kind` 只允許掃描類別）。
  3. 背景執行與單一執行的範本：`ScanService.start`（`scanService.ts:216-268`）在第一個 `await` 前把 `running` 設為 `true`，建立「進行中」紀錄後回 `{ ok: true, done }`，`done` 不會 reject，`finally` 解鎖；`execute` 以 `AbortController` + `setTimeout` 逾時，`withAbort` 讓不理 signal 的依賴也能結束，`clearTimeout` 在 `finally`。
  4. 設定開關沒有先例可抄：`.env` 只由 `server.ts` 以 `process.env.X` 讀，然後把值傳進組裝函式（`server.ts:60-62`、`:102`）；`AppSettings` 只放 GitHub 與帳號名稱。`ANALYSIS_AGENT_ENABLED` 需要新的解析（例如只有 `"true"` 才啟用）。
  5. 網頁模式：`createScanWeb()` 組裝 service 與 store，回 `{ deps, store }`，`deps` 放進 `AppDeps.scans`；`server.ts` 與 `createTestApp` 共用同一組裝函式。POST 成功時 303 相對重導（`./<id>?notice=…`），預期錯誤回 400 並重畫表單、寫入失敗 500；進行中狀態只顯示「完成後重新整理即可看到結果」，因為 CSP `script-src 'none'`，頁面沒有 JavaScript 輪詢。
  6. 新增到 `AppDeps` 的必填欄位會同時破壞 `server.ts` 與 `test/helpers/createTestApp.ts` 的物件字面值，兩處都要補；導覽要加進 `NavItem` 聯集與 `Layout` 的 `<li>`；新 log 事件要加進 `LogEvent` 聯集與 `formatLogEvent` 的窮舉 switch。
  7. `VulnRegistry.list(filters, page, today)` 不理會參數，回傳全部漏洞，依 `priority IS NULL`、`priority`、`dueDate`、`id` 排序；每筆是 17 欄的 `Vulnerability`（含 `assignee`、`sourceUrl`、`issueUrl`、`createdAt`）。
- **Risks / follow-up**：
  - `claude` 在「不允許工具」與「提示詞經 stdin」兩點的確切旗標，repo 內沒有先例（掃描用的是 `--allowedTools` 白名單、提示詞放參數），需要在設計階段確認，不能照抄。
  - 快照沒有大小上限（`list()` 不分頁）；`assignee` 可能是人名，放進提示詞前要決定是否排除。
  - `/agent/questions` 的 `rootPrefix` 是 `../`；從它 303 到 `./<id>` 會解析成 `/agent/<id>`，與 `/scans/upload` 的做法相同。
  - 路由要註冊在 `registerVulnNotFound` 與 `serveStatic` 之前（`src/app.ts:240-251`）。
