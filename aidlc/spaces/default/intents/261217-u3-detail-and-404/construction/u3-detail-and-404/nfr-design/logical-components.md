# U3 詳細頁與 404：邏輯元件

> Unit：`u3-detail-and-404`（kind `ui`）。依據：本階段的 `security-design.md`、`performance-design.md`；`nfr-requirements/tech-stack-decisions.md`（NFR1.10～NFR1.12、NFR2.4、NFR7.5、NFR8.3）；`functional-design/functional-spec.md`、`frontend-components.md`；`contract-summary.md`（C1、C7、C8、C15）；`main` 上的 `src/app.ts`。

VulnTrack 仍是一個 Node.js 程序、一個 Hono app、一個 SQLite 檔；U3 不新增套件、資料表或基礎設施。下表是 U3 新增或修改的程式內元件。

## 元件清單

| 元件 | 檔案 | 新增／修改 | 職責 | 套用的 NFR 設計 |
|------|------|------------|------|------------------|
| 登錄約定 | `src/contracts/registry.ts` | 修改（只新增） | `VulnRegistry.getById(id)`、`VulnDetail` 型別 `{ vuln; changes: StatusChange[] }` | NFR2.4 |
| 狀態變更型別 | `src/contracts/domain.ts` | 修改（只新增，若尚無） | C1 的 `StatusChange` 型別；U6 沿用 | NFR2.4 |
| 漏洞登錄 | `src/registry/vulnRegistry.ts` | 修改 | 以主鍵查一筆 | NFR10.4 |
| id 解析 | `src/web/vulnId.ts` | 新增 | `parseVulnId` | NFR4.8、NFR10.6 |
| 外部連結 | `src/web/externalLink.tsx` | 新增 | 只接受 `http(s)`、`noopener noreferrer`、↗ 與螢幕閱讀器文字 | NFR4.6、NFR4.7 |
| 404 頁 | `src/web/notFoundPage.tsx` | 新增 | `renderNotFoundPage(requestPath)`：S6，不回顯網址；U6、U7、U13 共用 | NFR4.9、NFR4.10、NFR8.3 |
| 詳細頁路由 | `src/web/routes/detail.tsx` | 新增 | `register(app, deps)`：`GET /vulns/:id` 與 `DetailPage` 各區塊 | NFR4.5、NFR7.5、NFR10.5、NFR3.4 |
| 萬用 404 路由 | `src/web/routes/vulnNotFound.tsx` | 新增 | `register(app, deps)`：`app.all("/vulns/:id/*")` | NFR1.12、NFR10.6 |
| 組裝處 | `src/app.ts` | 修改 | 依 `security-design.md` 第 3 節的順序註冊，並加順序註解 | NFR1.12 |
| 樣式 | `public/style.css` | 修改（只新增類別） | 區塊卡片、描述清單、窄螢幕排版 | — |
| 測試 | `test/web/detail.test.ts`、`test/web/vulnId.test.ts`、`test/registry/vulnRegistry.test.ts` | 新增／修改 | 見 `security-design.md` 第 7 節、`performance-design.md` | NFR1.10、NFR1.11 |

## 依賴方向

```mermaid
flowchart TD
  app[app.ts] --> detail[routes/detail.tsx]
  app --> nf[routes/vulnNotFound.tsx]
  detail --> vid[vulnId.ts]
  detail --> ext[externalLink.tsx]
  detail --> nfp[notFoundPage.tsx]
  nf --> nfp
  detail --> layout[layout.tsx]
  nfp --> layout
  detail --> reg[VulnRegistry C7]
  detail --> src[SourceCatalog C8]
```

<!-- Text fallback: app.ts 註冊 detail.tsx 與 vulnNotFound.tsx。detail.tsx 使用 vulnId.ts、externalLink.tsx、notFoundPage.tsx、layout.tsx，並透過 deps 呼叫 VulnRegistry 與 SourceCatalog。vulnNotFound.tsx 只使用 notFoundPage.tsx。notFoundPage.tsx 使用 layout.tsx。 -->

## 失敗範圍

| 失敗 | 影響範圍 | 處理 |
|------|----------|------|
| `:id` 不合法、漏洞不存在 | 該次請求 | S6（404），不記錄 |
| 資料庫錯誤 | 該次請求 | `app.onError` 一般錯誤頁（500），其他頁面不受影響 |
| 後續 Unit 註冊順序放錯 | 該 Unit 的路由回 404 | 路由順序測試（`security-design.md` 第 7 節）會失敗 |

## 共用給後續 Unit

- `parseVulnId` 與 `renderNotFoundPage`：U6、U7、U13 的路由以它們判斷與回應不存在的漏洞。
- `ExternalLink`：U13 的 Issue 區塊沿用。
- 註冊位置：U6、U7、U13 的 `/vulns/:id` 路由放在 `registerDetail` 之後、`registerVulnNotFound` 之前；U7 的 `/vulns/new` 放在 `registerDetail` 之前。
