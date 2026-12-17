# U2 `u2-shared-layout` 程式碼生成摘要

> 依據：`code-generation-plan.md`（Step 0～10，已全部打勾）、`unit-test-instructions.md`、`functional-design/`（R1～R6）、`nfr-requirements/`、`nfr-design/`。
> 分支：`unit/u2-shared-layout`（基於 `main`）；本階段未 commit、未 push。
> Testing Contract：test-after，每完成一層（元件 → 版面 → 列表頁 → 樣式表）就寫並執行該層測試，綠了才進下一層。

## 1. 改了哪些檔與原因

| 檔案 | 新／改 | 內容 | 需求 |
|------|--------|------|------|
| `src/web/components.tsx` | 新 | `NavItem`（`list \| overview \| scans \| new`）、`SiteNav`（導覽陣列目前只有「漏洞列表」，`href` = `prefix` + 固定路徑，目前頁面加 `aria-current="page"`）、`PriorityBadge`（P1～P4 加 `.visually-hidden`「優先級 」，null 為「待分級」）、`ButtonVariant` 與 `Button`（一律 `type="submit"`；`variant`、`disabled`、`describedBy`、`testId`、`name`、`value`、`form` 皆為明確型別的可選欄位，有值才輸出屬性）。只匯入 `hono/jsx` 的 `Child` 型別與 `../contracts/domain` 的 `Priority` 型別 | R1、R3、R4、NFR2.5、NFR2.6、NFR4.11～4.13、NFR8.4、NFR8.9、NFR8.10、NFR10.7 |
| `src/web/layout.tsx` | 改 | 移除本地 `NavItem`，改由 `./components` 匯入並 `export type { NavItem }` 重新匯出（依賴方向只有 layout → components）；`Layout` 的導覽改成 `<SiteNav current prefix />`；`NoticeArea` 新增可選 `title`，根元素第一個子節點為 `<span class="visually-hidden">` 前綴（成功：／提醒：／錯誤：，`Record<NoticeTone, string>`），有 `title` 時接 `<p class="notice-title"><strong>…</strong></p>`，訊息行仍為不帶屬性的 `<p>` | R1、R2、NFR4.11、NFR8.4、NFR8.8 |
| `src/web/routes/list.tsx` | 改 | 每列改用 `<PriorityBadge priority={vuln.priority} />`；同步按鈕改用 `<Button testId="sync-button">同步 GitHub</Button>`（輸出的 class、文字、`data-testid` 與原本相同）；查詢次數不變 | R4.5、NFR10.9 |
| `public/style.css` | 改 | `:root` 新增 `--color-disabled-bg／-text／-border`；新增 `.visually-hidden`、`.notice .notice-title`；焦點選擇器擴大為 `a, button, input, select, textarea, summary` 的 `:focus-visible`；`.button-primary:hover:not(:disabled)`；新增 `.button-secondary`、`.button-secondary:hover:not(:disabled)`、停用樣式；刪除 `@media (max-width: 640px)`，規則移到 `@media (max-width: 767px)` 並加按鈕滿版；新增 `@media (max-width: 1024px)` | R4～R6、NFR1.14、NFR8.5～8.7、NFR10.8 |
| `test/web/components.test.ts` | 新 | 元件直接渲染成字串比對（17 個測試），含 1 個 `app.request("/")` 列表頁測試 | 見 §2 |
| `test/web/styles.test.ts` | 新 | 經 `app.request("/style.css")` 讀取真實樣式表比對（4 個測試） | 見 §2 |

色碼只寫在 `:root` 變數中（新增的停用色也是）；沒有 `outline: none`／`outline: 0`；元件沒有 `raw()`、`dangerouslySetInnerHTML`、`style=`、`process.env` 或 `node:fs`（以 `grep` 確認，只在註解中出現「不使用 raw()」字樣）。匯入沿用現有 `src/` 風格，不加 `.js` 副檔名。

## 2. 測試

新增 **21 個測試**（計畫估計約 14 個；多出的是同一條需求的邊界情況，例如 `disabled={false}`、`name／value／form`、按鈕文字跳脫、無 `title`、停用樣式）。

| 檔案 | 測試 | 涵蓋 |
|------|------|------|
| `components.test.ts` › SiteNav | 2 | `current="list"` 時 `href="./"` + `aria-current="page"`、只有一個 `<li>`；`prefix="../"` 時 `href="../"`、無 `aria-current`、無查詢字串（R1、NFR4.13、NFR8.9） |
| › PriorityBadge | 2 | P1 輸出完整字串含「優先級 」；null 輸出「待分級」、無 `visually-hidden`（R3、NFR8.4） |
| › Button | 4 | 預設 primary；secondary + disabled + describedBy + testId；`disabled={false}` 與 name／value／form；文字跳脫（R4、NFR2.6、NFR8.9、NFR4.11） |
| › NoticeArea | 7 | 三種 tone 的前綴與 role（3）；`title` 為第一個 `<p>` 且含 `<strong>`、訊息區內無巢狀 `<div>`；無 `title`；`lines=[]` 輸出空字串；`<script>`／`<b>` 跳脫（R2、NFR4.11、NFR8.4、NFR8.8） |
| › CSP | 1 | 四個元件輸出都不含 `style=` 與 `<script`（NFR4.12） |
| › 列表頁 | 1 | `app.request("/")`：P1 標籤含「優先級 」、同步按鈕輸出不變、`rel="stylesheet"` 只一次、無 `<script`（R4.5、NFR10.8、NFR10.9） |
| `styles.test.ts` | 4 | 無 640px／`outline: none`／`outline: 0`，767px 與 1024px 各一次、焦點選擇器與新類別存在（NFR1.14、NFR8.6）；767px 區塊含 `.button-secondary` 與 `width: 100%`；`.button-primary {`、`.button-secondary {` 各含 `min-height: 44px`（NFR8.7）；停用樣式用變數、hover 加 `:not(:disabled)`（NFR8.5、R4.4） |

