# 程式摘要：共同版面與樣式改版（`261214-ui-style-refresh`）

## 改了哪些檔案

| 檔案 | 變更 |
|---|---|
| `src/web/layout.tsx` | `Layout` 新增選填 prop `current?: "list"`；頁首加「跳到主要內容」連結（`href="#main"`，在 `<header>` 之前）、`site-header-inner` 容器、文字字標與 `<nav class="site-nav" aria-label="主要導覽">`（目前一項「漏洞列表」，`current="list"` 時帶 `aria-current="page"`）；主體改為 `<main id="main" class="site-main">` 內含 `<div class="container">`。`NoticeArea` 新增 `tone: "success" \| "warning" \| "error"`（預設 `success`），根元素 class 為 `notice notice-<tone>`，錯誤時 `role="alert"`、其他 `role="status"`。新增匯出型別 `NavItem`、`NoticeTone`。`renderErrorPage` 沿用 Layout、不傳 `current`。更新檔頭註解。 |
| `src/web/routes/list.tsx` | 新增純函式 `noticeTone(code)`（`no_token`→warning、`sync_error`→error、`sync`／未帶→success）；`Layout` 傳 `current="list"`；表格外包 `<div class="card table-scroll">`（與 `<table>` 之間沒有其他 `<div>`）；空資料改為 `<div class="card"><p class="empty-state">…</p></div>`。`.page-heading` markup 與優先級 class 名稱不變。更新檔頭註解。 |
| `public/style.css` | 全檔重寫：`:root` 色彩與尺寸變數、字型堆疊、跳到主要內容、白底頁首與 3px 主色底線、字標與 CSS 色塊點綴、導覽列、置中容器（1200px）、白卡片、橘色行動按鈕、三種訊息區、表格、優先級實心標籤、640px 以下窄螢幕版面。 |
| `test/web/layout.test.ts` | 新增 7 個 `app.request()` 測試（見下方）。 |

Step 1～8 沒有修改：`src/app.ts`（CSP）、`src/contracts/`、既有測試、其他任何檔案。Step 9 只改了 `src/app.ts` 中 `onError` 的一行，CSP 不變，詳見下方「修正：轉址網址下沒有樣式」。

## 關鍵決定

- **色碼只在 `:root`**（FR1.1）：規則中一律以 `var(--…)` 取色；陰影的 `rgb()` 也定義成 `--shadow-card` 變數。`@media` 內只覆寫 `--gutter`，不含色碼。
- **字標點綴**：`.site-name::before` 畫一個 0.75rem × 1.5rem 的小色塊，上段青綠、下段橘色（`linear-gradient`），不使用圖片或 `url()`。
- **可點區域**（NFR4）：導覽連結、字標、按鈕最小高度 44px（高於 24×24px 要求）。
- **表格捲動**（FR6.3）：`.table-scroll { overflow-x: auto }`，表格設 `min-width: 56rem`，窄螢幕時只有容器橫向捲動。
- **焦點外框**：所有連結與按鈕 `:focus-visible` 為 3px `--color-focus` 外框、`outline-offset: 2px`，外框色與按鈕底色不同。
- **導覽目前頁面**：`[aria-current="page"]` 3px 主色底線，另加粗體與深色文字，不只靠顏色。

### 最後選定的色碼與對比（WCAG 相對亮度公式計算）

