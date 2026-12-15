# Developer 程式碼掃描（vulntrack，完整掃描）

> 掃描對象：`/workshop/vulntrack`（單一 repo，codekb 名稱 `vulntrack`）；快照 commit `e888a8124439a164899eab9d67a257b4fadc6e84`；日期 2026-12-14。只讀程式碼，未執行任何測試、建置或程式。

## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - `src/securityAgent/`（7 個檔案全部逐行閱讀）
  - `test/securityAgent/`（6 個測試檔）
  - `test/fixtures/security-agent/`（README 與 2 份 list-findings JSON）
  - `scripts/scan-once.ts`
  - `package.json`、`package-lock.json`（只查已鎖定的直接依賴版本）、`tsconfig.json`、`eslint.config.js`、`.prettierrc.json`、`.prettierignore`、`vitest.config.ts`、`.nvmrc`、`.env.example`、`.gitignore`（VulnTrack 段落）、`.gitattributes`（非 AI-DLC 部分為空）
  - `vision.md`、`docs/spikes/oq4-security-agent-plugin.md`、`docs/architecture-overview.md`（業務背景）
- **Skimmed only**:
  - `vision-slice2.md`、`docs/team-plan.md`、`docs/po-report.md`、`docs/team-roles.md`（只看分工與定位，不轉錄個人資料）、`CLAUDE.md`（團隊協作段落）
  - 已核准的需求背景：`aidlc/spaces/default/intents/261214-vulntrack-build/inception/requirements-analysis/requirements.md` 的 FR4.9、FR4.11、A17、OQ4（只作業務脈絡，不屬於本 repo 的 codekb 範圍）
- **Left out**:
  - `node_modules/`（依賴，`.gitignore` 忽略）
  - `data/`（`data/scans/` 與 `data/*.db` 由 `.gitignore` 忽略；內含進行中的第三方 clone，未開啟、未列出）
  - `coverage/`（不存在，`.gitignore` 忽略）
  - `.git/`
  - AI-DLC 自身安裝：`.claude/`、`aidlc/`、`aidlc.settings.json`、`.gitignore`／`.gitattributes`／`.claude/CLAUDE.md` 中的 AI-DLC 標記段落

### Packages Found
- `vulntrack` — 單一 npm 套件（`private`、`type: module`）— TypeScript — 本機漏洞管理工具；目前只有 AWS Security Agent 掃描模組 `src/securityAgent/`，Hono 伺服器、資料庫、畫面尚未存在

### Build System
- **Type**: npm 腳本；不編譯（`tsc --noEmit` 只做型別檢查，執行用 `tsx`）
- **Config Files**: `package.json`、`package-lock.json`、`tsconfig.json`、`vitest.config.ts`、`eslint.config.js`、`.prettierrc.json`、`.prettierignore`、`.nvmrc`（24）
- **Build Dependencies**: 單一套件，無 workspace；`scripts/scan-once.ts → src/securityAgent/{adapters,scanService,targetUrl}`；`npm run check` = typecheck → lint → format:check → test

### APIs Discovered
- HTTP 路由 — 無（尚未有 Hono 伺服器）— 0
- 內部 TypeScript 模組 API — `src/securityAgent/` — 約 30 個匯出符號（`ScanService.start/upload`、`importScanResult`、`parseTargetUrl`、`parseReport`、`readReportUpload`、`toCandidates`、`splitByExisting`、`extractReportJson` 等）
- 依賴介面（port）— `src/securityAgent/ports.ts`、`importer.ts` — 4 個：`RepoCloner`、`ScanRunner`、`ScanWorkspace`、`ScanImportStore`
- 外部程序呼叫 — `adapters.ts` — `git clone`／`git rev-parse`、`claude -p`（Claude Code CLI + `aws-agents-for-devsecops` plugin）
- 開發 CLI — `scripts/scan-once.ts` — 1 個（`npx tsx scripts/scan-once.ts <url>`）

### Frameworks & Libraries
- zod — 4.6.7 — 報告 JSON 驗證（唯一的執行期依賴）
- Node.js 內建 — 24 — `child_process.execFile`、`fs/promises`、`crypto.randomUUID`、`AbortController`
- TypeScript — 6.0.3 — 型別檢查（strict）
- Vitest — 5.1.2 — 測試
- tsx — 4.23.16 — 直接執行 TS
- ESLint 10.17.0 + typescript-eslint 8.75.0 + eslint-config-prettier 10.2.0 + @eslint/js 10.0.1 + globals 17.15.0 — lint
- Prettier — 3.10.3 — 格式化
- @types/node — 26.6.12
- 尚未安裝但規格要求：Hono、@hono/node-server、Drizzle ORM、better-sqlite3、@octokit/rest

