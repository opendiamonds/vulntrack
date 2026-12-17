# U2 `u2-shared-layout` 單元測試說明

## 測試框架與設定

- Vitest（既有 `vitest.config.ts`，不修改）；HTTP 以 Hono 的 `app.request()`，經 `test/helpers/createTestApp.ts` 建立（假 GitHub client、記憶體 SQLite、可注入「今天」）。
- 元件測試直接以 Hono JSX 渲染成字串（`(<SiteNav … />).toString()`），不加 DOM 測試工具。

## 執行本 Unit 的測試（在 workspace 根目錄執行）

```bash
npx vitest run test/web/components.test.ts test/web/styles.test.ts test/web/layout.test.ts test/web/app.test.ts test/web/security.test.ts
```

- `components.test.ts`、`styles.test.ts`：U2 新增。
- `layout.test.ts`、`app.test.ts`、`security.test.ts`：既有，U2 改到的版面與列表頁必須保持全綠。

開始寫第一個測試前，先確認既有部分可執行：

```bash
npx vitest run test/web/layout.test.ts test/web/app.test.ts
```

## 預期涵蓋

- Minimal 測試策略、scope `workshop`：不設行覆蓋率門檻（專案沒有覆蓋率工具；`team.md` Testing Posture）。
- 約 14 個新測試：每條需求至少一個，每個元件至少一個正常情況（見 `code-generation-plan.md` 測試 1～14）。
- 整個專案的檢查由 `npm run check` 在合併前執行（Build and Test 也會跑全部測試）。

## 假物件與替身

- 不呼叫真正的 GitHub：用 `createTestApp` 既有的假 client。
- 元件測試不需要任何替身；樣式表測試經 `app.request("/style.css")` 讀取真實的 `public/style.css`。

## 測試資料

- 列表頁測試使用 `createTestApp` 的種子資料（含 P1～P4 與待分級），每個測試各自建立記憶體 SQLite。
- 跳脫測試以字串常數 `<script>x</script>`、`<b>t</b>` 為輸入。

## 無法自動驗證的部分

實際對比、各寬度排版與焦點外框是否可見，由 PO 在瀏覽器以 375px、800px、1280px 與 Tab 鍵確認（`nfr-design/security-design.md` §7）。