| 用途 | 前景 | 背景 | 對比 |
|---|---|---|---|
| 主色（只作裝飾：頁首底線、目前頁面底線、成功色條） | `#00a19b` | `#ffffff` | 3.20:1 |
| 字標、連結、標題連結（`--color-brand-strong`） | `#00735a` | `#ffffff` | 5.83:1 |
| 同上，於淺灰頁面底 | `#00735a` | `#f4f8fa` | 5.46:1 |
| 同上，於表格列 hover 底 | `#00735a` | `#eef8f7` | 5.39:1 |
| 按鈕白字（`--color-action-strong`） | `#ffffff` | `#b35f00` | 4.61:1 |
| 按鈕 hover 白字（`--color-action-stronger`） | `#ffffff` | `#8f4c00` | 6.56:1 |
| 一般文字 | `#1f2a30` | `#ffffff` / `#f4f8fa` | 14.66:1 / 13.72:1 |
| 表頭文字 | `#1f2a30` | `#eef3f5` | 13.11:1 |
| 次要文字（空狀態、待分級） | `#5b6770` | `#ffffff` / `#eef8f7` | 5.80:1 / 5.36:1 |
| 訊息：成功 | `#0b4f44` | `#e6f6f4` | 8.51:1 |
| 訊息：需要注意 | `#6b3c00` | `#fff4dc` | 8.46:1 |
| 訊息：錯誤 | `#8a1c1c` | `#fdecec` | 8.12:1 |
| P1 標籤 | `#ffffff` | `#b3261e` | 6.54:1 |
| P2 標籤 | `#ffffff` | `#a84300` | 6.06:1 |
| P3 標籤（黃底深字） | `#1f2a30` | `#f5c400` | 8.92:1 |
| P4 標籤 | `#ffffff` | `#00735a` | 5.83:1 |
| 焦點外框（與相鄰頁面底） | `#005a8c` | `#ffffff` / `#f4f8fa` / `#eef8f7` | 7.39:1 / 6.92:1 / 6.83:1 |

訊息區左側 5px 色條：成功 `#00a19b`、需要注意 `#ef7800`、錯誤 `#c62828`（裝飾，訊息文字本身說明狀況，FR5.4）。行動色 `#ef7800` 只用於色條與字標色塊，不作文字底色。

## 測試結果

- Step 1（改動前）：`npx vitest run test/web` → 2 個檔案、18 個測試全數通過。
- Step 5：`npx vitest run test/web` → 3 個檔案、25 個測試全數通過（既有 18 + 新增 7）。
- Step 7：`npx prettier --write public/style.css src/web test/web/layout.test.ts`（重新格式化 `list.tsx` 與 `layout.test.ts`），之後 `npm run check`：
  - `tsc --noEmit` 無錯誤；`eslint .` 無錯誤；`prettier --check .` →「All matched files use Prettier code style!」
  - `vitest run` → Test Files 8 passed (8)，Tests 76 passed (76)（既有 69 + 新增 7）。
- Step 8 更新檔頭註解後再跑一次 `npm run check`，結果相同（76 passed）。

新增的 7 個測試（`test/web/layout.test.ts`）：

1. 「主要導覽」`<nav>` 內「漏洞列表」連結帶 `aria-current="page"`（FR2.2）。
2. 有 `href="#main"` 的「跳到主要內容」連結且位於 `<header>` 之前，以及 `<main id="main"`（FR2.3）。
3. `/?notice=sync&added=1&fixed=0` → `notice-success`、`role="status"`（FR5.3）。
4. `/?notice=no_token` → `notice-warning`（FR5.3）。
5. `/?notice=sync_error&reason=401` → `notice-error`、`role="alert"`（FR5.3）。
6. 有資料時 `<table class="vuln-table">` 直接包在 `table-scroll` 容器中（FR6.3）。
7. `GET /style.css` 不含 `@import`、`@font-face` 或外部 `url()`（FR1.2、NFR2）。

## 修正：轉址網址下沒有樣式（Step 9，FR9.1）

### 問題與原因

PO 在 2026-12-15 透過程式編輯器的轉址網址（`https://…/code/ports/3000/`）開頁面，看到「完全沒格式」。轉址那層會去掉 `/code/ports/3000` 前綴再轉給本服務，但頁面用的是 `/style.css`、`/`、`/sync` 這類從根目錄開始的網址。瀏覽器因此把它們解析成轉址範圍外的網址，樣式表沒有載入。U1 骨架本來就有這個問題，只是在 `http://127.0.0.1:3000` 直接開時不會出現。nginx 設定（`/etc/nginx/conf.d/code-editor.conf`）只能讀不能改，所以改在頁面端處理。

### 修正方式

頁面中所有指向本站的網址都改成相對網址，前綴依目前請求路徑的層數計算。

