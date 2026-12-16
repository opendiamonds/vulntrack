# Build and Test 摘要：共同版面與樣式改版

## 整體狀態

- **建置**：成功。`npm run check` 結束碼為 0（型別、ESLint、Prettier、Vitest）。
- **測試**：82 個全部通過；這次工作的指令 `npx vitest run test/web` 有 31 個，全部通過（含 Step 9 新增的 6 個）。
- **前置條件**：Node.js 24、`npm ci`。見 `build-instructions.md`。

## 產生的測試說明

- Test Strategy 為 Minimal，所以沒有另外產生整合、效能或安全測試說明。單元與路由測試的說明在 `code-generation/unit-test-instructions.md`。
- 測試都在 Node 中執行（Vitest + Hono `app.request()`），沒有在真實瀏覽器引擎中執行。

## 覆蓋期望

- 不設行覆蓋率門檻（`team.md`）。
- Minimal：每項可自動驗證的需求一個測試，每個元件至少一個正常流程測試；既有測試維持全綠。

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-SUITE-GREEN | `code-generation-plan.md` Testing Contract › scope_floor | 既有測試全綠 | 82/82 通過 | `test-results.md` › 建置（`npm run check`，結束碼 0） | build-and-test | Met |
| TC-MIN-PER-REQ | Testing Contract › strategy_volume | 每項可自動驗證的需求一個測試 | FR2.2、FR2.3、FR5.3（三種）、FR6.3、FR1.2 各有測試，共 7 個 | `test/web/layout.test.ts`；`npx vitest run test/web` 25/25 | build-and-test | Met |
| TC-MIN-HAPPY | Testing Contract › strategy_volume | 每個元件至少一個正常流程測試 | `Layout`、`NoticeArea`、列表頁都有 `GET /` 正常流程測試 | `layout.test.ts` 第 1、3、6 案例 | build-and-test | Met |
| TC-CI | team.md › 品質關卡 | 合併前在 CI 執行 | — | the plan runs no CI Pipeline | — | N/A |
| NFR1 | `requirements.md` NFR1 | 文字 ≥ 4.5:1；焦點外框 ≥ 3:1 | 文字最低 4.61:1；焦點外框最低 6.83:1 | `test-results.md` › 其他檢查（`node -e` WCAG 計算） | build-and-test | Met |
| NFR2 | `requirements.md` NFR2 | CSP 不變，`security.test.ts` 通過；無外部資源 | 通過；`@import`／`@font-face`／`url(` 0 筆 | `test-results.md` | build-and-test | Met |
| NFR3 | `requirements.md` NFR3 | `npm run check` 全部通過，既有測試不修改 | 通過；`app.test.ts`、`security.test.ts` 未修改 | `test-results.md` › 建置 | build-and-test | Met |
| NFR4 | `requirements.md` NFR4 | 375／768／1280px 不錯位，可點區域 ≥ 24×24px | 未在真實瀏覽器量測（CSS 中可點高度設為 44px、有 640px 斷點） | 無瀏覽器引擎可用 | build-and-test（PO 人工確認） | Unverified |
| FR6.3-375 | `requirements.md` FR6.3 驗收 | 375px 時只有表格容器可橫向捲動 | 容器存在（Node 測試）；捲動行為未在真實瀏覽器驗證 | `layout.test.ts` 第 6 案例 | build-and-test（PO 人工確認） | Unverified |
| NFR5 | `requirements.md` NFR5 | Prettier、ESLint 通過 | 通過 | `npm run check` | build-and-test | Met |
| NFR6 | `requirements.md` NFR6 | 自動可驗證的需求都有 `app.request()` 測試 | 7 個新測試全部通過 | `test/web/layout.test.ts` | build-and-test | Met |
| FR9.1 | `requirements.md` FR9.1 驗收 | 頁面網址全為相對路徑；轉址網址下樣式載入 | `GET /` 只有 `./` 開頭的網址；錯誤頁在 `/vulns/1` 用 `../`；PO 透過轉址網址確認 | `layout.test.ts`、`paths.test.ts`；`test-results.md` › 轉址網址修正 | build-and-test | Met |
| FR1.1 | `requirements.md` FR1.1 驗收 | 色碼只出現在 `:root` | `:root` 以外 0 筆 | `test-results.md` › 其他檢查 | build-and-test | Met |

## 就緒評估

- **可建置**：是。
- **可測試**：是，全部自動測試通過。
- **可交付**：程式面已就緒。NFR4 與 FR6.3 的窄螢幕行為只能在真實瀏覽器確認，這兩項需要 PO 開頁面看過。本專案不部署，「交付」就是 PR 合併進 `main`。

## 已知限制與待辦

- NFR4、FR6.3 的 375px 行為需 PO 在瀏覽器確認（例如開發者工具的裝置模式）。
- 純視覺項目（FR2.1、FR3、FR5.1、FR5.4、FR6.1、FR7.2）也由 PO 在瀏覽器確認。
- 任務 3 改由 PO 負責，需告知彥志並更新 `docs/team-plan.md`（不在這次的程式範圍）。
