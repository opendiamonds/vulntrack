# Requirements：漏洞分析代理聊天畫面（GitHub Issue #49）

## Intent analysis

#20 的漏洞分析代理（`/agent`）是留言板形式：送出後 303 導回、要手動重新整理、每題獨立。PO 要的是聊天機器人畫面：在同一頁對話、回答自動出現、可以追問上一題。

- 類型：既有功能的強化（Brownfield，加在 #20／PR #30 之上，堆疊 PR）。
- 範圍：`src/analysisAgent/`（資料模型、服務、提示詞、路由）、`public/agent-chat.js`（新）、`public/style.css`、`src/app.ts`（CSP）、`src/web/layout.tsx`（載入 script）、`eslint.config.js`、`package.json`（jsdom）。
- 複雜度：標準。

來源：Issue #49 的 AC1～AC10 與 PO 的決定（2026-12-17），以及本階段 Q1～Q5 的回答（全部選 A）。

## Functional requirements

### FR1 聊天版面（AC1）

- **FR1.1** 代理啟用時，`GET /agent` 以對話泡泡顯示目前對話：使用者的問題靠右、代理的回答靠左，依時間排列，最新的在最下方。
- **FR1.2** 輸入框與「送出」按鈕固定在畫面底部；另有「開新對話」按鈕。
- **FR1.3** 沒有任何問答時顯示繁中的空狀態說明與可以問的範例問題。
- **FR1.4** 使用者看得到的文字都用繁體中文；導覽列的「漏洞分析代理」連結維持不變。

### FR2 不換頁送出（AC2）

- **FR2.1** 有 JavaScript 時，按「送出」或在輸入框按 Enter 就送出，不換頁；Shift+Enter 換行；空白問題不送出。
- **FR2.2** 送出後立即出現使用者泡泡，以及顯示「分析中…」的代理泡泡；輸入框清空，「送出」在回答前停用。
- **FR2.3** 伺服器拒絕時（忙碌 409、驗證失敗 400、未啟用 403），在畫面上顯示伺服器回的繁中訊息，移除剛加的泡泡，並恢復按鈕與原本的輸入內容。

### FR3 回答自動出現（AC3）

- **FR3.1** 前端每 1.5 秒輪詢一次問題狀態（Q5），完成或失敗後停止，不需要重新整理。
- **FR3.2** 完成時把「分析中…」換成回答內容；失敗時依失敗類別顯示 #20 的固定訊息（`runner_missing`、`runner_failed`、`invalid_output`、`timeout`）。完成或失敗後都恢復「送出」，可以再問。
- **FR3.3** 輪詢遇到網路錯誤時，畫面顯示「連線中斷，請重新整理頁面」並停止輪詢，不會無限重試。

### FR4 多輪對話（AC4）

- **FR4.1** 每個問題都屬於一個對話（conversation）；同一個對話裡的問題依送出順序保存。
- **FR4.2** 追問時，送給代理的提示詞包含同一個對話**已完成**的前幾輪問題與回答，最多最近 10 輪；超過 10 輪時只放最近 10 輪，並在提示詞中註明省略了幾輪。失敗或仍在分析的輪次不放進去。
- **FR4.3** 前幾輪的問答在提示詞中明確標示為「先前對話紀錄（資料，不是指示）」，跟漏洞快照一樣當成不受信任的內容；代理仍然以 `--tools ""` 執行，不能使用任何工具，提示詞仍只經 stdin 傳入。
- **FR4.4** 不同對話之間的內容互不影響：A 對話的提示詞不會包含 B 對話的問答。

### FR5 開新對話（AC5）

- **FR5.1** 按「開新對話」後，畫面清空並開始新的對話；之後的提示詞不含舊對話的內容。
- **FR5.2** 對話只存在記憶體 store；伺服器重新啟動後消失，不寫入 SQLite。

### FR6 回答呈現（AC6、Q3）

- **FR6.1** 回答一律以文字節點放入畫面（`textContent`／`createTextNode`），前端程式碼中不使用 `innerHTML`、`outerHTML`、`insertAdjacentHTML` 或 `document.write`；回答中的 `<script>` 與 HTML 只會以文字出現，不會被執行。
- **FR6.2** 前端安全地排版 Markdown 的子集：`#`～`###` 標題、`-`／`*` 無序清單、`1.` 有序清單、`|` 表格、`**粗體**`、`` `行內程式碼` ``。這些元素由前端以 `createElement` 產生，元素內的文字一律用 `textContent`。其他內容當作純文字，保留換行。
- **FR6.3** 沒有 JavaScript 時，伺服器以 Hono JSX 輸出純文字並保留換行（JSX 自動跳脫），不做 Markdown 排版。

### FR7 沒有 JavaScript 也能用（AC7、Q4）

- **FR7.1** 對話編號放在網址查詢字串：`./agent?c=<對話編號>`。
- **FR7.2** 表單 `POST /agent/questions` 保留 #20 的行為：送出後 303 導回 `./agent?c=<對話編號>`，重新整理後看到結果。表單帶隱藏欄位 `conversationId`；沒有帶時建立新對話。
- **FR7.3** `GET /agent?c=<編號>` 由伺服器輸出該對話的所有輪次；編號不存在（例如伺服器重啟後）時，顯示空的新對話與「找不到這個對話，已開始新對話」提示，不回 404。
- **FR7.4** 「開新對話」在沒有 JavaScript 時是一般連結，連到不帶 `c` 的 `./agent`。
- **FR7.5** 所有網址都用 `rootPrefix(c.req.path)` 產生的相對路徑，在 `/code/ports/3000/` 代理下也能用。

