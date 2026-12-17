# 需求覆蓋檢查：SOC 通報上傳與立即漏洞盤點（Issue #18）

**判定：PASS**。27 個需求編號全部已實作，沒有未覆蓋的項目，也沒有轉交給其他 Unit 的項目。

這份工作沒有拆 Unit（zero-Unit，express），所有需求都在 Code Generation 實作。

| ID | 已實作 | 實作所在 | 對應檔案 |
|---|---|---|---|
| FR1.1 | 是 | code-generation | `src/web/layout.tsx` |
| FR1.2 | 是 | code-generation | `test/web/soc.test.ts` |
| FR2.1 | 是 | code-generation | `src/web/routes/soc.tsx` |
| FR2.2 | 是 | code-generation | `src/web/routes/soc.tsx` |
| FR2.3 | 是 | code-generation | `src/soc/socReportStore.ts` |
| FR2.4 | 是 | code-generation | `test/web/soc.test.ts` |
| FR3.1 | 是 | code-generation | `src/soc/socReport.ts` |
| FR3.2 | 是 | code-generation | `src/db/schema/socReports.ts` |
| FR3.3 | 是 | code-generation | `src/soc/socReportStore.ts` |
| FR3.4 | 是 | code-generation | `test/web/soc.test.ts` |
| FR3.5 | 是 | code-generation | `test/soc/socReport.test.ts` |
| FR4.1 | 是 | code-generation | `src/web/routes/soc.tsx` |
| FR4.2 | 是 | code-generation | `test/web/soc.test.ts` |
| FR4.3 | 是 | code-generation | `src/soc/inventory.ts` |
| FR4.4 | 是 | code-generation | `src/soc/inventory.ts` |
| FR4.5 | 是 | code-generation | `src/web/routes/soc.tsx` |
| FR4.6 | 是 | code-generation | `test/web/soc.test.ts` |
| FR5.1 | 是 | code-generation | `src/soc/inventory.ts` |
| FR5.2 | 是 | code-generation | `test/soc/inventory.test.ts` |
| FR5.3 | 是 | code-generation | `test/soc/inventory.test.ts` |
| FR6.1 | 是 | code-generation | `src/app.ts` |
| NFR1 | 是 | code-generation | `test/web/soc.test.ts` |
| NFR2 | 是 | code-generation | `src/soc/socReportStore.ts` |
| NFR3 | 是 | code-generation | `src/contracts/logger.ts` |
| NFR4 | 是 | code-generation | `test/web/soc.test.ts` |
| NFR5 | 是 | code-generation | `src/contracts/app.ts` |
| NFR6 | 是 | code-generation | `src/web/routes/soc.tsx` |

未覆蓋項目：無。

畫面相關的檢查（導覽、表單、跳脫、404 頁）都是在 Node 中以 Hono `app.request()` 檢查輸出的 HTML，屬於整合測試的證據，沒有在真正的瀏覽器中執行。不過這些需求沒有任何一條依賴瀏覽器的原生行為。
