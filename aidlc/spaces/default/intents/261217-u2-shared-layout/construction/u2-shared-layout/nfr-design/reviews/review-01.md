## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-17
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | aidlc/spaces/default/intents/261217-u2-shared-layout/construction/u2-shared-layout/nfr-design/security-design.md > §5.3 停用樣式 CSS 片段 | 片段直接寫死 `#8a969d`、`#e3e8eb`、`#4a555c`，但下一段說要加 `:root` 變數 `--color-disabled-bg`、`--color-disabled-text`、`--color-disabled-border`。`public/style.css` 檔頭註明「色碼只寫在 :root」。照片段實作會違反這條，也讓變數沒有被使用。 | 把片段改成 `border-color: var(--color-disabled-border)` 等，並在文件中列出三個變數與色碼值，與 NFR Requirements §3 的對比表一一對應。 | New |
| R-02 | Minor | aidlc/spaces/default/intents/261217-u2-shared-layout/construction/u2-shared-layout/nfr-design/performance-design.md > §1 與 logical-components.md > §2 | performance-design 寫 `components.tsx` 匯入 `./layout` 的 `NavItem` 型別「（或反向…）」，logical-components 則定義 `NavItem` 在 `components.tsx`、由 `layout.tsx` 重新匯出。前者若採用，會形成 layout 與 components 互相匯入。logical-components 的方向本身無循環（components 不匯入 layout），但兩份文件說法不一致。另外專案開了 `isolatedModules`，重新匯出型別必須寫 `export type { NavItem } from "./components"`。 | 刪除 performance-design 的「匯入 `./layout`」說法，統一為 `NavItem` 定義在 `components.tsx`；在 logical-components 寫明用 `export type { NavItem } from "./components"`。 | New |
| R-03 | Minor | aidlc/spaces/default/intents/261217-u2-shared-layout/construction/u2-shared-layout/nfr-design/security-design.md > §5.4 1024px 區塊 | 1024px 區塊內的 `.site-header-inner, .container { padding-left/right: var(--gutter) }` 與基底規則（`padding: 0 var(--gutter)`）完全相同，沒有實際效果，只是為了讓「含 1024px 區塊」的測試通過。之後有人會以為它有作用。 | 在 CSS 註解明寫「目前無效果，預留給 U4」，或改放 U4 才用得到的規則；並說明這個測試只是確認斷點存在。 | New |
| R-04 | Minor | aidlc/spaces/default/intents/261217-u2-shared-layout/construction/u2-shared-layout/nfr-design/security-design.md > §5.3 / §5.4 | `.notice-title` 在 performance-design 與 frontend-components 列為新增 class，但 security-design 的 CSS 片段沒有它的規則。`.button-secondary:hover` 的 `:not(:disabled)` 只在文字中說明，片段仍是 `.button-secondary:hover`。要照片段實作的人容易漏掉。另外 `.button-secondary` 沒有設 `a` 的 `:visited` 或 `a:hover` 底線行為，`<a>` 用法下 hover 會出現 `text-decoration-thickness`，但 `text-decoration: none` 已蓋過，沒問題；只是片段與說明需要一致。 | 片段改成 `.button-primary:hover:not(:disabled)` 與 `.button-secondary:hover:not(:disabled)`，並補上 `.notice-title` 的規則（或註明它沿用 `.notice p`、只加 `font-weight`）。 | New |
| R-05 | Minor | aidlc/spaces/default/intents/261217-u2-shared-layout/construction/u2-shared-layout/nfr-design/security-design.md > §5.4 測試 3 | 以「簡單的大括號配對」擷取 767px 區塊再比對字串。這個做法在 CSS 內有巢狀或註解含大括號時會失準，屬可行但偏脆弱；`@media` 內也可能把 `width: 100%` 寫在其他選擇器下而誤判通過。 | 擷取後以選擇器為單位檢查：區塊內存在一條規則，其選擇器同時含 `.button-primary` 與 `.button-secondary`，且該規則內有 `width: 100%`。註解避免出現大括號。 | New |
| R-06 | Minor | aidlc/spaces/default/intents/261217-u2-shared-layout/construction/u2-shared-layout/nfr-design/security-design.md > §1、§2、§5.1 與 performance-design.md > §1 | `NoticeArea` 位於 `layout.tsx`，但 performance-design 把它列在「`components.tsx` 的純渲染元件」。測試檔 `components.test.ts` 要測四個元件，需從兩個檔案匯入。另外 `PriorityBadge` 加入隱藏 span 後，列表頁既有的 `<span class="priority priority-p1">P1</span>` 輸出會變；我在 `main` 的 `test/` 搜尋，沒有測試斷言這個字串，風險低，但設計未記錄這項檢查。 | 在 performance-design 更正 `NoticeArea` 所在檔案；在 security-design 或 logical-components 記一句「已確認既有測試不斷言優先級標籤完整字串」。 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 對照 `main` 的 `public/style.css`（變數名、`.button-primary` 規則、`a:focus-visible, button:focus-visible`、唯一的 `@media (max-width: 640px)`） | 變數名 `--color-brand-strong`、`--color-surface`、`--color-row-hover`、`--color-focus`、`--radius`、`--gutter` 都存在；現況焦點規則與斷點與文件描述一致 | 片段可直接放進樣式表，除了上述寫死色碼的問題。`.button-secondary` 用在 `<a>` 可行（`inline-flex`、`text-decoration: none`、`min-height: 44px`）。 |
| 匯入循環檢查（文件描述的依賴圖） | 依 logical-components 的方向無循環；performance-design 的另一種寫法會有循環 | 見第二項 Minor。 |
| 上一輪 NFR Requirements 的五項 Minor | R-01 斷點改為 767px 並收緊測試（§5.4）、R-02 焦點選擇器明列為擴大並有測試（§5.2）、R-03 `/` 與 `/vulns/1` 固定預期值（§3）、R-04 改寫 44px 理由並提出同步 interaction-spec 的後續（§5.3）、R-05 NFR8.10 歸屬與 CSP 測試檔（§2、§6） | 五項都有處理。 |
| `traceability.json` 對照 NFR Requirements 的 13 個上游 ID | NFR10.7～10.9、NFR4.11～4.13、NFR3.5、NFR8.4～8.9 全部 OK 且指向具體章節 | 完整。NFR8.10 在 §6 以文字說明，未列在 coverage 內，可接受。 |

### Summary

設計可以直接實作：CSS 與現有變數相容，`NavItem` 的放置方式（定義在 components、由 layout 重新匯出）不會造成循環匯入，上一輪五項 Minor 都已處理，追溯完整。剩下是六項 Minor，主要是 CSS 片段與文字說明不一致（寫死色碼、缺 `:not(:disabled)`、缺 `.notice-title`）以及一處與依賴方向矛盾的文字，建議在 Code Generation 前順手修正。
