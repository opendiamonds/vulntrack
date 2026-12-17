# 程式摘要：漏洞分析代理（Issue #20）

## 結果

- 計畫 Step 1～12 全部完成。
- `npm run check` 全部通過：型別、ESLint、Prettier、Vitest，共 35 個測試檔、690 個測試。
- 改動前是 31 個測試檔、624 個測試，這次新增 66 個，既有測試保持全綠。
- 單元測試指令 `npx vitest run test/analysisAgent/ test/web/layout.test.ts` 共 75 個測試，全部通過。
- 測試全程只用假 runner、假 exec 與假 workspace，沒有執行真正的 `claude`，也沒有呼叫 git、AWS 或 GitHub。
- 沒有修改 `src/securityAgent/`。

## 新增檔案

| 檔案 | 內容 | 需求 |
|---|---|---|
| `src/analysisAgent/types.ts` | `AgentFailureKind`、`AgentQuestion`、`VulnSnapshot` | FR4.1 |
| `src/analysisAgent/ports.ts` | `AnalysisAgentRunner`、`AgentQuestionStore`、workspace port | FR4.1、FR6.4 |
| `src/analysisAgent/prompt.ts` | `buildSnapshot`：9 個欄位、最多 500 筆、截斷註記<br>`buildPrompt`：系統指示、問題、資料區塊 | FR3.1～FR3.4、NFR1 |
| `src/analysisAgent/claudeCodeRunner.ts` | `CLAUDE_ARGS` 常數；提示詞只經 stdin；`scrubbedEnv`；`data/agent/` 暫存目錄；`parseClaudeOutput`；失敗分類 | FR4.2～FR4.8 |
| `src/analysisAgent/memoryStore.ts` | 記憶體 store，最新的排在最前面 | FR6.4 |
| `src/analysisAgent/service.ts` | 背景執行、同一時間只跑一則、逾時 180 秒、失敗分類、log | FR2.2、FR2.5、FR5.1～FR5.3、NFR3 |
| `src/analysisAgent/web/createAnalysisAgentWeb.ts` | `AnalysisAgentWebDeps` 組裝函式，`server.ts` 與 `createTestApp` 共用 | NFR5 |
| `src/analysisAgent/web/routes.tsx` | `GET /agent`、`POST /agent/questions` | FR1.3、FR1.4、FR2.1～FR2.4、FR6.1～FR6.3、NFR2 |
| `test/fakes/fakeAnalysisRunner.ts` | 假 runner：成功、失敗、永不結束 | NFR4 |
| `test/analysisAgent/*.test.ts` | prompt 8 個、runner 21 個、service 15 個、routes 22 個 | NFR4 |

## 修改的他人檔案

以下改動都只新增內容。團隊已同意 agent-loop 可以修改這些檔案（2026-12-17，訊息 a50fa39b）；PR 說明會列出這些檔案，請負責人審查。

| 檔案 | 改動 | 負責人 |
|---|---|---|
| `src/app.ts` | 在 `registerVulnNotFound`、`serveStatic` 之前註冊 `/agent` | 彥志 |
| `src/web/layout.tsx` | 新增 `NavItem "agent"` 與「漏洞分析代理」導覽 | 彥志 |
| `src/server.ts` | 只有 `ANALYSIS_AGENT_ENABLED === "true"` 才啟用，並組出真正的 runner | 彥志 |
| `src/contracts/app.ts` | 新增 `AppDeps.analysisAgent` | 彥志 |
| `src/contracts/settings.ts`、`src/settings.ts` | 新增 `analysisAgentEnabled()`，預設 `false` | 彥志／金泓 |
| `src/contracts/logger.ts`、`src/logger.ts` | 新增 `agent_question_finished`、`agent_workspace_cleanup_failed` | 彥志 |
| `test/helpers/createTestApp.ts` | 新增 `analysisAgent` 選項 | 彥志 |
| `.env.example`、`.gitignore`、`public/style.css`、`README.md` | 開關說明、`data/agent/`、`.agent-*` 樣式、一行說明 | 彥志 |

## 與計畫的差異

1. 新增 log 事件 `agent_workspace_cleanup_failed { questionId }`，在暫存目錄刪除失敗時記錄。這樣錯誤不會被靜默吞掉，`agent_question_finished` 也維持計畫寫的 4 個欄位。
2. service 新增 `whenIdle()`，讓 HTTP 測試能等背景分析結束。service 自己用 abort 跟 runner 競速，即使 runner 不理會中止訊號，也會在逾時後記成 `timeout`。
3. 對 runner 的額外處理：
   - 回傳值帶 `cleanupFailed` 旗標。
   - `env` 可以注入。
   - workspace 的 `remove` 拒絕刪除 `data/agent/` 以外的路徑。
   - 暫存目錄建立失敗時記成 `runner_failed`。
4. 防範提示詞注入：快照 JSON 裡的 `<` 改寫成 Unicode 跳脫序列，漏洞標題就無法拼出結束標記、跳出資料區塊。
5. 表單：
   - 新增 16 KB 的 `bodyLimit`。
   - 長度以字元數計算。
   - `notice` 訊息表改用 `Map`，避免把原型屬性當成訊息。
6. 測試共 66 個，比計畫估計的約 40 個多。
7. 相對匯入沿用現有寫法，不帶 `.js`，依計畫 Step 1。

## Issue AC 對應測試

| AC | 測試 |
|---|---|
| AC1 | routes「AC1：未啟用」6 個 |
| AC2 | routes「POST 回 303 到 ../agent；分析中顯示問題與提示，完成後顯示回答」；service「立即回傳並建立分析中紀錄…」 |
| AC3 | prompt「AC3：含 id、標題、系統、優先級與今天，不含處理人與來源連結」等 7 個 |
| AC4 | routes「空白／只有空格／501 字 → 400」、「剛好 500 字可以送出」 |
| AC5 | routes「分析中再送出 → 400 顯示忙碌訊息…」；service「分析中再送出回 busy…」 |
| AC6 | routes 失敗與逾時畫面；service 三種失敗、逾時、失敗之後可以再問 |
| AC7 | routes「<script> 與 Markdown 只出現跳脫後的文字，保留換行」 |
| AC8 | claudeCodeRunner「呼叫方式（AC8）」7 個，以及真實 workspace 2 個 |
| AC9 | claudeCodeRunner「失敗分類」4 個、「parseClaudeOutput」8 種情況 |
| AC10 | service log 測試 3 個 |
| AC11 | routes「送 11 則後只顯示 10 則，新的在前；CSP…」 |
