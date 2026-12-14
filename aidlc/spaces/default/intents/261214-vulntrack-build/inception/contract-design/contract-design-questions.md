# Contract Design 問題

> 目的：把 Unit 之間的介面（誰提供、誰呼叫、交換什麼資料、失敗時怎麼辦）先定成正式約定，讓三位 Dev 能各自在隔離的分支上開發，合併時不必返工。
> 依據：`unit-of-work.md`、`unit-of-work-dependency.md`（16 個 Unit、依賴圖）、`components.md`「共同約定」、`requirements.md`（NFR1、NFR3～NFR5、NFR7）。
> 已定、不再問：整個 VulnTrack 是同一個程式、同一個 Hono app（ADR-007），Unit 之間都是程式內的函式呼叫與共用 SQLite，沒有事件或訊息佇列；GitHub 每次呼叫逾時 10 秒（NFR5）；GitHub client 以介面注入（NFR1）。
> 每題都標了建議答案（「建議」）；選 X 可以自己寫。

## Q1. [契約] Unit 之間的介面要用什麼形式寫成正式約定？

- A. TypeScript 型別與介面就是約定：放在 `src/contracts/`（共用型別、各元件的對外函式簽章、原因代碼），在骨架 PR（U1）中先寫好；`contract-summary.md` 用 shared-schema 區塊記錄同一份內容給人看。（建議：`npx tsc --noEmit` 會直接抓出不符合約定的呼叫）
- B. 只寫在文件中，各 Unit 依文件自己寫型別。
- C. 各元件把自己的型別放在自己的資料夾，呼叫端直接 import。
- X. Other (please specify)

[Answer]: A

## Q2. [契約] 瀏覽器與程式之間的 HTTP 介面要定到什麼程度？

VulnTrack 只有網頁畫面，沒有給其他程式用的 API；使用者從瀏覽器操作（`mockups.md` 的路徑表）。

- A. 只定網頁路由：每個 `GET` 頁面與 `POST` 表單的路徑、表單欄位、成功時 303 重導到哪裡、失敗時的 HTTP 狀態（400 保留輸入、404、GitHub 錯誤不回 500）與 `notice` 代碼；用 OpenAPI 區塊記錄。不提供 JSON API。（建議：對得上 `mockups.md` 與 `app.request()` 測試）
- B. 另外提供一組 JSON API，讓畫面與 API 分開。
- X. Other (please specify)

[Answer]: A

## Q3. [契約] 共用列舉（`Priority`、`VulnStatus`、`Severity`、`TriState`、`SourceCode`）的檔案歸誰？

`components.md` 寫這些列舉的擁有者是 Dev 2（分級、狀態）與 Dev 3（來源）；但 Units Generation 決定它們要在 U1 骨架就定義，資料表欄位才能用（R-06）。

- A. 檔案在 U1 建立，內容的「擁有者」維持 `components.md` 的分工：要改 `Priority`、`VulnStatus` 等，需經 Dev 2 同意；要改 `SourceCode`，需經 Dev 3 同意；骨架 PR 由三位 Dev 一起審。（建議：只有一份定義，又保留原本的權責）
- B. 檔案與內容都歸 Dev 1（骨架負責人），其他人要改時提 PR 給 Dev 1。
- X. Other (please specify)

[Answer]: A

## Q4. [契約] 介面要改時，怎麼處理（版本與破壞性變更）？

- A. 不設版本號（同一個 repo、同一個程式）。新增欄位或新增操作可以直接做（呼叫端忽略不認得的欄位）；改名、刪除、改語意屬於破壞性變更：同一個 PR 內一起改完所有呼叫端與測試，PR 說明寫出影響的 Unit，並請該 Unit 的負責人審。（建議：規模小、型別檢查會抓出遺漏）
- B. 破壞性變更一律先開 Issue 討論，同意後才改。
- C. 介面在骨架 PR 後凍結，第一版不允許破壞性變更。
- X. Other (please specify)

[Answer]: A

## Q5. [契約] 介面上「預期中的失敗」（被規則拒絕、找不到、GitHub 錯誤）要怎麼回傳？

- A. 回傳結果物件：成功 `{ ok: true, ... }`，失敗 `{ ok: false, reason: <原因代碼> }`；`throw` 只用在程式錯誤（bug、資料庫壞掉）。`GitHubClient` 的每個操作也回傳結果物件，失敗時帶 `GitHubErrorKind`。（建議：型別強迫呼叫端處理每種失敗，GitHub 錯誤不會變成 500）
- B. 一律丟出自訂的錯誤類別，由路由統一 `catch`。
- C. 規則拒絕用結果物件，GitHub 錯誤用例外。
- X. Other (please specify)