### 執行結果

- 開工前基準（Step 0）：`npx vitest run test/web/layout.test.ts test/web/app.test.ts` → `Test Files 2 passed (2)`、`Tests 23 passed (23)`；全套件 `Test Files 16 passed (16)`、`Tests 258 passed (258)`。
- `npx vitest run test/web/components.test.ts test/web/styles.test.ts` → `Tests 21 passed (21)`。
- `npm run check`（Step 9）：結束代碼 0。
  - `tsc --noEmit`：無錯誤
  - `eslint .`：無錯誤
  - `prettier --check .`：`All matched files use Prettier code style!`
  - `vitest run`：`Test Files 18 passed (18)`、`Tests 279 passed (279)`（258 + 21）

既有的 `test/web/layout.test.ts`（導覽 `<a>` 屬性順序 `href` 在 `aria-current` 之前）、`test/web/app.test.ts`（訊息區以 `<p>` 分割計數、訊息區內不可有 `<div>`）、`test/web/security.test.ts`（CSP 與 token 不外流）全部保持綠。

## 3. 與計畫的細部差異

1. **`.notice-title` 的選擇器寫成 `.notice .notice-title`**：計畫寫 `.notice-title { margin: 0 0 0.25rem; }`，但既有 `.notice p { margin: 0.25rem 0; }` 的權重（0,1,1）高於 `.notice-title`（0,1,0），照計畫寫會完全沒有效果。改成 `.notice .notice-title`（0,2,0）才會套用；類別名稱與 HTML 不變。
2. **767px 區塊多一條 `.page-heading form { width: 100%; }`**：窄螢幕時 `.page-heading` 為 `flex-direction: column; align-items: flex-start`，表單只有內容寬度，按鈕的 `width: 100%` 只撐滿表單、不會真的滿版。加這條才符合 R5「按鈕滿版」與 NFR8.7。
3. **1024px 區塊目前沒有實際視覺效果**：計畫指定 `.page-heading { flex-wrap: wrap; gap: 1rem; }`，但 `main` 上的 `.page-heading` 基本規則本來就有 `flex-wrap: wrap` 與 `gap: 1rem`，所以這條等於重複。依計畫照寫，保留給 U4 加列表欄位規則；PO 或 U4 可決定是否換成真正有作用的規則。
4. **`Button` 的 `disabled` 只在為 `true` 時輸出**（`disabled={false}` 不輸出屬性），並加測試確認。
5. 測試數 21 個，多於計畫估計的約 14 個（見 §2）。

以上都只在計畫允許的檔案內，沒有改動其他檔案。

## 4. 與 U3（PR #25，未合併）的 `.visually-hidden` 衝突

U3 的 PR #25 也在 `public/style.css` 新增 `.visually-hidden`。U2 依 `main` 開發，新增同名、同內容（`security-design.md` §5.1）的規則。**後合併的一方在解衝突時保留一份即可**；若兩份內容有差異，以 `security-design.md` §5.1 的版本為準，並確認 `test/web/styles.test.ts` 與兩邊的測試仍為綠。

## 5. 與 `interaction-spec.md` §11 的差異（待 PO 決定）

| 項目 | interaction-spec §11 | 實作 | 方向 |
|------|----------------------|------|------|
| 按鈕高度 | 40px | `min-height: 44px`（桌機與手機一致） | 更嚴（符合 WCAG 2.5.5 AAA 44px 建議；沿用已合併並有 README 截圖的版面改版） |
| 焦點外框粗細 | 2px | 3px（間距 2px 不變） | 更明顯（對比 6.92～7.39:1） |

`interaction-spec.md` 屬主線工作（`261214-vulntrack-build`）已核准的 Inception 文件，U2 不修改它。**請 PO 決定是否另開文件 PR**，把 §11 的 40px 改為 44px、2px 改為 3px，避免下游 Unit 依舊值實作。

## 6. PO 人工確認步驟（NFR8.5、NFR8.6）

自動測試只能比對 HTML 與樣式表字串；實際對比、排版與焦點外框是否可見，請 PO 在本機確認：

1. `npm run dev`，開 `http://127.0.0.1:3000`。
2. 以瀏覽器開發者工具把視窗寬度依序調成 **375px、800px、1280px**：
   - 375px：字標在上、導覽在下一行；頁面標題與「同步 GitHub」上下排；按鈕滿版、高度約 44px；左右留白縮小。
   - 800px：與桌機相同排版（列表欄位隱藏由 U4 處理）。
   - 1280px：內容最寬 1200px 置中；字標左、導覽右；按鈕依文字寬度。
3. 從網址列開始按 **Tab**，依序經過：**跳到主要內容 → 字標 VulnTrack → 導覽「漏洞列表」→「同步 GitHub」按鈕**，每一個都看得到 3px 深藍焦點外框。
4. 確認優先級標籤的顏色與文字對比清楚（P1～P4、待分級），畫面上看不到「優先級 」字樣（只給螢幕閱讀器）。
5. 按「同步 GitHub」後的訊息區畫面上不顯示「成功：」等前綴（只給螢幕閱讀器）。
