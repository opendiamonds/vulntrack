## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-17T07:18:41Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | aidlc/spaces/default/intents/261217-dev2-vuln-forms/construction/u1-vuln-forms/nfr-design/security-design.md > §1 重複欄位 | 文中寫「同名欄位送多次時取第一個值（Hono 預設）」，與已安裝的 hono 不符。`node_modules/hono/dist/utils/body.js` 的 `convertFormDataToBodyData` 在未設 `all` 時逐筆覆寫 `form[key] = value`，所以取的是最後一個值。另外 multipart 的值可能是 `File`，名稱以 `[]` 結尾的欄位會變成陣列。 | 把敘述改成「取最後一個值」，或明確要求 zod 前處理只接受字串並對其他型別當成格式錯誤。測試以實際行為為準，不要照現行文字寫「取第一個」。 | New |
| R-02 | Minor | aidlc/spaces/default/intents/261217-dev2-vuln-forms/construction/u1-vuln-forms/nfr-design/security-design.md > §6 重導；performance-design.md > 無障礙 | 表單驗證失敗時，會在 `POST /vulns` 與 `POST /vulns/<id>` 直接重新顯示表單。此時 `c.req.path` 與 `GET /vulns/new`、`GET /vulns/<id>/edit` 不同，`rootPrefix` 與表單 `action`（NFR7.1 要求同站相對網址）要依實際請求路徑算。設計沒寫 `action` 與樣式連結怎麼從各個路徑算出，要靠實作者自己猜。 | 在設計中補一句：`action` 與資源網址一律由 `rootPrefix(c.req.path)` 加固定路徑組成。加路由測試：驗證失敗重新顯示時，`action` 與 `style.css` 連結解析後仍是正確的同站網址。 | New |
| R-03 | Minor | aidlc/spaces/default/intents/261217-dev2-vuln-forms/construction/u1-vuln-forms/nfr-design/performance-design.md > 無障礙（NFR5.3） | 以 `<h2 tabindex="-1" autofocus>` 取得焦點。Hono JSX 的型別是否允許 `h2` 帶 `autofocus`，以及瀏覽器是否真的聚焦，設計沒有驗證。 | 實作時以 `npx tsc --noEmit` 確認；若型別不允許，改用型別允許的寫法，並在測試中檢查輸出的 HTML 屬性。 | New |

### 設計判斷與已核對的主張

- 相對 `Location` 的推理正確（RFC 3986 §5.2 相對參照解析）。`POST /vulns` 的基底目錄是 `/`，`vulns/<id>?notice=created` 解析為 `/vulns/<id>`。`POST /vulns/<id>` 的基底目錄是 `/vulns/`，`<id>?notice=updated` 解析為 `/vulns/<id>`。在 `/code/ports/3000/` 這類前綴下同樣正確。結尾斜線的路徑由既有萬用 404 路由接走，所以不會用到這個基底。相對路徑是可接受的設計，不必改成絕對路徑。
- 設計引用的「先例」屬實：`src/securityAgent/web/routes.tsx` 第 404 行以 `./${scanId}?…` 回 303。
- `parseVulnId`、`rootPrefix`、`app.onError` 與 `routePath`、CSP（`script-src 'none'`、`form-action 'self'`）與 `src/app.ts` 的註冊順序註解，都與現有程式相符。`test/helpers/` 有 `createTestApp.ts` 與 `createTestDb.ts`。
- 追溯：`traceability.json` 的 20 個 NFR（NFR1.1～NFR7.1）都對得上設計小節，沒有遺漏或多出的 ID。
- 資源邊界與失敗範圍：單一程序、單一語句寫入，已關閉狀態在路由與 `update` 兩層都擋，可實作。

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 對照 hono `parseBody` 原始碼 | 重複欄位取最後一個值 | 設計敘述有誤（Minor） |
| 對照 `src/app.ts`、`vulnId.ts`、`paths.ts`、`routes.tsx` | 主張與程式相符 | 無阻擋問題 |

### Summary

NFR 設計涵蓋每個 NFR 並可實作，相對重導的論證正確。有三項 Minor 要在實作時處理，其中最重要的是更正「重複欄位取第一個」這項與 hono 實際行為不符的敘述。