| 檔案 | 變更 |
|---|---|
| `src/web/paths.ts`（新增） | 純函式 `rootPrefix(requestPath)`：`/`、`/sync` → `./`；`/vulns/1`、`/vulns/` → `../`（結尾 `/` 視為多一層）；`/a/b/c` → `../../`。 |
| `src/web/layout.tsx` | `Layout` 新增必填 prop `requestPath: string`。樣式表、字標、導覽連結都用 `rootPrefix` 產生網址。`renderErrorPage(requestPath = "/")` 的樣式表與「回到漏洞列表」也改用相對網址。 |
| `src/web/routes/list.tsx` | 傳入 `c.req.path`；標題連結改為 `${prefix}vulns/${id}`，同步表單 `action` 改為 `${prefix}sync`。 |
| `src/app.ts` | 只改 `onError` 那一行：`renderErrorPage()` → `renderErrorPage(c.req.path)`。CSP 與其他設定不動（NFR2）。 |
| `test/web/paths.test.ts`（新增） | `rootPrefix` 的 4 個測試。 |
| `test/web/layout.test.ts` | 新增 2 個 FR9.1 測試；第 1 案例的導覽連結斷言由 `href="/"` 改為 `href="./"`（這是本工作新增的測試，不是既有測試）。 |

- 伺服器重導（`Location: /?notice=…`）不改。轉址那層會自動替 `Location` 補上前綴，既有測試 `test/web/app.test.ts`、`test/web/security.test.ts` 也不修改（NFR3）。
- 沒有使用 `any`；新增的文字（註解與測試名稱）都是繁體中文。

### 新增的測試（共 6 個）

- `test/web/paths.test.ts`：
  1. `/`、`/sync` → `./`。
  2. `/vulns/1` → `../`。
  3. `/vulns/` → `../`（結尾 `/` 多一層）。
  4. `/a/b/c` → `../../`。
- `test/web/layout.test.ts`：
  5. `GET /` 不含 `href="/`、`action="/`、`src="/`，且有 `href="./style.css"` 與 `action="./sync"`。
  6. `renderErrorPage("/vulns/1")` 含 `href="../style.css"`，「回到漏洞列表」是 `href="../"`。

### 檢查結果

- 改動前 `npm run check`：Test Files 8 passed (8)，Tests 76 passed (76)。
- `npx prettier --write` 處理改過的檔案（全部 unchanged），之後 `npm run check`：
  - `tsc --noEmit`、`eslint .` 無錯誤；`prettier --check .` →「All matched files use Prettier code style!」
  - `vitest run` → Test Files 9 passed (9)，Tests 82 passed (82)（既有 69 + 本工作 13：Step 5 的 7 個加 Step 9 的 6 個）。

### 仍需 PO 確認

- 透過轉址網址開頁面，確認新樣式有載入（FR9.1 驗收第 3 點）。背景執行中的 `npm run dev` 不是 watch 模式，TSX 的變更要重新啟動伺服器才看得到；本次依指示沒有重啟。

## 寫了但沒執行的測試

- 無。

## 需由 PO 在瀏覽器確認的項目

- NFR1 對比（開發者工具檢查 FR4、FR6.2、FR7.1 的文字）。
- NFR4：375、768、1280px 版面；FR6.3 在 375px 時頁面無水平捲軸、只有表格容器可捲動。
- 背景執行中的 `npm run dev`（`tsx src/server.ts`，非 watch 模式）可能仍是改動前的程式；TSX 的變更需重新啟動伺服器才看得到（`style.css` 為靜態檔，重新整理即生效）。本次依指示未重啟伺服器。

## 與計畫的偏離

- Step 1 要求「記錄在 `unit-test-instructions.md`」：該檔已寫明 `npx vitest run test/web`，且派工說明要求不改寫測試說明，因此未修改該檔；改動前的執行結果記錄在本文件。
- Step 8 的檔頭註解在 Step 7 之後才改，因此改完後重跑了一次 `npm run check`（全綠）。
- 其餘依計畫執行，無其他偏離。
