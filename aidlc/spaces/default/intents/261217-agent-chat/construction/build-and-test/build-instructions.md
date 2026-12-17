# 建置說明：漏洞分析代理聊天畫面（Issue #49）

## 安裝相依套件

```bash
npm install
```

- 這次新增兩個 devDependency：`jsdom`、`@types/jsdom`，只給 `test/analysisAgent/agentChat.dom.test.ts` 使用，產品執行時不載入。
- Node.js 依 `.nvmrc` 使用 24 LTS，套件管理一律用 npm。
- 本機目前是 Node v22.23.4；`npm install` 時出現 `better-sqlite3`、`esbuild` install scripts 被 allowScripts 擋下的警告，不影響測試與執行。

## 環境設定

- 沿用 #20 的開關 `ANALYSIS_AGENT_ENABLED`：只有值為 `true` 時才啟用聊天畫面並載入 `agent-chat.js`。
- 啟用時需要本機已安裝 Claude Code CLI（`claude`）；測試不需要。
- 不需要新增資料表或 migration：對話只存在記憶體中，伺服器重新啟動後消失。
- 前端是手寫的 `public/agent-chat.js`，沒有前端 build；由 `serveStatic` 以 `./agent-chat.js` 提供。

## 建置與驗證

專案沒有獨立的建置步驟，由 `tsx` 直接執行 TypeScript。驗證指令：

```bash
npm run check
```

`npm run check` 依序執行型別檢查、ESLint（`public/**/*.js` 使用 browser globals）、`prettier --check` 與 Vitest。

## 在本機執行

```bash
ANALYSIS_AGENT_ENABLED=true npm run dev
```

- 開啟 `http://127.0.0.1:3000/agent`（工作坊環境為 `/code/ports/3000/agent`）。
- 在底部輸入框輸入問題，按 Enter 送出（Shift+Enter 換行）；回答出現後可以直接追問。
- 「開新對話」會清空畫面並開始新的對話。
- 停用瀏覽器的 JavaScript 時，表單送出會導回 `./agent?c=<對話編號>`，重新整理即可看到結果。

## 常見問題

- **頁面沒有反應、回答不會自動出現**：確認 `ANALYSIS_AGENT_ENABLED=true`，並在瀏覽器開發者工具確認 `agent-chat.js` 為 200；未啟用時頁面不載入 script。
- **用 curl 呼叫 `/agent/api/*` 得到 403**：JSON API 只接受同源請求，要帶 `Sec-Fetch-Site: same-origin`，或與 Host 相同的 `Origin`。
- **伺服器重啟後 `?c=` 的對話不見了**：對話存在記憶體中，頁面會顯示「找不到這個對話，已開始新對話」。
