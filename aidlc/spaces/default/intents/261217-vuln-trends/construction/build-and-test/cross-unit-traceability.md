# 需求覆蓋檢查：漏洞趨勢分析頁（Issue #19）

**判定：PASS**。22 個需求編號全部已實作，沒有未覆蓋的項目，也沒有轉交給其他 Unit 的項目。

這份工作沒有拆 Unit（zero-Unit，express），所有需求都在 Code Generation 實作。

| ID | 已實作 | 實作所在 | 對應檔案 |
|---|---|---|---|
| FR1.1 | 是 | code-generation | `src/web/layout.tsx` |
| FR1.2 | 是 | code-generation | `test/web/trends.test.ts` |
| FR2.1 | 是 | code-generation | `src/analytics/trends.ts` |
| FR2.2 | 是 | code-generation | `src/web/trendsQuery.ts` |
| FR2.3 | 是 | code-generation | `test/analytics/trends.test.ts` |
| FR3.1 | 是 | code-generation | `src/analytics/trends.ts` |
| FR3.2 | 是 | code-generation | `test/analytics/trends.test.ts` |
| FR3.3 | 是 | code-generation | `src/web/routes/trends.tsx` |
| FR3.4 | 是 | code-generation | `test/analytics/trends.test.ts` |
| FR4.1 | 是 | code-generation | `src/web/routes/trends.tsx` |
| FR4.2 | 是 | code-generation | `test/web/trends.test.ts` |
| FR4.3 | 是 | code-generation | `test/web/trends.test.ts` |
| FR5.1 | 是 | code-generation | `src/web/routes/trends.tsx` |
| FR5.2 | 是 | code-generation | `test/web/trends.test.ts` |
| FR5.3 | 是 | code-generation | `src/web/routes/trends.tsx` |
| FR5.4 | 是 | code-generation | `test/web/trends.test.ts` |
| FR6.1 | 是 | code-generation | `src/analytics/trends.ts` |
| FR6.2 | 是 | code-generation | `src/analytics/trends.ts` |
| NFR1 | 是 | code-generation | `test/helpers/createTestApp.ts` |
| NFR2 | 是 | code-generation | `src/web/routes/trends.tsx` |
| NFR3 | 是 | code-generation | `src/app.ts` |
| NFR4 | 是 | code-generation | `src/analytics/trends.ts` |

未覆蓋項目：無。

畫面相關的檢查（導覽、表格、空狀態、CSP）都在 Node 中以 Hono `app.request()` 檢查輸出的 HTML，屬於整合測試的證據，沒有在真正的瀏覽器中執行。這些需求都不依賴瀏覽器的原生行為。
