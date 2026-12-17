# 程式品質評估（Code Quality Assessment）

## 測試

- 框架：Vitest（`vitest.config.ts` 收 `src/**` 與 `test/**` 的 `*.test.ts(x)`，`passWithNoTests`）。
- 規模：`test/analysisAgent/` 4 個檔、47 個 `it`（routes 14、claudeCodeRunner 13、service 12、prompt 8，另有 `it.each`；commit `f5bda7c`）。`test/securityAgent/` 9 個檔、146 個 `it`（commit `e075879` 時：scanService 36、adapters 31、mapping 21、importer 13、report 12、targetUrl 10、web/routes 9、codeReviewRegistry 7、drizzle/scanStore 7）。其他資料夾未重算。
- 分析代理測試的做法：路由測試以 `createTestApp({ analysisAgent: { enabled, runner, timeoutMs } })` + `app.request()`（表單以 `URLSearchParams` 送出），以 regex 取 `data-testid`／class 區塊；`afterEach` 先 `await deps.analysisAgent.service.whenIdle()` 再關資料庫；服務測試直接組服務，`now` 每次前進 250 ms 讓耗時可重現；runner 測試以假 `exec` 檢查參數完全等於 `CLAUDE_ARGS`、提示詞只在 stdin、環境沒有 token、暫存目錄一定刪除，並以暫存根目錄測真 workspace。
- 瀏覽器端：Vitest `environment: node`、沒有 jsdom 之類的 DOM 套件；目前沒有任何前端 JavaScript，也就沒有前端測試的先例。
- 隔離：每個測試獨立的記憶體 SQLite（經與啟動相同的 `ensureSchema`）、固定今天、假 GitHub client、假 logger；掃描以假 cloner／runner／workspace（`hangingRunner` 測逾時、`timeoutMs: 5`、`abortGraceMs: 0`）與暫存目錄，不呼叫真 git、Claude Code 或 AWS。`ClaudeCodeRunner` 的真實作只以「不存在的執行檔」測 `runner_missing`，並以常數檢查 `REVIEW_PROMPT` 與 `ALLOWED_TOOLS`。
- HTTP：`createTestApp()` + `app.request()`；掃描頁以 `FormData` 上傳、以 `data-testid` 取值。
- 覆蓋率：未設定工具與門檻（team.md 以必測清單為準）。
- 本次未執行測試，以上依檔案內容判讀。

## Lint、格式與型別

- ESLint flat config：recommended + typescript-eslint + prettier；`no-explicit-any: error`、`no-unused-vars`（`_` 開頭參數例外）；`npm run lint` 為 `eslint .`，ignores 只有 `node_modules/`、`data/`、`coverage/`、`aidlc/`、`.claude/`、`docs/`，**`public/` 會被 lint**；`languageOptions.globals` 只有 `globals.node`（沒有 browser）。
- Prettier：`printWidth: 100`；`prettier --check .`，`.prettierignore` 排除 `*.md`（README 除外），`public/` 會被檢查。
- `tsc --noEmit` 涵蓋 `src`、`test`、`scripts`、`*.config.ts`；`public/` 不在型別檢查範圍（沒有 `allowJs`／`checkJs`）。
- 本次範圍內（含 `src/analysisAgent/`、`src/web/`、`public/`、相關測試）沒有 `eslint-disable`、`@ts-ignore`／`@ts-expect-error`、TODO／FIXME。（設定檔本次只略讀。）

## CI/CD

無（刻意不建，`npm run check` 在本機串起 typecheck → lint → format:check → test）。

## 文件

README 完整；每個原始檔有繁中檔頭並標需求編號；`docs/architecture-overview.md` 給使用者；`docs/spikes/` 記錄技術驗證決定（含 Claude Code plugin 的 `oq4-security-agent-plugin.md`）。

## 快速評分

| 面向 | 評分 | 說明 |
|---|---|---|
| 命名 | good | 英文 camelCase／PascalCase，語意清楚 |
| 函式大小 | fair | 多數函式短小；`ScanService.execute` 約 90 行、`securityAgent/web/routes.tsx` 423 行偏長 |
| 錯誤處理 | good | 結果型別、整合邊界轉成失敗類別、刻意忽略處有註解 |
| 測試存在 | good | 每個模組都有對應測試檔 |
| 重複 | fair | `pad`／`formatDateTime` 在 `soc.tsx`、`securityAgent/web/routes.tsx` 與 `analysisAgent/web/routes.tsx`（`formatAskedAt`）各一份；`scrubbedEnv`、`isNotFound`、外層 JSON 解析在 `securityAgent/adapters.ts` 與 `analysisAgent/claudeCodeRunner.ts` 各一份（刻意不互相匯入）；`truncate` 類函式多份；`Severity` 型別在 `mapping.ts` 與 `contracts/domain.ts` 重複 |
| 死碼 | fair | `AppSettings.securityAgentReview` 預留未用；`createScanWeb` 建了永遠不會被呼叫的 cloner／runner／workspace |

