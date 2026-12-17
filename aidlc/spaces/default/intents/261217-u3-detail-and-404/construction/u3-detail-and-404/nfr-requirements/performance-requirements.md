# U3 詳細頁與 404：效能需求

> Unit：`u3-detail-and-404`（kind `ui`）。依據：`requirements.md` NFR10、`contract-summary.md` C3（資料表與主鍵）、C7（`getById`），以及本 Unit 的 `functional-spec.md` W1～W4。
> 每條需求沿用 inception 的 NFR 編號再加子編號。

| ID | 需求 | 驗證方式 |
|----|------|----------|
| NFR10.4 | `VulnRegistry.getById` 以主鍵 `id` 查一筆（Drizzle `where(eq(id))`），不掃描整張表、不載入其他漏洞；U3 版本不查 `status_changes`（C7，`changes` 回空陣列） | PR 審查 |
| NFR10.5 | 一次 `GET /vulns/:id` 只呼叫 `getById` 一次、`SourceCatalog.getSource` 一次，不呼叫 GitHub，也不呼叫 `isOverdue`（C5） | 測試：以會計數的假 registry 確認呼叫一次；PR 審查 |
| NFR10.6 | `:id` 不合法時（`parseVulnId` 回 `null`），以及萬用路由 `/vulns/:id/*`，都不查資料庫，直接回 404 | 測試：以會計數的假 registry 確認 `GET /vulns/abc` 與 `GET /vulns/1/x` 沒有呼叫 `getById` |

U3 不另設回應時間目標：NFR10 的「1,000 筆時 1 秒內」只約束列表與總覽頁（由 U4、U8 驗收）。詳細頁只查一筆，資料量不影響回應時間。
