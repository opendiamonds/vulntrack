# U2 `u2-shared-layout` 功能規格（Functional Design）

> **Unit**：U2 共同版面與樣式（計畫 Issue #3，Dev 1，kind `ui`，embedded）。
> **實作的故事**：無。依 `unit-of-work-story-map.md`，U2 實作 mockups「共同版面」與 `interaction-spec.md` 的 `SiteNav`、`NoticeBanner`、`PriorityBadge`、`Button`、響應式規則，「所有故事的畫面都用它，但不單獨實作任何一個故事的驗收條件」。
> **依據**：`unit-of-work.md`（U2）、`unit-of-work-story-map.md`、`refined-mockups/mockups.md`「共同版面」、`interaction-spec.md`（§0、§1、§2、§3、§11、§13）、`design-system-mapping.md`、`accessibility-checklist.md`、`requirements.md`（NFR4、NFR8）、`contract-summary.md`（C15），以及 `functional-design-questions.md` Q1～Q5 的回答。
> **起點**：`main` 上已合併的版面改版（PR #10，工作紀錄 `261214-ui-style-refresh`）已完成大部分共同版面。U2 只補不一致與缺少的部分，不重做已完成的部分。

## 1. 現況與差距

| 項目 | `main` 現況 | U2 要做的 | 依據 |
|------|-------------|-----------|------|
| 跳到主要內容 | 已有（`.skip-link`，指向 `#main`） | 不改 | §1 Accessibility |
| 頁首與字標 | 已有 | 不改 | mockups 共同版面 |
| 導覽列 `SiteNav` | 寫在 `Layout` 內，只有「漏洞列表」；`NavItem = "list"` | 抽成 `SiteNav` 元件；`current` 支援 `'list' \| 'overview' \| 'scans' \| 'new'`；連結只列出已存在的頁面 | Q1 = A、§1 |
| 訊息區 | `NoticeArea({ lines, tone })`，`tone` 為 `success \| warning \| error` | 加可選的粗體標題 `title`；每則訊息前加螢幕閱讀器前綴「成功：」「提醒：」「錯誤：」；名稱、`warning` 類型、`notices.ts` 都不改 | Q3 = A、§2 |
| 優先級標籤 | 列表頁直接寫 `<span class="priority priority-p1">` | 抽成 `PriorityBadge` 元件，加螢幕閱讀器文字「優先級 」；class 名稱與色票不變；列表頁改用它 | Q2 = A、§3 |
| 按鈕 `Button` | 只有 `.button-primary` | 加 `Button` 元件（`variant`、`disabled`、`describedBy`）；新增 `.button-secondary`（也可用在 `<a>`）與停用樣式；列表的「同步 GitHub」改用它 | Q5 = A、§11 |
| 焦點外框 | `a`、`button` 有 `:focus-visible` 外框 | 擴及 `input`、`select`、`textarea`、`summary`；檢查 CSS 沒有 `outline: none` | 無障礙 2.4.7 |
| 響應式 | 一個斷點 `max-width: 640px` | 斷點改成 `max-width: 767px` 與 `max-width: 1024px`；共同版面與按鈕在各寬度的排版 | Q5 = A、§13 |
| 色票 | 品牌綠／行動橘 | 沿用；`design-system-mapping.md` 的色票視為已被版面改版取代；檢查每組文字對比 ≥ 4.5:1、非文字 ≥ 3:1 | Q2 = A |
| 頁尾 | 沒有 | 不加 | Q4 = B |
| 螢幕閱讀器專用文字 | 沒有共用 class | 新增 `.visually-hidden` | §2、§3 |

## 2. 不在 U2 的

| 項目 | 由誰 | 依據 |
|------|------|------|
| 總覽、掃描紀錄、新增漏洞的導覽連結 | U8、U16、U7 加頁面時各加一行 | Q1 = A |
| 列表在窄螢幕改卡片、768～1024px 隱藏「處理人」欄 | U4（`VulnTable`） | Q5 = A、§6 |
| 篩選表單、分頁、逾期標籤、表單欄位等頁面元件 | U4、U5、U6、U7 | `unit-of-work.md` |
| 新的結果訊息代碼 | 各加代碼的 Unit | `notices.ts` 檔頭 |
| 頁尾 | 不做 | Q4 = B |

## 3. 介面補充（只新增，不改既有呼叫）

```yaml
# src/web/layout.tsx
NavItem: 'list' | 'overview' | 'scans' | 'new'   # 原本只有 'list'；Layout 的 current 型別跟著擴大
Layout(props: { title, requestPath, current?, children })   # 不變
NoticeArea(props: { lines: string[], tone?: NoticeTone, title?: string })   # 新增可選 title
NoticeTone: 'success' | 'warning' | 'error'      # 不變

# src/web/components.tsx（新檔）
SiteNav(props: { current?: NavItem, prefix: string })
PriorityBadge(props: { priority: Priority | null })
Button(props: { variant?: 'primary' | 'secondary', disabled?: boolean, describedBy?: string, testId?: string, children })
```

既有呼叫端（列表頁、錯誤頁、U3 的詳細頁）不必改參數就能繼續運作。

## 4. 行為規則

### R1 導覽列

1. 導覽清單在 `SiteNav` 內以一個陣列定義：`{ item: NavItem, href: string, label: string }`。U2 只放 `{ item: 'list', href: '', label: '漏洞列表' }`；`href` 加上 `prefix` 組成相對網址。
2. `current` 與某一項相同時，那個連結加 `aria-current="page"`；樣式沿用現有的底線。
3. 詳細頁、編輯頁的 `current` 為 `'list'`（§1 Props）；U2 不改其他頁面的呼叫，只開放型別。
4. 後續 Unit 加頁面時，在陣列加一行即可（例如 U8：`{ item: 'overview', href: 'overview', label: '總覽' }`）。