## 技術債

- `SECURITY_AGENT_ENABLED` 只寫在 `.env.example` 與 README，`src/` 沒有讀它；`createScanWeb` 寫死 `enabled: false`。
- `src/config.ts` TODO(Issue #23)：AWS Security Agent 帳號名稱佔位。
- GitHub 仍用示範 client；`@octokit/rest` 未安裝；`SkeletonSync` 只匯入第一則警示。
- `VulnRegistry.list()` 忽略 filters 與 page（U4 待做）；`getById` 的 `changes` 一律空。
- 子程序工具（`run()`、`isNotFound`、外層 JSON 解析）都是 `adapters.ts` 私有函式，無法重用。
- 相對匯入副檔名不一致（`securityAgent/` 領域模組、`scripts/` 帶 `.js`，其他不帶）。
- `buildNoticeUrl` 產生根目錄開頭的重導網址，與 FR9.1 相對網址不一致。
- `LogEvent.scan_finished` 的 `status`／`reason` 是 `string`，型別上沒有封閉。
- 分析代理的記憶體 store 沒有筆數上限（只在讀取時取 10 則），長時間執行會一直累積；`parseClaudeOutput` 對 `result` 長度沒有上限。

## Issue #20 的風險（已處理）

上一次掃描列出的九項（提示詞經 stdin、不提供工具的旗標、輸出解析、環境與 cwd、背景單一執行與逾時、開關、共用檔接線、快照欄位、頁面狀態）已由 Issue #20 的實作處理，現況見 `component-inventory.md` 的 Analysis Agent 三個元件。

## 與 Issue #49 相關的風險

1. **CSP 是全站設定**：`src/app.ts` 的 `scriptSrc: ["'none'"]` 套用到所有回應；改成 `'self'` 影響全站，並讓三個斷言 `script-src 'none'` 的測試失敗（`test/web/security.test.ts`、`test/web/trends.test.ts`、`test/analysisAgent/routes.test.ts`）。`'self'` 仍禁止 inline script 與 `eval`，所以 JS 只能是外部檔、不可用 inline 事件屬性。
2. **`<script>` 放在哪裡**：`Layout` 沒有放 script 的參數；多個測試斷言頁面不含 `<script`（`test/web/components.test.ts`、`test/web/trends.test.ts`、`test/analysisAgent/routes.test.ts` 等），只在 `/agent` 頁輸出 script 才不會打破其他頁。`src/app.ts`、`src/web/layout.tsx`、`public/style.css` 依 team.md 屬彥志負責／共用檔，修改前要協調。
3. **靜態檔**：`public/agent-chat.js` 經既有 `serveStatic` 提供；搭配 `nosniff`，回應的 Content-Type 必須是 JavaScript MIME（本次未驗證 `@hono/node-server` 的對照），建議以 `app.request("/agent-chat.js")` 測試鎖住。
4. **lint 與型別**：`eslint .` 會檢查 `public/*.js` 但只有 Node 全域變數（`document`、`window`、`fetch` 等的 `no-undef` 會失敗），要在 `eslint.config.js` 為 `public/` 加 browser globals；`tsc` 不檢查 `public/`。
5. **前端測試**：Vitest 沒有 DOM 環境，也不能新增前端框架或 build；可行做法是把可測的邏輯（例如回應解析、輪詢間隔判斷）寫成不碰 DOM 的函式，或只以 HTTP 測試驗證 JSON API、無 JS 路徑與 HTML 鉤子（`data-testid`、`data-*` 網址）。
6. **多輪對話的資料模型**：`AgentQuestion` 沒有對話編號，`AgentQuestionStore` 沒有 `get(id)` 或依對話列出；`buildPrompt` 只收一個問題。輪詢需要依 id 讀取，多輪需要對話與輪次；`hasRunning()` 是全站單一鎖，忙碌判斷要決定是全站還是每個對話。
7. **前幾輪也是不受信任的內容**：前幾輪的問題與回答（包含模型產生的文字）放進提示詞時，要比照資料區塊加標記與 `<` 跳脫，並限制輪數（最多 10 輪）與總長度；log 仍只記編號、狀態、類別與耗時。
8. **JSON API 的狀態碼與現況不同**：目前忙碌回 400 HTML、關閉回 303 `?notice=disabled`；Issue 要求 JSON 的 409（忙碌）與 403／503（關閉）。現有表單路由的行為（無 JS 時使用）要保留，JSON 端點另外加。錯誤回應不可帶出原始輸出或例外內容。
9. **相對網址**：`rootPrefix` 只在伺服器端；JS 的 fetch 網址要取自頁面上由伺服器輸出的屬性（例如表單 `action` 或 `data-*`），不寫死 `/agent/...`，轉址前綴下才能用。
10. **跨站請求偽造**：仍是已接受風險；JSON 端點若也接受 `application/x-www-form-urlencoded` 或 `text/plain`，跨站表單就能觸發而不需預檢，設計時要決定是否檢查 `Content-Type: application/json`。
