## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-17
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261217-u3-detail-and-404/construction/u3-detail-and-404/nfr-design/traceability.json > upstream_ids / coverage | 清單只有 15 個 NFR。`tech-stack-decisions.md` 的 NFR1.10、NFR1.11、NFR1.12、NFR2.4、NFR7.5、NFR8.3 沒有列入。NFR1.12（路由順序）正是 `security-design.md` 第 3 節的主題，`logical-components.md` 也引用了這幾條。 | 把這 6 條補進 `upstream_ids` 與 `coverage`，各指向對應的設計章節（NFR1.12 指向 security-design 第 3、7 節）。補完後重跑 traceability 檢查。 | New |
| R-02 | Major | aidlc/spaces/default/intents/261217-u3-detail-and-404/construction/u3-detail-and-404/nfr-design/security-design.md > 第 4 節 `ExternalLink`、logical-components.md > 元件清單「樣式」列 | `ExternalLink` 輸出 `class="visually-hidden"`，但 `public/style.css` 沒有這個類別（我 grep 過 `visually-hidden`、`sr-only`，都是 0 筆）。`logical-components.md` 的樣式列只寫「區塊卡片、描述清單、窄螢幕排版」，沒有列這個類別。照設計實作，「（開新分頁）」會直接顯示在畫面上，NFR8.3 要的螢幕閱讀器文字也就沒有達到。 | 在 `logical-components.md` 的樣式列明確加入 `.visually-hidden`（clip 式隱藏，不用 `display:none`）。測試加一項：CSS 檔含此類別。 | New |
| R-03 | Minor | aidlc/spaces/default/intents/261217-u3-detail-and-404/construction/u3-detail-and-404/nfr-design/security-design.md > 第 3 節 W4 第 5 點的偏離 | 偏離是刻意的，結果也安全，但它只寫在 NFR 設計和 `memory.md`。`functional-spec.md` W4 第 5 點仍寫「U3 不處理 `/vulns/:id` 本身」，與設計相反。另外 `memory.md` 把它記在 Interpretations，Deviations 區是空的。 | 在 `security-design.md` 第 3 節明講以本文為準，並請人在關卡確認。同時把這條搬進 `memory.md` 的 Deviations。 | New |
| R-04 | Minor | aidlc/spaces/default/intents/261217-u3-detail-and-404/construction/u3-detail-and-404/nfr-design/security-design.md > 第 5 節 `rootPrefix` | `rootPrefix` 不回顯網址：`src/web/paths.ts` 只用 `split("/").length` 算層數，輸出只有 `./` 或 `../` 的重複，這點屬實。`c.req.path` 是未解碼的原始路徑，`%2F` 不會多算一層。但輸出長度隨路徑中的斜線數增加，`/vulns/1/////…` 會讓 404 頁出現同樣多個 `../`，頁面略微放大。 | 可接受，只需在文件註明。或在算前層數設上限。 | New |
| R-05 | Minor | aidlc/spaces/default/intents/261217-u3-detail-and-404/construction/u3-detail-and-404/nfr-design/security-design.md > 第 7 節 NFR4.9 測試 | `GET /vulns/%3Cb%3Exss%3C%2Fb%3E` 無論是否回顯都會因 `parseVulnId` 為 null 而 404，測試能擋回顯。但它走的是詳細頁路由，沒有涵蓋萬用路由 `/vulns/1/%3Cb%3E`。 | 加一個走萬用路由的案例，確認同樣不回顯。 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Hono `app.request()` 實測（暫存測試檔，已刪除；註冊順序 `/vulns/new`、`/vulns/:id`、`all /vulns/:id/*`、`*`） | `GET /vulns/1` 200；`POST /vulns/1`、`GET /vulns/1/`、`GET /vulns/1/x` 皆 404；`GET /vulns/new` 200（有 U7 路由時）；`GET /vulns/%31` 解碼成 `1` 回 200；`/style.css` 落到最後的 `*` | 第 3 節的六列順序正確。只有詳細頁時，`/vulns/new` 會在 `parseVulnId` 回 404，與 W4 第 4 點一致。 |
| `parseVulnId` 推演 | 正規表示式最多 16 位數；`Number.isSafeInteger` 擋掉 `9007199254740992` 以上；`007`、`0`、`1e3` 皆回 null | 與 W3 的表格一致，沒有問題。 |
| `ExternalLink` 檢查 | 以 `^https?://` 為開頭、不去空白、不分大小寫 | 擋住 `javascript:`、`data:` 與前導空白；JSX 預設跳脫 `href`，沒有發現問題。 |
| 片段長度 | `parseVulnId` 5 行、`ExternalLink` 11 行 | 都在 15 行以內，符合設計階段限制。 |
| traceability | 6 條 NFR 未列入 | 見第一個 Major。 |

### Summary

路由順序、`parseVulnId`、`ExternalLink` 檢查與 S6 不回顯網址，我都用實測或讀碼驗證過，設計正確。有兩個 Major 要處理：traceability 漏了 6 條 NFR（含 NFR1.12），以及 `visually-hidden` 樣式尚未規劃。兩者都是文件補強，不影響架構。Major 共 2 個，未超過 2 個，因此判定 READY。
