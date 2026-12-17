# 契約設計問題

這份工作只有一個 Unit（U1 `u1-vuln-forms`），沒有 Unit 之間的邊界；要定的是它對既有程式內介面（主線 C6 `StatusWorkflow`、C7 `VulnRegistry`、C2 通知代碼）的新增，以及對瀏覽器的網頁路由（主線 C15）。機制、擁有者與變更政策都沿用主線契約：程式內同步函式、結果物件不 throw、不設版本號、只新增不改既有行為，主線那份工作的檔案不改，差異記在本工作並在 PR 告知彥志。只有一點需要你決定。

## Q1. 已關閉漏洞送出編輯（`POST /vulns/:id`）要怎麼回應

主線 C15 寫的是「已關閉 → 303 導向 `/vulns/:id?notice=closed_locked`」；但本工作已核准的畫面設計（refined-mockups、interaction-spec 狀態表）寫的是 GET 編輯頁與 POST 都回 400、顯示 S3-closed，不顯示表單。

A. 照已核准的畫面設計：GET 與 POST 都回 400 並顯示 S3-closed；主線 C15 的這一行記為本工作的修訂，PR 告知彥志（建議：與畫面一致、不需要再加 `closed_locked` 通知代碼）
B. 照主線 C15：POST 回 303 導向詳細頁並顯示 `closed_locked` 通知；GET 編輯頁仍回 400（需要回頭改畫面設計並多加一個通知代碼）
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- 契約都是程式內同步函式或共用型別，加上對瀏覽器的 HTML 路由；沒有 Unit 之間的邊界，也沒有對外 JSON API。
- 機制、擁有者、變更政策沿用主線：結果物件不 throw、不設版本號、只新增不改既有行為；主線那份工作的檔案不改，差異記在本工作的 `contract-summary.md`，PR 告知彥志。
- 新增或修訂的契約：C6 `checkEdit`（多 `previousExposure`、`previousExploitAvailable`，回 `failAll`）、C7 `EditVulnInput` 與 `update`（嚴重度不可清空回 `required`）、C2 通知代碼 `created`、`updated`、C15 四條表單路由。
- 已關閉漏洞的 GET 編輯頁與 POST 都回 400 並顯示 S3-closed（Q1 = A），修訂主線 C15 的 303 寫法。

- Looks correct
- Request changes

[Answer]: Looks correct
