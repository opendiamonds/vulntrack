# Contract Design 問題（Dev 2：分級與狀態規則）

## 契約計畫

- **要定的邊界**：
  - Unit 之間：U2 u2-overdue → U1 u1-priority-rules（取得期限），U3 u3-status-rules → U1（取得優先級、待分級與缺值欄位）。
  - 對外：組員的程式呼叫這三個 Unit。彥志的路由與畫面（VulnWeb）、金泓的同步（GitHubSync）都是這份工作之外的使用者。
- **整合方式**：同一個 TypeScript 程式內的函式呼叫，沒有 HTTP、事件或資料庫契約。契約的形式是 TypeScript 型別與函式簽名。
- **已定的前提**：
  - 純函式，「今天」由參數傳入，錯誤以結果回傳，不丟例外（ADR-003）。
  - 只以 `import type` 取用彥志定義的 `Vuln`、`StatusChange`（Units Generation）。
- **不在這裡定的**：各規則的細節，例如拒絕原因的完整清單、不合法的「今天」怎麼處理，留給各 Unit 的 Functional Design。

## Q1. [架構師] 規則函式的成功／失敗結果要用什麼共同形狀？

背景：期限函式遇到不合法的日期、狀態驗證遇到被拒絕的變更，都要回傳失敗，而且要附上繁體中文原因與欄位（ADR-003、AC4.7.7）。

A. 全部共用一個結果型別：成功是 `{ ok: true, value }`，失敗是 `{ ok: false, errors }`，`errors` 每一項是 `{ field?, message }`。呼叫端用同一種寫法處理所有規則。
B. 每個函式各自定義自己的結果型別。各函式可以精準描述，但呼叫端要學好幾種形狀。
X. Other (please specify)

[Answer]: A

## Q2. [架構師] 組員要從哪裡匯入規則函式？

背景：U1、U2、U3 會在 `src/domain/` 下各自新增檔案。

A. 只從 `src/domain/index.ts` 匯入：它統一匯出公開的函式與型別，內部檔案可以自由調整，不影響組員。
B. 組員直接匯入各個檔案（例如 `src/domain/priority.ts`）。少一個檔案，但內部改檔名就會影響組員。
X. Other (please specify)

[Answer]: A

## Q3. [架構師] 公開函式或型別要改時怎麼處理？

背景：彥志與金泓的程式依賴這些函式。團隊約定改共用型別前要先協調（`team-practices.md`）。

A. 只新增（新函式、新的可選欄位）可以直接做，在 PR 說明中列出；改名、刪除，或改變既有參數、回傳形狀，都要先和彥志、金泓協調，並在同一個 PR 更新受影響的呼叫端，或請他們一起更新。
B. 任何公開介面的變動都要先協調，包括只是新增。
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- 所有規則函式共用一個結果型別：成功 `{ ok: true, value }`，失敗 `{ ok: false, errors }`，每一項錯誤是 `{ field?, message }`，原因為繁體中文（Q1）
- 組員只從 `src/domain/index.ts` 匯入公開的函式與型別；內部檔案可以自由調整（Q2）
- 只新增（新函式、新的可選欄位）可直接做並寫在 PR 說明；改名、刪除、改變既有參數或回傳形狀，要先和彥志、金泓協調，並更新受影響的呼叫端（Q3）

- Looks correct
- Request changes

[Answer]: Looks correct
