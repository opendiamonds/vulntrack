# 開發者程式碼掃描（Issue #49：漏洞分析代理改為聊天畫面）

## Developer Code Scan Results

本次為 focused scan，分支 `unit/agent-49-agent-chat`，commit `f5bda7c3d72c90d0d37ed1092718d310186c3fe9`。只讀程式碼，未執行測試、建置或程式。

### Scan Coverage
- **Analyzed deeply**:
  - src/analysisAgent/
  - src/app.ts
  - src/web/layout.tsx
  - src/web/components.tsx
  - src/web/paths.ts
  - public/
  - test/analysisAgent/
  - test/helpers/
  - test/fakes/
- **Skimmed only**:
  - src/web/（`routes/`、`listQuery.ts`、`vulnId.ts`、`externalLink.tsx`、`notFoundPage.tsx`、`trendsQuery.ts`：只讀檔頭與 `register`／匯出）
  - src/settings.ts、src/server.ts、src/contracts/app.ts、src/contracts/settings.ts、src/contracts/logger.ts、src/logger.ts（grep 等級，只確認分析代理的接線）
  - test/web/（grep 等級：`script-src`、`<script` 斷言）
  - eslint.config.js、tsconfig.json、vitest.config.ts、.prettierignore、package.json `scripts`、.env.example、README.md（grep 等級）
- **Left out**:
  - node_modules/
  - data/
  - coverage/
  - package-lock.json
  - .env
  - AI-DLC 自身安裝（`.claude/`、`aidlc/`、`.mcp.json` 的 AI-DLC 伺服器、`.gitignore` 的 AI-DLC 區段）

### Packages Found
- vulntrack — 單一 npm 套件（ESM）— TypeScript — 本機漏洞管理網頁工具；本次相關模組為 `src/analysisAgent/`（漏洞分析代理）

### Build System
- **Type**: npm + tsx（不編譯，`tsc --noEmit` 只做型別檢查）
- **Config Files**: package.json、tsconfig.json（`include`: src、test、scripts、`*.config.ts`）、vitest.config.ts、eslint.config.js、.prettierrc.json、.prettierignore
- **Build Dependencies**: 無前端 build；`public/` 由 `serveStatic` 原樣提供

### APIs Discovered
- HTTP（Hono SSR）— `src/analysisAgent/web/routes.tsx` — 2 個端點：`GET /agent`、`POST /agent/questions`（表單 urlencoded，303 PRG；驗證錯誤與忙碌都回 400 HTML）
- 內部 port — `src/analysisAgent/ports.ts` — `AnalysisAgentRunner.ask(prompt, signal)`、`AgentQuestionStore`（create／finish／fail／listRecent／hasRunning）
- 目前沒有 JSON API、沒有以 id 取單則問答的方法、沒有「對話」概念

### Frameworks & Libraries
- hono — ^5.0.3 — 路由、JSX SSR、`secureHeaders`、`bodyLimit`
- @hono/node-server — ^2.1.12 — `serveStatic`（`public/`）
- zod — ^4.6.7 — 問題驗證（trim、以字元計 1～500）
- node:child_process／node:fs/promises — runner 以 `execFile` 執行 `claude`，提示詞經 stdin

### Test Coverage
- **Test Directories**: test/analysisAgent/（4 檔：routes 14、claudeCodeRunner 13、service 12、prompt 8 個 `it`，另有 `it.each`）、test/helpers/、test/fakes/
- **Test Frameworks**: Vitest（`environment: node`），HTTP 經 `app.request()`；沒有 DOM 環境（無 jsdom）
- **Coverage Config**: absent

### Code Quality Indicators
- **Linting**: ESLint flat config（`eslint .`，`globals.node`，ignores 不含 `public/`）；Prettier `--check .`
- **CI/CD**: 無（刻意不建，`npm run check` 在本機）
- **Documentation**: 每檔繁中檔頭標需求編號；README 有分析代理說明

### Technical Debt Signals
- `public/` 目前只有 `style.css`；手寫瀏覽器 JS 會被 `eslint .` 以 `globals.node` 檢查（`document`、`fetch` 等會被 `no-undef` 擋），且不在 `tsc` 範圍、`npm test` 無 DOM 可測。
- 三個測試斷言 CSP 含 `script-src 'none'`：`test/web/security.test.ts:19`、`test/web/trends.test.ts:237`、`test/analysisAgent/routes.test.ts:266`；`routes.test.ts:268` 與多個 `test/web/*` 斷言 HTML 不含 `<script`。
- `formatAskedAt`／`pad` 與 `soc.tsx`、`securityAgent/web/routes.tsx` 的時間格式化函式重複。

## Handoff Summary
- **Intent-relevant finding**: 現行代理是「單則問答、無對話」的設計：`AgentQuestion`（`src/analysisAgent/types.ts:20`）沒有對話編號或歷史；`buildPrompt(question, snapshot)`（`src/analysisAgent/prompt.ts:63`）只放單一問題；`AgentQuestionStore`（`src/analysisAgent/ports.ts:26`）沒有 `get(id)`，輪詢需要新增讀取方法；`AnalysisAgentService.ask` 回 `{ ok:false, reason:"busy" }`（`service.ts:31`），路由把忙碌對應成 400 HTML（`web/routes.tsx:242`），JSON API 要改成 409；關閉時目前回 303 `?notice=disabled`（`web/routes.tsx:223`）。CSP 在 `src/app.ts:35` 寫死 `scriptSrc: ["'none'"]`，全站共用。背景、單一執行、逾時（180 秒）、log 只記編號／狀態／類別／耗時、stdin 傳提示詞、`--tools ""` 等安全性質都已就緒，可沿用。
- **Risks / follow-up**:
  - CSP 改 `script-src 'self'` 會影響全站，並讓上列 3 個 `'none'` 斷言失敗；`src/app.ts`、`src/web/layout.tsx`、`public/style.css` 屬共用／彥志負責的檔案，依 team.md 先協調。`<script>` 只應出現在 `/agent` 頁，避免打破其他頁「不含 `<script`」的測試；`Layout` 目前沒有放 script 的參數。
  - `public/agent-chat.js` 需要 ESLint 的 browser globals 覆寫（或檔案層級設定），且要決定它如何測試（Vitest 沒有 DOM；可把邏輯放純函式另以 node 測，或只以 HTTP 測試驗證無 JS 路徑與 JSON API）。
  - 多輪提示詞：前幾輪問答屬使用者／模型產生的不受信任內容，需與現有資料區塊同樣處理（標記、`<` 跳脫），並界定 10 輪上限與總長度；log 仍不可寫問題、回答與提示詞。
  - 相對網址：頁面在 `/agent`，`rootPrefix` 算出 `./`；JS 的 fetch 網址應取自頁面上的屬性（例如表單 `action`），不寫死 `/agent/...`，以支援轉址前綴。
  - 跨站請求偽造仍是已接受風險（`src/app.ts:29` 註解）；JSON API 若接受非 JSON 的 Content-Type 會讓跨站表單可觸發，設計時要決定是否檢查 `Content-Type`。
  - 無 JS 時仍需可用：現有表單 POST + 303 + 重新整理的路徑要保留。