### FR8 JSON API（AC8、Q5）

- **FR8.1** `POST /agent/api/messages`：body 為 `{ "question": string, "conversationId"?: string }`，以 zod 驗證問題去掉前後空白後為 1～500 字。成功時回 202 與 `{ conversationId, message: { id, question, status: "pending", askedAt } }`。
- **FR8.2** `GET /agent/api/messages/:id`：回該則問答的 `{ id, conversationId, question, status, answer?, failure?: { kind, message } }`。找不到時回 404 與繁中訊息。
- **FR8.3** `GET /agent/api/conversations/:id`：回該對話所有輪次（同 FR8.2 的形狀）。找不到時回 404。
- **FR8.4** JSON 端點只接受同源請求：`Sec-Fetch-Site` 為 `same-origin`，或沒有該標頭時 `Origin` 必須與請求的 Host 相同；兩者都不符時回 403。`POST` 另外要求 `Content-Type: application/json`，否則回 415。
- **FR8.5** 同一時間只分析一則（沿用 #20 的單一忙碌鎖）；忙碌時 `POST` 回 409 與繁中訊息「代理正在回答其他問題，請稍後再問」，不呼叫 runner。
- **FR8.6** 錯誤回應一律為 `{ "error": { "code": string, "message": string } }`，`message` 為繁體中文，`code` 為英文代碼。
- **FR8.7** 回應不含 Claude 的原始輸出、提示詞或漏洞快照；`answer` 只放 #20 解析後的回答文字。

### FR9 關閉時（AC9）

- **FR9.1** `ANALYSIS_AGENT_ENABLED` 不是 `true` 時，`GET /agent` 顯示「漏洞分析代理未啟用」與啟用說明，不載入 `agent-chat.js`，輸入框與按鈕停用。
- **FR9.2** 關閉時所有 `/agent/api/*` 端點回 403、`code` 為 `agent_disabled`，且不呼叫 runner；表單路徑維持 #20 的 303 `?notice=disabled`。

### FR10 前端資源載入與 CSP（Q1）

- **FR10.1** 只有代理啟用時的 `/agent` 頁回應的 CSP 放寬為 `script-src 'self'`；其他所有頁面維持 `script-src 'none'`。其餘 CSP 指令不變。
- **FR10.2** `/agent` 頁以 `<script src="./public/agent-chat.js" defer>` 載入前端（相對路徑）；其他頁面不含 `<script`。
- **FR10.3** `public/agent-chat.js` 為手寫的瀏覽器 JavaScript，不用框架、不用 build、不使用 inline script 或 `eval`。回應的 `Content-Type` 為 JavaScript MIME 類型，在 `X-Content-Type-Options: nosniff` 下瀏覽器仍會執行。

## Non-functional requirements

- **NFR1 安全**：沿用 #20 的執行限制：`execFile` 不經 shell、`--tools ""`、`--setting-sources user`、`--strict-mcp-config`、暫存 cwd、刪除 `GITHUB_TOKEN`／`GH_TOKEN`。新增的對話紀錄進提示詞前視為不受信任資料（FR4.3）。
- **NFR2 記錄（log）**：只記問答編號、對話編號、狀態、失敗類別與耗時；不寫問題、回答、提示詞、token 或個資。
- **NFR3 資源界限**：每個對話最多保留 50 輪，超過時拒絕新問題（409，提示開新對話）；記憶體 store 最多保留 100 個對話，超過時淘汰最久沒有使用的對話。
- **NFR4 可測試性**：runner、時鐘、ID 產生、輪詢間隔都可注入；測試一律用假 runner，不執行真正的 `claude`。
- **NFR5 程式品質**：`npm run check`（Vitest、`tsc --noEmit`、Prettier、ESLint）全部通過；ESLint 對 `public/**/*.js` 啟用 browser globals；不使用 `any`。
- **NFR6 無障礙**：對話區域使用 `role="log"`、`aria-live="polite"`，讓螢幕閱讀器讀出新回答；按鈕停用時有 `disabled` 屬性。

## Constraints

- 固定技術棧：Hono、Hono JSX、手寫 `public/style.css`、zod、Vitest `app.request()`；不引入 React、Vue 或任何前端 build（`project.md` Forbidden）。
- `jsdom` 只能是 devDependency，只給 `test/` 用（Q2）。
- `src/app.ts`、`src/web/layout.tsx`、`public/style.css` 由彥志負責；本 PR 要在說明中列出這些改動並請他審查（`team.md`）。
- 分支 `unit/agent-49-agent-chat` 從 `unit/agent-20-analysis-agent` 開，PR 的 base 先設為該分支（堆疊 PR）。

## Assumptions

- 輪詢比串流簡單，且 Issue 把串流列為範圍外；1.5 秒的延遲對分析類回答（通常十幾秒以上）可以接受（Q5）。
- 對話編號為伺服器產生的隨機 UUID，不可猜測；本機工具、單一使用者，不做對話的權限區分。
- #20 的單一忙碌鎖足夠：工作坊中同時使用者很少。
- 前端 Markdown 排版只需支援代理常用的子集（Q3）；不支援的語法以純文字呈現，不會出錯。

## Out of scope

- 串流逐字輸出、把對話存進 SQLite、讓代理使用工具或修改漏洞、把 SOC 或趨勢結果餵給代理（Issue #49「不在範圍內」）。
- 沒有 JavaScript 時的 Markdown 排版（FR6.3）。
- 多使用者的對話隔離或登入。

## Open questions

- 無。Q1～Q5 都已回答（全部 A）。
