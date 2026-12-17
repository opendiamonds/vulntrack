# U2 共同版面與樣式 — Functional Design 問題

> 依據：`unit-of-work.md`（U2）、`unit-of-work-story-map.md`（U2 不單獨實作任何故事的驗收條件）、`refined-mockups/mockups.md`「共同版面」、`interaction-spec.md`（§0、§1 `SiteNav`、§2 `NoticeBanner`、§3 `PriorityBadge`、§11 `Button`、§13 響應式規則總表）、`design-system-mapping.md`、`accessibility-checklist.md`，以及 `main` 上已合併的版面改版（PR #10，`261214-ui-style-refresh`）：`src/web/layout.tsx`、`public/style.css`。
> 已經定好、不再問的：Hono JSX 伺服器端元件、不加瀏覽器端 JavaScript、不用 inline style 或 `<style>`（CSP）；站內網址一律相對網址（`rootPrefix`）；文字一律跳脫輸出（NFR4）；不改各頁的資料（U2 實作備註）。
> 版面改版已完成：跳到主要內容、頁首字標、導覽列底線樣式、訊息區三種類型（成功、需要注意、錯誤）、優先級 class、主要按鈕、表格捲動卡片、置中 1200px。這裡只問兩者不一致或還沒做的地方。

## Q1. [產品] 導覽列要不要先放還不存在的頁面

`interaction-spec.md` §1 的導覽列有「漏洞列表、總覽、掃描、＋新增漏洞」四個連結；`main` 上只有「漏洞列表」。總覽（U8）、掃描紀錄（U16）、新增漏洞（U7）的頁面都還沒合併，現在放上去點了會是 404。

A. U2 讓 `Layout` 的 `current` 支援 `'list' | 'overview' | 'scans' | 'new'`，但連結只顯示已存在的頁面；各 Unit 加頁面時在同一處加一行連結（建議：不出現點了會壞的連結）
B. 四個連結現在全部放上，頁面合併前點了是 404
X. Other (please specify)

[Answer]: A
## Q2. [產品] 優先級與主色要用哪一套色票

`design-system-mapping.md` 的色票（主色深藍 `#0b4f8a`；P2 橘 `#f4a340`、P4 灰 `#d0d7de`）和版面改版採用的色票（品牌綠 `#00a19b`、行動橘；P2 深橘 `#a84300` 白字、P4 綠 `#00735a` 白字）不同。版面改版已經合併並有 README 截圖。

A. 沿用版面改版的色票，把 `design-system-mapping.md` 的色票視為已被取代；U2 只檢查每組文字與底色對比都 ≥ 4.5:1（建議）
B. 改回 `design-system-mapping.md` 的色票
X. Other (please specify)

[Answer]: A
## Q3. [開發] 訊息區要補到什麼程度

`interaction-spec.md` §2 的 `NoticeBanner` 有：第一行粗體標題、✓／ℹ／✕ 圖示（`aria-hidden`）、螢幕閱讀器前綴「成功：」「提醒：」「錯誤：」，類型名稱是 `success | info | error`。`main` 上的 `NoticeArea` 只有多行文字與 `success | warning | error`，圖示寫在訊息文字裡（`notices.ts`）。

A. 保留 `NoticeArea` 名稱與 `warning` 類型（已被列表頁與測試使用），加上可選的粗體標題與螢幕閱讀器前綴；圖示維持寫在訊息文字裡（建議：不改 `notices.ts`，不動既有測試）
B. 改名為 `NoticeBanner`、類型改成 `info`，圖示從訊息文字移到元件裡，同時改 `notices.ts` 與列表頁
X. Other (please specify)

[Answer]: A
## Q4. [產品] 要不要加頁尾

`mockups.md`「共同版面」最下方有頁尾「只在本機執行（127.0.0.1）· 資料存在 data/app.db」；`main` 上沒有頁尾。

A. 加上頁尾（`<footer>`），文字如 mockup（建議）
B. 不加
X. Other (please specify)

[Answer]: B
## Q5. [開發] 響應式與按鈕的範圍

`interaction-spec.md` §13 的斷點是 `max-width: 767px` 與 `max-width: 1024px`；`main` 上只有一個 `max-width: 640px`。§11 的 `Button` 有主要、次要、停用三種樣式，窄螢幕滿版、高度 44px；`main` 上只有 `.button-primary`。列表在窄螢幕改成卡片、768～1024px 隱藏「處理人」欄屬於列表表格（`VulnTable`，U4 的頁面）。

A. U2 把斷點改成 767px／1024px，做共同版面（頁首、導覽、訊息區、頁尾）在各寬度的排版，並補齊 `Button` 的次要與停用樣式（含 `aria-describedby` 用法）與窄螢幕滿版 44px；列表卡片與隱藏欄位留給 U4（建議）
B. 同 A，另外 U2 也先做列表表格的卡片樣式與隱藏「處理人」欄
X. Other (please specify)

[Answer]: A