### Test Coverage
- **Test Directories**: `test/securityAgent/`（6 檔、約 60 個案例）、`test/fixtures/security-agent/`
- **Test Frameworks**: Vitest（`environment: node`、`passWithNoTests: true`）；依賴一律以假實作注入（假 cloner／runner／workspace、`InMemoryScanImportStore`）；檔案系統測試用暫存目錄
- **Coverage Config**: 無（未設覆蓋率工具；團隊不設行覆蓋率門檻）

### Code Quality Indicators
- **Linting**: ESLint flat config `eslint.config.js`（`no-explicit-any: error`、`no-unused-vars` 允許 `_` 開頭參數；忽略 `docs/`、`data/`、`aidlc/`、`.claude/`）；Prettier `printWidth: 100`，忽略所有 `*.md`
- **CI/CD**: 無（刻意不建，關卡在本機 `npm run check`）
- **Documentation**: 無根目錄 README；每個模組有繁體中文檔頭註解並標註對應需求編號（FR4.9、FR4.11、AC1.6.x、A17）；`docs/spikes/` 記錄技術決定

### Technical Debt Signals
- `tsconfig.json` 的 `include` 只有 `src`、`test`、`*.config.ts`：`scripts/scan-once.ts` 不在 `npx tsc --noEmit` 的型別檢查範圍內（ESLint 仍會檢查）
- `tsconfig.json` 設 `jsxImportSource: "hono/jsx"`，但 `hono` 尚未列入依賴；目前沒有 `.tsx` 所以不出錯，骨架合併時需補上
- `ALLOWED_TOOLS`（`adapters.ts`）放寬了 Claude Code 權限：`Bash(zip:*)` 的 zip 本身有 `-TT/--unzip-command` 可執行任意指令；`Bash(aws s3api put-object:*)` 可把任意本機檔案上傳到任意 bucket；`Bash(aws securityagent:*)` 含刪除類子命令。`--expected-bucket-owner` 與「不跑 setup」只靠提示詞約束，不是技術限制
- 已核准需求 A17 寫「不允許任意 shell 與寫檔、只允許讀檔與 plugin 工具」，程式已依 spike 決定放寬；spike 文件說需求修改「另開文件分支處理」，目前需求與程式不一致
- FR4.9 的去重後備鍵（無 finding 識別碼時用 repo + 檔案 + 行號 + 標題）未實作：zod schema 要求 `findingId` 非空，沒有識別碼的報告整份被判為格式不符
- FR4.9 要求漏洞「連回該次掃描紀錄」、掃描紀錄含「報告摘要」：`VulnImportCandidate` 沒有 `scanId` 欄位，`ScanRecord` 沒有摘要欄位（`saveScan` 同時收到兩者，連結可由 store 實作補上）
- `ScanService` 的「同一時間只跑一個」用實例內的布林旗標；伺服器若建立多個實例或多程序就失效
- `FsScanWorkspace` 預設根目錄 `path.resolve("data","scans")` 依賴目前工作目錄
- `scanService.test.ts` 的失敗類別表未涵蓋 `setup_missing`（只在 `adapters.test.ts` 測標記轉換）
- 無 TODO／FIXME／eslint-disable／`@ts-` 標記

## Handoff Summary
- **Intent-relevant finding**: 掃描功能的領域邏輯已完整且以介面隔離：`ScanService`（`src/securityAgent/scanService.ts`）負責白名單驗證、單一執行、60 分鐘逾時與失敗分類；`ClaudeCodeRunner`（`adapters.ts` L177–L220）以 `execFile` 參數陣列呼叫 `claude -p`，先移除被掃描 repo 的 `.claude`／`CLAUDE.md`／`.mcp.json`（L149–L160）並預寫 `.security-agent/config.json`；`importScanResult`（`importer.ts`）定義 `ScanImportStore` 交易介面，但只有記憶體實作，沒有 Drizzle 實作、HTTP 路由與畫面——這些要等骨架。
- **Risks / follow-up**: (1) `ALLOWED_TOOLS` 中 `zip`、`aws s3api put-object`、`aws securityagent` 的前綴允許範圍大於實際需要，在提示注入情境下可能執行任意指令或外洩檔案（`adapters.ts` L117–L132），應由 devsecops 評估；(2) 需求 A17／FR4.9 與程式的工具清單、逾時（15→60 分鐘）不一致，需求文件尚未更新；(3) `scripts/` 不在型別檢查範圍；(4) `hono` 未安裝但 tsconfig 已指向 `hono/jsx`；(5) 去重後備鍵與「連回掃描紀錄」未實作。
