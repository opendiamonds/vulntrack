# 需求覆蓋檢查：漏洞分析代理（Issue #20）

**判定：PASS**。34 個需求編號全部實作完成，沒有未覆蓋的項目，也沒有交給其他 Unit 的項目。

這份工作沒有拆 Unit（express，zero-Unit），所有需求都在 Code Generation 實作。

| ID | 已實作 | 實作階段 | 對應檔案 |
|---|---|---|---|
| FR1.1 | 是 | code-generation | `src/settings.ts` |
| FR1.2 | 是 | code-generation | `src/web/layout.tsx` |
| FR1.3 | 是 | code-generation | `test/analysisAgent/routes.test.ts` |
| FR1.4 | 是 | code-generation | `test/analysisAgent/routes.test.ts` |
| FR2.1 | 是 | code-generation | `src/analysisAgent/web/routes.tsx` |
| FR2.2 | 是 | code-generation | `src/analysisAgent/service.ts` |
| FR2.3 | 是 | code-generation | `test/analysisAgent/routes.test.ts` |
| FR2.4 | 是 | code-generation | `test/analysisAgent/routes.test.ts` |
| FR2.5 | 是 | code-generation | `test/analysisAgent/service.test.ts` |
| FR3.1 | 是 | code-generation | `src/analysisAgent/prompt.ts` |
| FR3.2 | 是 | code-generation | `test/analysisAgent/prompt.test.ts` |
| FR3.3 | 是 | code-generation | `test/analysisAgent/prompt.test.ts` |
| FR3.4 | 是 | code-generation | `test/analysisAgent/prompt.test.ts` |
| FR4.1 | 是 | code-generation | `src/analysisAgent/ports.ts` |
| FR4.2 | 是 | code-generation | `src/analysisAgent/claudeCodeRunner.ts` |
| FR4.3 | 是 | code-generation | `test/analysisAgent/claudeCodeRunner.test.ts` |
| FR4.4 | 是 | code-generation | `test/analysisAgent/claudeCodeRunner.test.ts` |
| FR4.5 | 是 | code-generation | `test/analysisAgent/claudeCodeRunner.test.ts` |
| FR4.6 | 是 | code-generation | `test/analysisAgent/claudeCodeRunner.test.ts` |
| FR4.7 | 是 | code-generation | `test/analysisAgent/claudeCodeRunner.test.ts` |
| FR4.8 | 是 | code-generation | `test/analysisAgent/service.test.ts` |
| FR5.1 | 是 | code-generation | `src/analysisAgent/service.ts` |
| FR5.2 | 是 | code-generation | `test/analysisAgent/service.test.ts` |
| FR5.3 | 是 | code-generation | `test/analysisAgent/service.test.ts` |
| FR6.1 | 是 | code-generation | `test/analysisAgent/routes.test.ts` |
| FR6.2 | 是 | code-generation | `test/analysisAgent/routes.test.ts` |
| FR6.3 | 是 | code-generation | `test/analysisAgent/routes.test.ts` |
| FR6.4 | 是 | code-generation | `src/analysisAgent/memoryStore.ts` |
| NFR1 | 是 | code-generation | `test/analysisAgent/prompt.test.ts` |
| NFR2 | 是 | code-generation | `test/analysisAgent/routes.test.ts` |
| NFR3 | 是 | code-generation | `test/analysisAgent/service.test.ts` |
| NFR4 | 是 | code-generation | `test/fakes/fakeAnalysisRunner.ts` |
| NFR5 | 是 | code-generation | `src/app.ts` |
| NFR6 | 是 | code-generation | `src/analysisAgent/web/routes.tsx` |

未覆蓋項目：無。

說明：

- 畫面與安全相關的檢查（導覽、跳脫、CSP、沒有 `<script>`）是在 Node 中用 Hono `app.request()` 檢查輸出的 HTML，屬於整合測試證據，沒有在真正的瀏覽器中執行。
- 真正呼叫 Claude Code 的端到端行為沒有放進 `npm test`，依 `team.md` 屬於開發時的手動檢查。
