# 跨 Unit 追溯：共同版面與樣式改版

來源：`aidlc engine sensor-traceability --stage build-and-test`（2026-12-15）。

**判定：通過**。需求中 27 個子項（含 Step 9 補上的 FR9.1）全部有對應的程式；沒有未涵蓋項目，也沒有轉交給其他 Unit 的項目。上層編號（FR1～FR8）由其子項涵蓋。

這次 scope 是 express，沒有拆 Unit，下表的「負責」都是本工作的 Code Generation 階段。

| 編號 | 涵蓋 | 負責 | 實作檔案 | 自動測試 |
|---|---|---|---|---|
| FR1.1 | 是 | code-generation | `public/style.css` | 樣式表檢查（色碼只在 `:root`） |
| FR1.2 | 是 | code-generation | `public/style.css` | `layout.test.ts` 第 7 案例 |
| FR2.1 | 是 | code-generation | `src/web/layout.tsx` | PO 在瀏覽器確認外觀 |
| FR2.2 | 是 | code-generation | `src/web/layout.tsx` | `layout.test.ts` 第 1 案例 |
| FR2.3 | 是 | code-generation | `src/web/layout.tsx` | `layout.test.ts` 第 2 案例 |
| FR3.1 | 是 | code-generation | `src/web/layout.tsx` | PO 在瀏覽器確認外觀 |
| FR3.2 | 是 | code-generation | `src/web/routes/list.tsx` | PO 在瀏覽器確認外觀 |
| FR4.1 | 是 | code-generation | `public/style.css` | 對比計算 4.61:1／6.56:1 |
| FR5.1 | 是 | code-generation | `public/style.css` | PO 在瀏覽器確認外觀 |
| FR5.2 | 是 | code-generation | `src/web/routes/list.tsx` | `layout.test.ts` 第 3～5 案例 |
| FR5.3 | 是 | code-generation | `src/web/layout.tsx` | `layout.test.ts` 第 3～5 案例 |
| FR5.4 | 是 | code-generation | `public/style.css` | PO 在瀏覽器確認外觀 |
| FR6.1 | 是 | code-generation | `public/style.css` | PO 在瀏覽器確認外觀 |
| FR6.2 | 是 | code-generation | `public/style.css` | 對比計算 5.83:1 |
| FR6.3 | 是 | code-generation | `src/web/routes/list.tsx` | `layout.test.ts` 第 6 案例（Node）；375px 捲動需在瀏覽器確認 |
| FR6.4 | 是 | code-generation | `src/web/routes/list.tsx` | 既有 `app.test.ts` 空狀態測試 |
| FR7.1 | 是 | code-generation | `public/style.css` | 對比計算 5.83～8.92:1 |
| FR7.2 | 是 | code-generation | `public/style.css` | PO 在瀏覽器確認外觀 |
| FR7.3 | 是 | code-generation | `src/web/routes/list.tsx` | 既有 `app.test.ts` 優先級測試 |
| FR8.1 | 是 | code-generation | `src/web/layout.tsx` | 既有 `app.test.ts` 404 測試 |
| FR9.1 | 是 | code-generation | `src/web/paths.ts`、`src/web/layout.tsx`、`src/web/routes/list.tsx`、`src/app.ts` | `paths.test.ts` 4 案例、`layout.test.ts` 2 案例；PO 透過轉址網址確認 |
| NFR1 | 是 | code-generation | `public/style.css` | 對比計算 17 組，全部達標 |
| NFR2 | 是 | code-generation | `src/web/layout.tsx` | `security.test.ts` 全部通過 |
| NFR3 | 是 | code-generation | `src/web/layout.tsx` | `npm run check` 全部通過 |
| NFR4 | 是 | code-generation | `public/style.css` | 需在瀏覽器確認（未在真實瀏覽器執行） |
| NFR5 | 是 | code-generation | `public/style.css` | `prettier --check`、`eslint` 通過 |
| NFR6 | 是 | code-generation | `test/web/layout.test.ts` | 新增 7 個 `app.request()` 測試 |

## 未涵蓋項目

無。
