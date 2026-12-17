# U3 `u3-detail-and-404` 程式摘要

> 依 `code-generation-plan.md`（已核准）建置。方法：test-after，每完成一層就寫並執行該層測試。

## 新增與修改的檔案

| 檔案 | 新增／修改 | 內容 |
|------|------------|------|
| `src/contracts/registry.ts` | 修改（只新增） | `VulnDetail { vuln; changes: StatusChange[] }`、`VulnRegistry.getById(id): Result<VulnDetail, "not_found">`（C7） |
| `src/registry/vulnRegistry.ts` | 修改 | `getById`：Drizzle `eq` 以主鍵查一筆，找不到 `fail("not_found")`，`changes` 回 `[]` |
| `src/web/vulnId.ts` | 新增 | `parseVulnId`：`/^[1-9][0-9]{0,15}$/` ＋ `Number.isSafeInteger` |
| `src/web/externalLink.tsx` | 新增 | `ExternalLink`：只接受 `/^https?:\/\//i`（不去空白），`target="_blank" rel="noopener noreferrer"`、↗ 與「（開新分頁）」 |
| `src/web/notFoundPage.tsx` | 新增 | `renderNotFoundPage(requestPath)`：S6；`requestPath` 只用來算相對前綴 |
| `src/web/routes/detail.tsx` | 新增 | `GET /vulns/:id` 與 `DetailPage` 各區塊；匯出 `missingTriageLabels`、`dueDateText` |
| `src/web/routes/vulnNotFound.tsx` | 新增 | `app.all("/vulns/:id/*")` 一律回 S6（404） |
| `src/app.ts` | 修改 | 註冊順序：`registerList` → `registerSync` → `registerDetail` → `registerVulnNotFound` → `serveStatic`，附順序註解 |
| `public/style.css` | 修改（只新增類別） | `.visually-hidden`、`.detail-*`、`.unknown-mark`，`max-width: 767px` 時描述清單改成標籤在上 |
| `test/registry/vulnRegistry.test.ts` | 修改 | `getById` 2 個測試 |
| `test/web/vulnId.test.ts` | 新增 | `parseVulnId` 表格式 15 列 |
| `test/web/detail.test.ts` | 新增 | 詳細頁與 404，共 22 個（`it.each` 展開後） |

不新增套件、資料表或欄位；不改 `src/contracts/notices.ts`。

## 主要實作決定

- 待分級提示沿用既有 `notice notice-warning` 類別加 `role="status"`；缺的欄位各自加「」，以「、」串接（mockup S2-d）。
- 詳細頁不放 `NoticeArea`：U3 沒有 notice 代碼；U5 逾期標籤、U7 編輯按鈕、U6 變更狀態區塊、U13 開 Issue 按鈕都只在對應位置留註解。
- Issue 區塊：`issueNumber` 有值且 `issueUrl` 非空才顯示連結，否則「尚未開 GitHub Issue」。來源連結為 null 或空字串時顯示「—」。
- 詳細頁與萬用路由都不讀 `deps.settings`、不呼叫 `deps.logger`、不呼叫 `isOverdue`；期限天數取自 `triageRules.ts` 的 `dueDays`。

## 給 U6、U7、U13 的注意事項（W4 第 5 點的實際行為）

Hono 的 `app.all("/vulns/:id/*")` 也比對 `/vulns/:id` 本身，所以萬用路由也接走 `POST /vulns/:id` 與 `GET /vulns/1/`，目前都回 404。`functional-spec.md` W4 第 5 點寫「`/vulns/:id` 本身 U3 不處理」，實際行為以這裡為準：

- U6、U7、U13 的 `/vulns/:id…` 路由（含 U7 的 `POST /vulns/:id`）要註冊在 `registerDetail` 之後、`registerVulnNotFound` 之前。
- U7 的 `GET /vulns/new` 要註冊在 `registerDetail` 之前；在那之前 `/vulns/new` 回 404。
- `test/web/detail.test.ts` 的路由順序與呼叫次數測試會把守這個順序。

## 測試

- 本 Unit 指令 `npx vitest run test/web/vulnId.test.ts test/web/detail.test.ts test/registry/vulnRegistry.test.ts`：3 個檔案、53 個測試全部通過（含 vulnRegistry 原有 14 個）。
- `npm run check`（`npm test`、`npx tsc --noEmit`、Prettier、ESLint）：18 個檔案、297 個測試全部通過（原 258 個，新增 39 個）；型別、格式、lint 皆無錯誤。
- 覆蓋率：專案不設行覆蓋率門檻、未安裝覆蓋率工具（`team.md`），未量測。

### 寫了但沒執行的測試

無。

## 與計畫的差異

都是多加的檢查，沒有少做：

- 路由順序測試另檢查 `/style.css` 含 `.visually-hidden {`（回應 NFR Design 審查）。
- 404 測試多加 `GET /vulns/new` 回 404，並檢查「回漏洞列表」是相對網址 `../`。
- 不回顯測試另檢查回應完全不含 `xss` 字樣，以及樣式表前綴 `../`、`../../` 正確。
- `parseVulnId` 表格多加 `" 1"`、`"1 "` 兩列。
- 計畫 Step 11 寫「在 `functional-spec.md` 之外記下 W4 第 5 點」，記在本檔上一節。