[Answer]: A

## Q6. [契約] GitHub 呼叫失敗時要不要自動重試？

- A. 不自動重試：一次失敗就結束這次同步（全有或全無，ADR-004）或這次開 Issue，畫面顯示原因，由人再按一次。（建議：簡單、可預期，也符合「同步由人手動觸發」）
- B. 逾時與 5xx 自動重試 1 次，其他錯誤不重試。
- X. Other (please specify)

[Answer]: A

## Q7. [契約] 資料表（SQLite schema）怎麼定、之後怎麼加欄位？

目前規劃是 U1 建立 `Vulnerability` 的資料表，`StatusChange` 由 U6 加入；啟動時自動建表；不使用正式的 migration 工具。

- A. 全部資料表與欄位（含 `status_changes` 表、Issue 編號與網址欄位）都在 U1 的 Drizzle schema 中一次定好，之後的 Unit 只能「新增」欄位或表，並同時更新種子資料；結構改變時，刪除 `data/app.db` 重新啟動即可（`team.md` 回復方式）。（建議：所有 Unit 一開始就看到同一份 schema，隔離開發時不會互相衝突）
- B. 維持原規劃：U1 只建 `Vulnerability` 表，U6 加 `status_changes` 表，各 Unit 加自己需要的欄位。
- X. Other (please specify)

[Answer]: B

## Q8. [契約] 追問 Q7：漏洞的 Issue 編號與網址欄位由誰加？

U12（回寫已修復）要找「已關聯 Issue 的漏洞」，U13（開 Issue）要寫入這兩個欄位（ADR-005）。依賴圖中 U12 不依賴 U13；如果欄位由 U13 加，U12 就必須改成依賴 U13。

- A. Issue 編號與網址兩個欄位仍放在 U1 的漏洞表（U12、U13 都用得到）；其他只有單一 Unit 用的欄位與表，依 Q7 由那個 Unit 自己加（例如 U6 加 `status_changes` 表）。（建議：依賴圖不變）
- B. 欄位由 U13 加，U12 改成依賴 U13。
- X. Other (please specify)

[Answer]: A

## Q9. [契約] 追問 Q7：後來的 Unit 加了表或欄位，已經存在的 `data/app.db` 怎麼跟上？

啟動時「表不存在就建表」只會補上新的表，不會幫已存在的表加欄位。

- A. 結構改變時刪除 `data/app.db` 重新啟動，讓程式重建表格與種子資料（`team.md` 回復方式）；加欄位或表的 PR 說明要寫「合併後請刪除 `data/app.db`」。（建議：第一版只有示範資料，最簡單）
- B. 啟動時檢查缺少的欄位並自動補上（只新增、不刪除）。
- X. Other (please specify)

[Answer]: B

## Consolidated Summary Confirmation

- 介面形式（Q1）：TypeScript 型別與介面就是約定，放在 `src/contracts/`，在骨架 U1 的 PR 中先寫好；`contract-summary.md` 用 shared-schema 區塊記錄同一份內容。
- HTTP 介面（Q2）：只定網頁路由（`GET` 頁面、`POST` 表單、303 重導、400／404、GitHub 錯誤不回 500、`notice` 代碼），用 OpenAPI 區塊記錄；不提供 JSON API。
- 共用列舉（Q3）：`Priority`、`VulnStatus`、`Severity`、`TriState`、`SourceCode` 的檔案在 U1 建立；改分級與狀態的列舉需經 Dev 2 同意，改來源代碼需經 Dev 3 同意；骨架 PR 由三位 Dev 一起審。
- 變更政策（Q4）：不設版本號；新增欄位或操作可直接做；改名、刪除、改語意要在同一個 PR 改完所有呼叫端與測試，PR 說明寫出影響的 Unit，並請該 Unit 的負責人審。
- 失敗回傳（Q5）：預期中的失敗一律回傳結果物件（`{ ok: true, ... }`／`{ ok: false, reason: <原因代碼> }`），`throw` 只用在程式錯誤；`GitHubClient` 也回傳結果物件並帶 `GitHubErrorKind`。
- 重試（Q6）：GitHub 呼叫不自動重試；失敗就結束這次同步或開 Issue，畫面顯示原因，由人再按一次。
- 資料表（Q7、Q8）：U1 建漏洞表（含 Issue 編號與網址欄位）；只有單一 Unit 用到的表或欄位由那個 Unit 自己加（例如 U6 加 `status_changes` 表）。
- 既有資料庫（Q9）：啟動時檢查缺少的表與欄位並自動補上，只新增、不刪除；因此後來新增的欄位必須可為空值或有預設值。這個補欄位的機制由 U1 提供。

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
