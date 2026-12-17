# 測試結果：共同版面與樣式改版

執行日期：2026-12-15（Code Generation 補上 Step 9 後重跑），分支 `unit/ui-style`（基於 `main` `82f9074`，含未提交的改動）。執行環境：Node（Vitest + Hono `app.request()`），沒有在真實瀏覽器引擎中執行。

## 建置

| 指令 | 結束碼 | 結果 |
|---|---|---|
| `npm run check`（`tsc --noEmit` → `eslint .` → `prettier --check .` → `vitest run`） | 0 | 型別無錯誤；ESLint 無錯誤；「All matched files use Prettier code style!」；9 個測試檔、82 個測試全部通過 |

## 測試

這次工作的測試指令只有一個（`code-generation/unit-test-instructions.md`），執行一次：

| 指令 | 結束碼 | 測試檔 | 測試數 | 通過 | 失敗 | 略過 |
|---|---|---|---|---|---|---|
| `npx vitest run test/web` | 0 | 4 | 31 | 31 | 0 | 0 |

- 包含 `test/web/app.test.ts`、`test/web/security.test.ts`（既有，未修改），以及新增的 `test/web/layout.test.ts`（9 個）與 `test/web/paths.test.ts`（4 個）。
- 全套件（上表 `npm run check` 內的 `vitest run`）：82 個測試全部通過，沒有重複計算。

## 失敗明細

無。

## 覆蓋率

- 不設行覆蓋率門檻（`team.md` Testing Posture），因此沒有執行覆蓋率指令。
- 這次的計畫不跑 CI Pipeline（本專案不建 CI），沒有「合併前在 CI 執行」的要求。

## 其他檢查

在 Node 中以指令檢查樣式表，結果如下：

| 檢查 | 指令 | 結果 |
|---|---|---|
| 色碼只寫在 `:root`（FR1.1） | 以 `awk` 排除 `:root` 區塊後搜尋 `#hex`、`rgb(` | 0 筆 |
| 沒有 `@import`、`@font-face`、`url(`（FR1.2、NFR2） | `grep -cE '@import\|@font-face\|url\(' public/style.css` | 0 筆 |
| 文字對比（NFR1） | 以 `node -e` 套用 WCAG 相對亮度公式，計算 `:root` 中 17 組前景／背景 | 全部 ≥ 4.5:1，最低是按鈕白字對 `#b35f00` 的 4.61:1；焦點外框對相鄰底色最低 6.83:1（門檻 3:1） |

## 轉址網址修正（FR9.1）

- 重啟 `npm run dev` 後以 `curl http://127.0.0.1:3000/` 取得首頁：頁面中的網址只有 `./`、`./style.css`、`./sync`、`./vulns/<id>`，沒有以 `/` 開頭的網址。
- `layout.test.ts` 的 2 個新案例與 `paths.test.ts` 的 4 個案例都通過。
- PO 透過程式編輯器的轉址網址（`…/code/ports/3000/`）重新整理頁面後，在 Code Generation 關卡核准修正（2026-12-15）。

## 未在真實瀏覽器驗證的項目

- NFR4（375、768、1280px 版面）與 FR6.3 的「375px 時頁面無水平捲軸，只有表格容器可捲動」需要真實瀏覽器。這裡沒有瀏覽器引擎可用；`app.request()` 只確認了 `table-scroll` 容器存在，以及 `@media (max-width: 640px)` 規則存在於樣式表中。
- 這兩項依需求由 PO 在瀏覽器中確認。伺服器正在 `http://127.0.0.1:3000` 執行，可以直接開來看。
