# 需求覆蓋檢查：漏洞分析代理聊天畫面（Issue #49）

**判定：PASS**。42 個需求編號全部實作完成，沒有未覆蓋的項目，也沒有交給其他 Unit 的項目。

這份工作沒有拆 Unit（express，zero-Unit），所有需求都在 Code Generation 實作。

| ID | 已實作 | 實作階段 | 對應檔案 |
|---|---|---|---|
| FR1.1 | 是 | code-generation | `src/analysisAgent/web/routes.tsx` |
| FR1.2 | 是 | code-generation | `src/analysisAgent/web/routes.tsx` |
| FR1.3 | 是 | code-generation | `src/analysisAgent/web/routes.tsx` |
| FR1.4 | 是 | code-generation | `test/analysisAgent/routes.test.ts` |
| FR2.1 | 是 | code-generation | `public/agent-chat.js` |
| FR2.2 | 是 | code-generation | `public/agent-chat.js` |
| FR2.3 | 是 | code-generation | `test/analysisAgent/agentChat.dom.test.ts` |
| FR3.1 | 是 | code-generation | `public/agent-chat.js` |
| FR3.2 | 是 | code-generation | `test/analysisAgent/agentChat.dom.test.ts` |
| FR3.3 | 是 | code-generation | `public/agent-chat.js` |
| FR4.1 | 是 | code-generation | `src/analysisAgent/memoryStore.ts` |
| FR4.2 | 是 | code-generation | `src/analysisAgent/prompt.ts` |
| FR4.3 | 是 | code-generation | `src/analysisAgent/prompt.ts` |
| FR4.4 | 是 | code-generation | `test/analysisAgent/service.test.ts` |
| FR5.1 | 是 | code-generation | `public/agent-chat.js` |
| FR5.2 | 是 | code-generation | `src/analysisAgent/memoryStore.ts` |
| FR6.1 | 是 | code-generation | `test/analysisAgent/agentChat.dom.test.ts` |
| FR6.2 | 是 | code-generation | `public/agent-chat.js` |
| FR6.3 | 是 | code-generation | `src/analysisAgent/web/routes.tsx` |
| FR7.1 | 是 | code-generation | `src/analysisAgent/web/routes.tsx` |
| FR7.2 | 是 | code-generation | `test/analysisAgent/routes.test.ts` |
| FR7.3 | 是 | code-generation | `src/analysisAgent/web/routes.tsx` |
| FR7.4 | 是 | code-generation | `src/analysisAgent/web/routes.tsx` |
| FR7.5 | 是 | code-generation | `test/analysisAgent/routes.test.ts` |
| FR8.1 | 是 | code-generation | `src/analysisAgent/web/api.ts` |
| FR8.2 | 是 | code-generation | `src/analysisAgent/web/api.ts` |
| FR8.3 | 是 | code-generation | `src/analysisAgent/web/api.ts` |
| FR8.4 | 是 | code-generation | `test/analysisAgent/api.test.ts` |
| FR8.5 | 是 | code-generation | `src/analysisAgent/service.ts` |
| FR8.6 | 是 | code-generation | `src/analysisAgent/web/api.ts` |
| FR8.7 | 是 | code-generation | `test/analysisAgent/api.test.ts` |
| FR9.1 | 是 | code-generation | `src/analysisAgent/web/routes.tsx` |
| FR9.2 | 是 | code-generation | `test/analysisAgent/api.test.ts` |
| FR10.1 | 是 | code-generation | `src/app.ts` |
| FR10.2 | 是 | code-generation | `src/web/layout.tsx` |
| FR10.3 | 是 | code-generation | `test/analysisAgent/routes.test.ts` |
| NFR1 | 是 | code-generation | `src/analysisAgent/prompt.ts` |
| NFR2 | 是 | code-generation | `src/contracts/logger.ts` |
| NFR3 | 是 | code-generation | `src/analysisAgent/memoryStore.ts` |
| NFR4 | 是 | code-generation | `test/analysisAgent/agentChat.dom.test.ts` |
| NFR5 | 是 | code-generation | `eslint.config.js` |
| NFR6 | 是 | code-generation | `src/analysisAgent/web/routes.tsx` |

## Issue #49 驗收標準對應

| AC | 測試 |
|---|---|
| AC1 聊天版面 | `routes.test.ts`（泡泡、`role="log"`、底部表單） |
| AC2 不換頁送出 | `agentChat.dom.test.ts`（Enter 送出、按鈕停用、`fetch` 內容）、`api.test.ts`（202） |
| AC3 回答自動出現 | `agentChat.dom.test.ts`（輪詢結束、失敗訊息）、`api.test.ts`（四種失敗類別） |
| AC4 多輪對話 | `service.test.ts`、`api.test.ts`、`prompt.test.ts`（最近 10 輪、截斷註記、資料標記） |
| AC5 開新對話 | `agentChat.dom.test.ts`、`api.test.ts`、`service.test.ts` |
| AC6 回答呈現 | `agentChat.dom.test.ts`（`textContent`、Markdown 元素、禁用 API 掃描）、`routes.test.ts`（跳脫） |
| AC7 沒有 JS 也能用 | `routes.test.ts`（303 導回 `?c=`、兩輪內容） |
| AC8 安全與 API | `api.test.ts`（同源 403、415、400、409、回應不含提示詞或快照） |
| AC9 關閉時 | `api.test.ts`（403、runner 未被呼叫）、`routes.test.ts`（未啟用訊息、不含 `<script`） |
| AC10 測試 | 上述全部；`npm run check` 結束碼 0 |
