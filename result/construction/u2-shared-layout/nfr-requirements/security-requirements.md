# U2 `u2-shared-layout` 安全與無障礙需求

> 依據：`requirements.md` NFR3、NFR4、NFR8，`accessibility-checklist.md`，`interaction-spec.md` §0、§1、§2、§11、§13，`functional-spec.md` R1～R6，以及功能設計審查（`reviews/review-01.md`）的四項 Minor。
> U2 沒有驗證、授權、資料儲存或使用者輸入；安全面集中在「輸出跳脫」與「不破壞既有 CSP」，另把無障礙的可驗證條件寫在這裡。

## 1. 安全

| ID | 需求 | 通過條件 |
|----|------|----------|
| NFR4.11 | 元件輸出的文字（訊息行、標題、按鈕文字、導覽標籤）一律經 Hono JSX 預設跳脫；不使用 `dangerouslySetInnerHTML` 或 `raw()` | 測試：`NoticeArea` 收到含 `<script>` 的訊息行時，輸出為 `&lt;script&gt;`；程式中搜尋不到 `raw(` 與 `dangerouslySetInnerHTML` |
| NFR4.12 | 不加 inline `style` 屬性、`<style>` 或 `<script>`，維持既有 CSP（`script-src 'none'`、不允許 inline style） | 程式審查：元件沒有 `style=`；列表頁回應的 CSP 標頭不變 |
| NFR4.13 | 導覽連結一律是 `rootPrefix(requestPath)` 加固定路徑的相對網址，不使用請求內容組網址 | 測試：在 `/vulns/1` 渲染時「漏洞列表」連結為 `../`（或既有 `rootPrefix` 結果），且 `href` 不含查詢字串 |
| NFR3.5 | 共同版面不顯示 token、repo 設定或任何環境變數 | 程式審查：元件不讀 `process.env`；既有「token 不出現在頁面」測試保持綠 |

## 2. 無障礙（WCAG 2.1 AA）

| ID | 需求 | 通過條件 |
|----|------|----------|
| NFR8.4 | 畫面文字與螢幕閱讀器文字一律繁體中文：前綴「成功：」「提醒：」「錯誤：」、「優先級 」、「待分級」、「主要導覽」 | 測試比對字串 |
| NFR8.5 | 文字與底色對比 ≥ 4.5:1（見 §3 逐組表）；新增的次要與停用按鈕也符合 | 以 §3 的數值為準；顏色改動時重新計算 |
| NFR8.6 | 焦點外框：`a`、`button`、`input`、`select`、`textarea`、`summary` 的 `:focus-visible` 為 3px 實線 `--color-focus`、間距 2px，與背景對比 ≥ 3:1；CSS 不含 `outline: none`／`outline: 0` | 樣式表測試比對選擇器與字串；人在瀏覽器以 Tab 確認 |
| NFR8.7 | 按鈕觸控目標高度在所有寬度皆至少 44px；≤ 767px 時滿版 | 樣式表測試：`.button-primary`、`.button-secondary` 有 `min-height: 44px`；767px 區塊內有 `width: 100%` |
| NFR8.8 | 訊息區錯誤用 `role="alert"`、其他用 `role="status"`；不移動焦點 | 測試三種 tone |
| NFR8.9 | 目前頁面的導覽連結有 `aria-current="page"`；停用按鈕用原生 `disabled`，並以 `aria-describedby` 指向原因文字 | 測試 |

### 與 interaction-spec 的差異（審查 Minor 2、3）

- **按鈕高度**：interaction-spec §11 桌機為 40px；U2 沿用 `main` 上版面改版已採用的 `min-height: 44px`，桌機與手機一致。理由：44px 符合 WCAG 2.5.5 觸控目標建議，且改成 40px 會改動已合併並有 README 截圖的畫面。這是本階段的取捨，記在 `memory.md`。
- **焦點外框粗細**：interaction-spec 寫 2px；U2 沿用版面改版的 3px（更容易看見，對比 6.92～7.39:1），間距 2px 不變。

## 3. 對比逐組表

以 WCAG 相對亮度公式計算（`public/style.css` 現有值；新增色標「新」）。

| 用途 | 前景 | 背景 | 對比 | 門檻 | 結果 |
|------|------|------|------|------|------|
| 內文 | `#1f2a30` | `#ffffff` | 14.66 | 4.5 | 通過 |
| 內文在頁面底色 | `#1f2a30` | `#f4f8fa` | 13.72 | 4.5 | 通過 |
| 次要文字 | `#5b6770` | `#ffffff` | 5.80 | 4.5 | 通過 |
| 次要文字在頁面底色 | `#5b6770` | `#f4f8fa` | 5.43 | 4.5 | 通過 |
| 成功訊息 | `#0b4f44` | `#e6f6f4` | 8.51 | 4.5 | 通過 |
| 提醒訊息 | `#6b3c00` | `#fff4dc` | 8.46 | 4.5 | 通過 |
| 錯誤訊息 | `#8a1c1c` | `#fdecec` | 8.12 | 4.5 | 通過 |
| P1 標籤 | `#ffffff` | `#b3261e` | 6.54 | 4.5 | 通過 |
| P2 標籤 | `#ffffff` | `#a84300` | 6.06 | 4.5 | 通過 |
| P3 標籤 | `#1f2a30` | `#f5c400` | 8.92 | 4.5 | 通過 |
| P4 標籤 | `#ffffff` | `#00735a` | 5.83 | 4.5 | 通過 |
| 主要按鈕 | `#ffffff` | `#b35f00` | 4.61 | 4.5 | 通過 |
| 主要按鈕 hover | `#ffffff` | `#8f4c00` | 6.56 | 4.5 | 通過 |
| 次要按鈕（新） | `#00735a` | `#ffffff` | 5.83 | 4.5 | 通過 |
| 停用按鈕（新） | `#4a555c` | `#e3e8eb` | 6.20 | 4.5 | 通過（WCAG 對停用元件不要求，仍維持可讀） |
| 停用按鈕框線（新） | `#8a969d` | `#ffffff` | 3.03 | 3.0 | 通過 |
| 焦點外框 | `#005a8c` | `#ffffff` | 7.39 | 3.0 | 通過 |
| 焦點外框在頁面底色 | `#005a8c` | `#f4f8fa` | 6.92 | 3.0 | 通過 |
| 頁首底線（品牌色，裝飾） | `#00a19b` | `#ffffff` | 3.20 | — | 裝飾，不要求 |
| 卡片框線（裝飾） | `#d5dee3` | `#ffffff` | 1.36 | — | 裝飾，不用來辨識控制項，不要求 |

## 4. 驗證方式的限制（審查 Minor 4）

自動測試只能比對 HTML 結構與樣式表字串；實際對比、排版在 767px／1024px 的樣子、焦點外框是否可見，由人（PO）在瀏覽器把視窗縮放到 375px、800px、1280px 並以 Tab 走一遍確認。這一項列在 Code Generation 的驗證步驟中。
