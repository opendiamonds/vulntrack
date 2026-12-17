# U2 `u2-shared-layout` 畫面元件（Frontend Components）

> 依據：`functional-spec.md`（R1～R6）、`interaction-spec.md` §1、§2、§3、§11、§13、`mockups.md`「共同版面」、`functional-design-questions.md` Q1～Q5。
> Hono JSX 伺服器端元件，沒有瀏覽器端 JavaScript；型別不使用 `any`。

## 1. 元件階層

```
Layout                         （src/web/layout.tsx，既有）
├─ <a class="skip-link">       跳到主要內容（既有）
├─ <header class="site-header">
│  ├─ 字標 VulnTrack            （既有）
│  └─ SiteNav                  （新，src/web/components.tsx）
└─ <main id="main">
   └─ 頁面內容
      ├─ NoticeArea            （既有，加 title 與前綴）
      ├─ PriorityBadge         （新）
      └─ Button                （新）
```

## 2. 元件說明

### 2.1 `SiteNav`

| Prop | Type | 說明 |
|------|------|------|
| current | `NavItem \| undefined` | 目前頁面；`'list' \| 'overview' \| 'scans' \| 'new'` |
| prefix | `string` | `rootPrefix(requestPath)` |

輸出 `<nav class="site-nav" aria-label="主要導覽"><ul>…</ul></nav>`；U2 時只有「漏洞列表」。目前頁面加 `aria-current="page"`。

### 2.2 `NoticeArea`

| Prop | Type | 說明 |
|------|------|------|
| lines | `readonly string[]` | 訊息行；空陣列不輸出 |
| tone | `NoticeTone` | 預設 `success` |
| title | `string \| undefined` | 粗體標題（可選） |

結構：`<div class="notice notice-{tone}" role="status|alert" data-testid="notice">` → `<span class="visually-hidden">成功：</span>` → 有 `title` 時 `<p class="notice-title"><strong>{title}</strong></p>` → 每行 `<p>`。

### 2.3 `PriorityBadge`

| Prop | Type | 說明 |
|------|------|------|
| priority | `Priority \| null` | null 表示待分級 |

| 輸入 | 輸出 |
|------|------|
| `'P1'` | `<span class="priority priority-p1"><span class="visually-hidden">優先級 </span>P1</span>` |
| `null` | `<span class="priority priority-untriaged">待分級</span>` |

### 2.4 `Button`

| Prop | Type | 說明 |
|------|------|------|
| variant | `'primary' \| 'secondary'` | 預設 `primary` |
| disabled | `boolean` | 原生 disabled |
| describedBy | `string \| undefined` | 停用原因元素的 id |
| testId | `string \| undefined` | `data-testid` |
| children | `Child` | 按鈕文字 |

輸出 `<button type="submit" class="button-primary|button-secondary">`。

## 3. 互動流程

U2 沒有自己的頁面或表單。互動只有鍵盤：Tab 依序經過跳到主要內容 → 字標 → 導覽連結 → 主要內容；每個可聚焦元素都有焦點外框。

## 4. 表單驗證

不適用：U2 沒有表單或使用者輸入。

## 5. 樣式類別（`public/style.css`，只新增或調整，不刪除既有類別）

| 類別 | 用途 |
|------|------|
| `.visually-hidden` | 只給螢幕閱讀器的文字 |
| `.notice-title` | 訊息區粗體標題 |
| `.button-secondary` | 白底、品牌色框與字；可用在 `<a>` |
| `.button-primary:disabled`、`.button-secondary:disabled` | 灰底深灰字、`cursor: not-allowed`、hover 不變 |
| `input`／`select`／`textarea`／`summary` 的 `:focus-visible` | 與連結相同的焦點外框 |
| `@media (max-width: 767px)` | 取代原本的 640px 規則；按鈕滿版、44px |
| `@media (max-width: 1024px)` | 共同版面同桌機（留給 U4 加列表欄位規則） |