### R2 訊息區

1. 沒有任何訊息行時不輸出（不變）。
2. 有 `title` 時，第一行是粗體標題，其餘行在下面。
3. 根元素內的第一個子元素是 `.visually-hidden` 的前綴文字：`success` →「成功：」、`warning` →「提醒：」、`error` →「錯誤：」。螢幕閱讀器先讀前綴再讀訊息；畫面上不顯示。
4. 錯誤用 `role="alert"`，其他用 `role="status"`（不變）；不移動焦點。
5. 圖示（✓、ℹ、✕）維持寫在 `notices.ts` 的訊息文字裡（Q3 = A）。

### R3 優先級標籤

1. `priority` 為 P1～P4 時輸出 `<span class="priority priority-p1">`，內容為 `.visually-hidden` 的「優先級 」加上「P1」。
2. `priority` 為 `null` 時輸出 `<span class="priority priority-untriaged">待分級</span>`，不加前綴。
3. 色票與 class 名稱沿用版面改版（Q2 = A）。

### R4 按鈕

1. `Button` 一律輸出原生 `<button type="submit">`。`variant` 預設 `primary`（`.button-primary`），`secondary` 為 `.button-secondary`。
2. `disabled` 為真時加原生 `disabled`；有 `describedBy` 時加 `aria-describedby`。停用原因文字由呼叫端放在旁邊並給同一個 id（§0「停用的按鈕」）。
3. 「取消」「清除篩選」等連結式按鈕用 `<a class="button-secondary">`，不用 `Button`（§11 Accessibility）。
4. 停用樣式：灰底深灰字、游標 `not-allowed`、hover 不變色；文字對比 ≥ 4.5:1。
5. 列表頁的「同步 GitHub」改用 `Button`，class、`data-testid` 與文字不變，既有測試照常通過。

### R5 響應式

| 寬度 | 共同版面 |
|------|----------|
| ≥ 1025px | 內容最寬 1200px 置中；字標左、導覽右；按鈕依文字寬度，高度至少 44px |
| 768～1024px | 同桌機（列表隱藏欄位由 U4 處理） |
| ≤ 767px | 字標在上、導覽在下一行；頁面標題與動作上下排；訊息區滿版；按鈕滿版、高度 44px；左右間距縮小 |

斷點只用 `@media (max-width: 767px)` 與 `@media (max-width: 1024px)`；HTML 結構在所有寬度都一樣（§13）。原本 `max-width: 640px` 內的規則移到 `max-width: 767px`。

### R6 焦點與對比

1. `a`、`button`、`input`、`select`、`textarea`、`summary` 的 `:focus-visible` 都有 3px 外框與 2px 間距（沿用現有值）。
2. `style.css` 中沒有 `outline: none` 或 `outline: 0`。
3. 版面改版的每組文字與底色對比 ≥ 4.5:1、框線與焦點外框 ≥ 3:1；新增的停用與次要按鈕色也要符合。對比在 NFR Requirements 逐組列出。

## 5. 錯誤處理

U2 沒有資料存取、外部呼叫或使用者輸入，因此沒有新的錯誤情況。元件只依參數渲染；不合法的參數由 TypeScript 型別擋下（不使用 `any`）。

## 6. 狀態轉換（畫面）

U2 沒有會改變的實體狀態。元件的「狀態」在渲染時由參數決定：

```mermaid
stateDiagram-v2
  [*] --> Empty: 沒有訊息行
  [*] --> Success: tone=success
  [*] --> Warning: tone=warning
  [*] --> Error: tone=error
  Empty --> [*]: 不輸出
  Success --> [*]: role=status，前綴「成功：」
  Warning --> [*]: role=status，前綴「提醒：」
  Error --> [*]: role=alert，前綴「錯誤：」
```

<!-- Text fallback: 訊息區沒有訊息行時不輸出；tone 為 success 或 warning 時輸出 role=status 並加前綴「成功：」或「提醒：」；tone 為 error 時輸出 role=alert 並加前綴「錯誤：」。 -->

## 7. 實體與規則

U2 是 `ui` Unit，不新增實體、資料表或業務規則；只讀取 C1 的 `Priority` 型別。

## 8. 測試範圍（Minimal 測試策略）

每完成一層就寫並執行該層的測試（`team.md` Testing Posture，test-after）。HTTP 經 `createApp(fakeDeps)` 與 `app.request()`。

| 層 | 測試 |
|----|------|
| `SiteNav` | `current='list'` 時漏洞列表連結有 `aria-current="page"`；只列出已存在的頁面 |
| `NoticeArea` | 三種 tone 的前綴與 role；有 `title` 時第一行為粗體；沒有訊息行時不輸出 |
| `PriorityBadge` | P1 輸出「優先級 」螢幕閱讀器文字與 `priority-p1`；`null` 輸出「待分級」 |
| `Button` | 預設 primary；`secondary` class；`disabled` 與 `aria-describedby` |
| 列表頁 | 既有測試保持綠；同步按鈕仍可用、`data-testid` 不變 |
| 樣式表 | `GET /style.css` 含 `max-width: 767px`、`max-width: 1024px`、`.visually-hidden`、`.button-secondary`；不含 `outline: none`、`max-width: 640px` |
