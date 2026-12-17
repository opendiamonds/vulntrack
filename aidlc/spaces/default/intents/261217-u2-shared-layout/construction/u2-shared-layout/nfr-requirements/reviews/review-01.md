## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-17
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | aidlc/spaces/default/intents/261217-u2-shared-layout/construction/u2-shared-layout/nfr-requirements/tech-stack-decisions.md > NFR1.14；security-requirements.md > NFR8.7 | 兩處寫斷點用 `max-width: 767px` 與 `1024px`，NFR8.7 的通過條件是「767px 區塊內有 `width: 100%`」。目前 `main` 的 `public/style.css` 只有一個 `@media (max-width: 640px)`（第 378 行），沒有 767px 或 1024px 的區塊。所以這是要改斷點，不是沿用現況；而且測試只比對區塊字串，容易誤判。 | 在 NFR1.14 註明現有 640px 斷點要改成 767px，新增 1024px 區塊。把 NFR8.7 的通過條件改成可驗的寫法：指名要出現的選擇器，並要求同一個 `@media (max-width: 767px)` 區塊內有 `.button-primary` 與 `.button-secondary` 的 `width: 100%`。 | New |
| R-02 | Minor | aidlc/spaces/default/intents/261217-u2-shared-layout/construction/u2-shared-layout/nfr-requirements/security-requirements.md > NFR8.6 | 通過條件把 `input`、`select`、`textarea`、`summary` 也列入 `:focus-visible` 規則，但現有樣式表只涵蓋 `a`、`button`（第 84 至 89 行）。「沿用版面改版的 3px」只對 `a` 與 `button` 成立。其他選擇器是新增，也沒有說明。 | 註明 `input`、`select`、`textarea`、`summary` 是新增，供 U4、U7 使用。測試要逐一斷言這些選擇器都在樣式表裡。 | New |
| R-03 | Minor | aidlc/spaces/default/intents/261217-u2-shared-layout/construction/u2-shared-layout/nfr-requirements/security-requirements.md > NFR4.13 | 通過條件寫「`../`（或既有 `rootPrefix` 結果）」，這句有歧義，開發者會不知道要斷言哪個值。另外，這一條在列表頁（路徑 `/`）也要有預期值，文中沒寫。 | 寫成兩個固定案例：在 `/` 渲染時導覽連結的 `href` 是 `rootPrefix` 的實際回傳值，在 `/vulns/1` 渲染時是另一個固定值。測試只斷言這兩個值。 | New |
| R-04 | Minor | aidlc/spaces/default/intents/261217-u2-shared-layout/construction/u2-shared-layout/nfr-requirements/security-requirements.md > §2 與 interaction-spec 的差異（按鈕 44px） | 偏離理由是「改成 40px 會改動已合併並有 README 截圖的畫面」，這理由很弱。44px 比 40px 更嚴，方向正確，真正的理由是觸控目標，但文中把它寫成 WCAG 2.5.5。2.5.5 屬 AAA，AA 標準的 2.5.8 只要求 24px。這與標題的「WCAG 2.1 AA」不一致。 | 改寫成「高於 AA 的最低要求，是 PO 認可的設計選擇」。註明 `interaction-spec.md` §11 要同步更新，或在 `interaction-spec.md` 旁記一筆已知偏離，避免下游 Unit 依 40px 實作。 | New |
| R-05 | Minor | aidlc/spaces/default/intents/261217-u2-shared-layout/construction/u2-shared-layout/nfr-requirements/traceability.json | NFR8 對應到 NFR8.10，但 NFR8.10 是識別字命名規則，放在 tech-stack-decisions.md，並非無障礙需求。NFR3、NFR4 的涵蓋沒有註明 CSP 標頭不變的測試（NFR4.12）在哪裡驗證。 | 把 NFR8.10 的歸屬寫清楚，或改編到 NFR2 之下。NFR4.12 的通過條件要指名斷言 `Content-Security-Policy` 標頭內容的測試檔。 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| WCAG 相對亮度公式（自行以腳本逐組重算 §3 全部 19 組） | 全部與表中數值吻合（例：主要按鈕 4.61、停用框線 3.03、焦點 7.39／6.92） | 對比表數值正確。主要按鈕 4.61 只比 4.5 門檻多 0.11，改色時風險最高，文件已寫「顏色改動時重新計算」，這樣就夠。 |
| 核對 `public/style.css` 的色值與 `src/app.ts` 的 CSP | 色值全部與 CSS 變數一致；CSP 為 `script-src 'none'`，`style-src 'self'` | NFR4.12 的前提成立。 |
| NFR 子編號接續 | NFR1.13／1.14、2.5／2.6、3.5、4.11～4.13、8.4～8.10、10.7～10.9，皆從 U3 已用編號之後接續 | 編號一致，沒有衝突。 |

### Summary

可以進下一階段。安全面範圍收得很準，輸出跳脫與 CSP 都有可驗的條件，19 組對比值也驗算正確，N/A 判斷合理。要處理的是五項 Minor：斷點寫法與現況（640px）不符、NFR8.6 與 NFR4.13 的通過條件含糊、44px 的 WCAG 引用有誤。前一階段的四項 Minor 都有處理。
