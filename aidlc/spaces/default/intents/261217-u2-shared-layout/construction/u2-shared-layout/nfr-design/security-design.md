# U2 `u2-shared-layout` 安全與無障礙設計

> 依據：`nfr-requirements/security-requirements.md`（NFR3.5、NFR4.11～4.13、NFR8.4～8.9）、`tech-stack-decisions.md`（NFR2.5、NFR2.6、NFR8.10）、`functional-spec.md` R1～R6，以及 NFR Requirements 審查（`nfr-requirements/reviews/review-01.md`）的五項 Minor。

## 1. 輸出跳脫（NFR4.11）

- 所有文字以 JSX 子節點 `{text}` 輸出，交給 Hono JSX 預設跳脫；`src/web/components.tsx` 與 `layout.tsx` 不匯入 `raw`，也不使用 `dangerouslySetInnerHTML`。
- 測試：`NoticeArea` 收到 `lines=["<script>x</script>"]`、`title="<b>t</b>"`，輸出含 `&lt;script&gt;` 與 `&lt;b&gt;`，且不含 `<script>`。

## 2. CSP 不變（NFR4.12）

- 元件不寫 `style=` 屬性、不輸出 `<style>`／`<script>`；所有外觀由 `public/style.css` 的 class 提供。
- 測試：沿用既有 `test/web/security.test.ts` 的 CSP 標頭檢查（保持綠）；另在 `test/web/components.test.ts` 斷言四個元件的輸出都不含 `style=` 與 `<script`（審查 Minor 5）。

## 3. 相對網址（NFR4.13）

`SiteNav` 的 `href` = `prefix` + 固定路徑；`prefix` 由 `Layout` 以 `rootPrefix(requestPath)` 計算（`src/web/paths.ts`：深度 0 回 `./`，否則重複 `../`）。

| 請求路徑 | 「漏洞列表」`href` 預期值 |
|----------|---------------------------|
| `/` | `./` |
| `/vulns/1` | `../` |

測試以 `app.request("/")` 斷言 `href="./"`（審查 Minor 3）；`/vulns/1` 的情況由 U3 合併後的詳細頁測試涵蓋，U2 另以直接渲染 `SiteNav prefix="../"` 斷言 `href="../"`。

## 4. 不顯示機密（NFR3.5）

元件不讀 `process.env`，也不接受設定物件；既有「token 不出現在頁面」測試保持綠。

## 5. 無障礙設計

### 5.1 螢幕閱讀器文字（NFR8.4、NFR8.8）

```css
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
```

- `NoticeArea`：根元素第一個子節點為 `<span class="visually-hidden">{prefixByTone[tone]}</span>`，`prefixByTone = { success: "成功：", warning: "提醒：", error: "錯誤：" }`（`Record<NoticeTone, string>`，型別保證三種都有）。
- `PriorityBadge`：P1～P4 時內含 `<span class="visually-hidden">優先級 </span>`。
- `SiteNav`：`<nav class="site-nav" aria-label="主要導覽">`。
- 與 U3 的關係：U3（PR #25，未合併）也新增 `.visually-hidden`。U2 依 `main` 開發並新增同名、同內容的規則；後合併的一方在解衝突時保留一份即可（記在 `code-summary.md`）。

### 5.2 焦點外框（NFR8.6）——擴大選擇器（審查 Minor 2）

`main` 現況只有 `a:focus-visible, button:focus-visible`。U2 把選擇器**擴大**為：

```css
a:focus-visible,
button:focus-visible,
input:focus-visible,
select:focus-visible,
textarea:focus-visible,
summary:focus-visible {
  outline: 3px solid var(--color-focus);
  outline-offset: 2px;
}
```

測試：`GET /style.css` 的內容包含 `input:focus-visible`、`select:focus-visible`、`textarea:focus-visible`、`summary:focus-visible`，且不含 `outline: none` 與 `outline: 0`。

### 5.3 按鈕（NFR8.7、NFR8.9、NFR2.6）

```css
.button-secondary {            /* 新增；可用在 <button> 與 <a> */
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 0.5rem 1.5rem;
  border: 1px solid var(--color-brand-strong);
  border-radius: var(--radius);
  background: var(--color-surface);
  color: var(--color-brand-strong);
  font: inherit;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
}
.button-secondary:hover { background: var(--color-row-hover); }

.button-primary:disabled,
.button-secondary:disabled {   /* 新增 */
  border-color: #8a969d;
  background: #e3e8eb;
  color: #4a555c;
  cursor: not-allowed;
}
```

- 停用色加為 `:root` 變數 `--color-disabled-bg`、`--color-disabled-text`、`--color-disabled-border`，對比見 NFR Requirements §3。
- `.button-primary:hover` 改為 `.button-primary:hover:not(:disabled)`，停用時 hover 不變色。
- `.button-secondary:hover` 同樣加 `:not(:disabled)`。
- `Button` 的 props：`variant`、`disabled`、`describedBy`（→ `aria-describedby`）、`testId`（→ `data-testid`）、`name`、`value`、`form`；全部是明確型別的可選欄位，不接受任意屬性。

**偏離 interaction-spec 的說明（審查 Minor 4 修正）**：44px 高度高於 WCAG 2.2 AA 2.5.8 的 24px 最低要求，也符合 AAA 2.5.5 的 44px 建議；比 interaction-spec §11 的 40px 更嚴。焦點外框 3px 也比 interaction-spec 的 2px 更明顯。兩者方向都比規格更嚴，不降低無障礙。**後續**：`interaction-spec.md` §11 屬主線工作的 Inception 文件（已核准），U2 不在本 Unit 修改它；在 U2 的 PR 說明中請 PO 決定是否另開文件 PR 把 40px 改為 44px、2px 改為 3px，避免下游 Unit 依舊值實作。

### 5.4 響應式（NFR1.14、NFR8.7）——更改斷點（審查 Minor 1）

這是**改斷點**，不是沿用：`main` 上唯一的 `@media (max-width: 640px)` 刪除，其中所有規則原樣移到 `@media (max-width: 767px)`，並加：

```css
@media (max-width: 767px) {
  /* …原本 640px 內的規則… */
  .button-primary,
  .button-secondary {
    width: 100%;
  }
}

@media (max-width: 1024px) {
  /* 共同版面與桌機相同；保留給 U4 加列表欄位規則 */
  .site-header-inner,
  .container {
    padding-left: var(--gutter);
    padding-right: var(--gutter);
  }
}
```

測試（收緊通過條件）：

1. `style.css` 不含 `max-width: 640px`。
2. 含 `@media (max-width: 767px)` 與 `@media (max-width: 1024px)` 各一次。
3. 從 `@media (max-width: 767px)` 起到它的對應右大括號之間的文字，包含 `.button-primary`、`.button-secondary` 與 `width: 100%`（以簡單的大括號配對擷取區塊再比對）。
4. `.button-primary` 與 `.button-secondary` 規則各含 `min-height: 44px`。

## 6. 審查 Minor 5：追溯歸屬

NFR8.10（識別字命名）是程式風格，不是無障礙；在本階段 `traceability.json` 中對應到「程式審查與 ESLint」，不算進無障礙設計。

## 7. 人工確認（NFR8.5、NFR8.6）

自動測試無法確認實際對比與排版。Code Generation 的驗證步驟請 PO 在瀏覽器把視窗調到 375px、800px、1280px，以 Tab 走過跳到主要內容 → 字標 → 導覽 → 同步按鈕，確認焦點外框可見、頁首在 375px 上下排、按鈕滿版。
