# Build and Test 摘要：漏洞分析代理聊天畫面（Issue #49）

## 整體狀態

**成功。**

- 型別檢查、ESLint、Prettier、Vitest 全部通過。
- 828 個測試全綠：比改動前淨增 79 個，原有測試沒有回歸。
- 需求覆蓋檢查通過：42 個需求編號全部實作，Issue #49 的 AC1～AC10 都有測試。
- 本機冒煙檢查通過：CSP 只在 `/agent` 放寬、`agent-chat.js` 以 JavaScript 類型提供、跨站請求 403；以真正的 Claude Code 完成兩輪問答。

## 前置條件

- Node.js 24 LTS 與 npm，並執行過 `npm install`（新增 devDependency `jsdom`、`@types/jsdom`）。
- 測試不需要外部服務、網路，也不需要 Claude Code CLI。

## 測試類型

- **單元測試**：store（對話、上限、淘汰）、prompt（多輪、截斷、資料標記）、service（對話、上限、忙碌、log）。
- **整合測試**：在 Node 中用 Hono `app.request()` 搭配記憶體 SQLite 與假 runner，測 `/agent` 頁面、表單與 JSON API。
- **前端測試**：jsdom 載入伺服器輸出的 HTML 與 `public/agent-chat.js`，以假 `fetch` 與假計時器測送出、輪詢、`textContent` 與 Markdown 排版。
- **安全**：同源檢查、Content-Type 限制、回應不含提示詞與快照、`textContent` 呈現、禁用 DOM HTML API 的原始碼掃描、只在 `/agent` 放寬 CSP，都已涵蓋在上述測試中。Test Strategy 是 Minimal，所以沒有另外產生整合、效能或安全測試說明。
- **效能**：不適用，沒有效能目標；輪詢間隔 1.5 秒可注入並有測試。

## 覆蓋率期望

專案沒有行覆蓋率門檻。以下標準都已達成：

- 每條需求至少一個測試。
- 每個新增或修改的元件至少一個正常路徑測試。
- 4 種失敗分類在 API 與前端都有測試。

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-STRAT-MIN | `code-generation-plan.md` Testing Contract（minimal） | 每條需求至少一個測試，每個元件至少一個正常路徑測試 | 42 個需求編號都有測試；6 個元件都有正常路徑測試 | `test-results.md`、`cross-unit-traceability.md` | build-and-test | Met |
| TC-FLOOR-GREEN | Testing Contract scope_floor | 既有測試保持全綠 | 原有測試全部通過 | `npm run check` 結束碼 0 | build-and-test | Met |
| TC-TEAM-FAILKINDS | `team.md` Testing Posture | 每一種失敗分類都有測試 | 4 種失敗分類都有測試 | `test-results.md` | build-and-test | Met |
| TC-AC10-FRONTEND | Issue #49 AC10 | 前端 JS 測送出、輪詢結束、`textContent` | 三項都有 jsdom 測試 | `agentChat.dom.test.ts` | build-and-test | Met |
| TC-TYPECHECK | `team.md` Testing Posture | `npx tsc --noEmit` 沒有錯誤 | 0 個錯誤 | 結束碼 0 | build-and-test | Met |
| TC-LINT-FORMAT | `team.md` Code Style | ESLint、Prettier 沒有錯誤 | 0 個錯誤 | `npm run check` 結束碼 0 | build-and-test | Met |
| TC-CI | `org.md` Testing Posture | 不適用 | — | — | — | N/A：本計畫沒有 CI Pipeline，`team.md` 規定不建 CI |

## 就緒評估

可以開 PR（堆疊在 `unit/agent-20-analysis-agent` 上）。

- PR 說明要列出修改到的他人檔案（`src/app.ts`、`src/web/layout.tsx`、`public/style.css`、`eslint.config.js`、`package.json`、`package-lock.json`、`src/contracts/logger.ts`），請彥志審查。
- QA 驗收後由人以 squash 合併；#30 先合併後，把這個 PR 的 base 改回 `main`。
