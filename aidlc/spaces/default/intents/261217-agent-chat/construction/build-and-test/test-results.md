# 測試結果：漏洞分析代理聊天畫面（Issue #49）

執行日期：2026-12-17，分支 `unit/agent-49-agent-chat`。

## 建置

| 指令 | 結束碼 | 結果 |
|---|---|---|
| `npx tsc --noEmit` | 0 | 沒有型別錯誤，範圍包含 `src`、`test`、`scripts` |
| `npx eslint .` | 0 | 沒有錯誤（含 `public/agent-chat.js`） |
| `npx prettier --check .` | 0 | 沒有格式問題 |
| `npm run check` | 0 | 型別、ESLint、Prettier、Vitest 全部通過 |

## 單元測試

指令取自 `unit-test-instructions.md`：

```bash
npx vitest run test/analysisAgent/ test/web/
```

- 結束碼 0。
- 19 個測試檔、286 個測試全部通過，沒有失敗或略過。

## 完整測試

`npm run check` 中的 Vitest 結果：

- 42 個測試檔、828 個測試全部通過。
- 改動前為 39 個檔、749 個測試，淨增 79 個：API 30 個、前端 jsdom 16 個、store 9 個（含搬移的 2 個），其餘在 prompt、service、routes 測試中新增或修改。
- 原有測試沒有回歸；`test/web/security.test.ts`、`trends.test.ts` 中其他頁面 `script-src 'none'` 的斷言未修改且通過。
- 測試只用假 runner 與假 `fetch`，沒有執行真正的 `claude`、GitHub 或 AWS。
- `public/agent-chat.js` 中 `innerHTML`、`outerHTML`、`insertAdjacentHTML`、`document.write`、`eval(` 出現 0 次。

## 本機冒煙檢查

服務以假 GitHub 設定（`GITHUB_TOKEN=demo-placeholder`）與 `ANALYSIS_AGENT_ENABLED=true` 在這個分支啟動：

| 檢查 | 結果 |
|---|---|
| `GET /agent` 的 CSP | `script-src 'self'` |
| `GET /` 的 CSP | 仍為 `script-src 'none'` |
| `GET /agent-chat.js` | 200，`text/javascript; charset=utf-8`，`nosniff` |
| `GET /agent?c=<對話>` | 200，`chat-log`、2 個使用者泡泡、2 個代理泡泡、`<script src="./agent-chat.js" defer>` |
| `GET /agent?c=nope` | 200（找不到對話時開始新對話） |
| 跨站 `Origin: https://evil.example` 的 `POST /agent/api/messages` | 403 |
| 真正的 Claude Code：問「目前哪個系統的 P1 最多？」再追問「那其中已逾期的是哪一筆？」 | 兩題都 `done`；第二題依上一輪回答「#1 會員登入 API 存在 SQL 注入，已逾期 4 天」 |
| `/`、`/soc`、`/systems`、`/scans`、`/trends` | 皆為 200，沒有回歸 |

## 覆蓋率

- 專案沒有設定行覆蓋率門檻，也沒有安裝覆蓋率工具（`team.md`）。
- 最低標準是每條需求至少一個測試，對應表見 `cross-unit-traceability.md`。

## 失敗明細

無。

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-STRAT-MIN | `code-generation-plan.md` Testing Contract（minimal） | 每條需求至少一個測試，每個元件至少一個正常路徑測試 | 42 個需求編號都有對應；store、prompt、service、路由、API、前端 JS 都有正常路徑測試 | `cross-unit-traceability.md`；單元測試指令結束碼 0 | build-and-test | Met |
| TC-FLOOR-GREEN | Testing Contract scope_floor | 既有測試保持全綠 | 原有測試全部通過，沒有回歸 | `npm run check` 結束碼 0 | build-and-test | Met |
| TC-TEAM-FAILKINDS | `team.md` Testing Posture（每種失敗分類） | 4 種失敗分類在 API 與前端都有測試 | `runner_missing`、`runner_failed`、`invalid_output`、`timeout` 各有測試 | `api.test.ts`、`agentChat.dom.test.ts` | build-and-test | Met |
| TC-AC10-FRONTEND | Issue #49 AC10 | 前端 JS 測送出、輪詢結束、`textContent` 呈現 | 三項都有 jsdom 測試 | `agentChat.dom.test.ts` | build-and-test | Met |
| TC-TYPECHECK | `team.md` Testing Posture（品質關卡） | `npx tsc --noEmit` 沒有錯誤 | 0 個錯誤 | 結束碼 0 | build-and-test | Met |
| TC-LINT-FORMAT | `team.md` Code Style | ESLint、Prettier 沒有錯誤 | 0 個錯誤 | `npx eslint .`、`npx prettier --check .` 結束碼 0 | build-and-test | Met |
| TC-CI | `org.md` Testing Posture（合併前跑 CI） | 不適用 | — | — | — | N/A：本計畫沒有 CI Pipeline，`team.md` 規定不建 CI |
