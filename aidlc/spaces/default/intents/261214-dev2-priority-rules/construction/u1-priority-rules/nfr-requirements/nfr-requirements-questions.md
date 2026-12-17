# NFR Requirements 問題：U1 u1-priority-rules（Issue #6）

## 評估

- U1 是純函式的規則模組（library），只在本機的 Hono 程式裡被呼叫：沒有獨立的效能、擴充、可靠度或監控需求，技術棧也已由團隊實務固定（Hono、TypeScript strict、Vitest、npm）。
- 相關的 NFR：NFR1 可測試性、NFR2 型別安全、NFR7 不依來源分支、NFR8 繁體中文與命名。前三項在 Functional Design 已有對應規則（BR3.2），沒有需要再問的。
- 下面兩題來自 Functional Design 的檢查：中文訊息對照表的位置（NFR8），以及共用介面的修改沒取得彥志同意時的替代做法。

## Q1. [架構師] 原因代碼對應的中文訊息要放在哪裡？

背景：Functional Design 決定錯誤一律帶英文代碼（例如 `invalid_date`），中文訊息「由代碼對照表產生」，但沒寫這張表放在哪。U2、U3 和列表頁都會用到，放錯地方會變成各自寫一份。

A. 放在 U1 自己的檔案 `src/triage/triageMessages.ts`，只放 U1 的代碼；U2、U3 之後各自在自己的檔案加。
B. 放在一個共用檔 `src/contracts/reasonMessages.ts`，所有元件的原因代碼對中文訊息都集中在這裡；這是 `src/contracts/` 的新檔，PR 說明告知彥志、金泓。
X. Other (please specify)

[Answer]: A

## Q2. [架構師] 如果彥志不同意 U1 的 PR 修改 `VulnRegistry` 和列表頁，要怎麼做？

背景：Functional Design 選了直接改 `computeDueDate` 的簽名（會改到 `VulnRegistry`），並在列表頁顯示缺值欄位，兩者都要先取得彥志同意。現在沒有寫他不同意時的做法。

A. 改用不破壞的做法：保留 `computeDueDate` 原本的簽名，另加回傳結果物件的 `tryComputeDueDate`；列表頁不改，缺值欄位清單只以測試驗證。
B. 先停下來：U1 等彥志同意後才開工寫程式。
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- U1 沒有獨立的效能、擴充、可靠度、監控需求；技術棧沿用團隊實務已固定的選擇，不新增套件。
- 原因代碼對應的中文訊息放在 U1 自己的 `src/triage/triageMessages.ts`，只放 U1 的代碼（目前是 `invalid_date` →「發現日期不是有效的日期」）；U2、U3 之後各自在自己的檔案加（Q1）。
- 彥志不同意修改 `VulnRegistry` 和列表頁時，改用不破壞的做法：保留 `computeDueDate` 原本的簽名，另加回傳結果物件的 `tryComputeDueDate`；列表頁不改，缺值欄位清單只以測試驗證（Q2）。
- 其餘沿用 NFR1、NFR2、NFR7、NFR8：測試不需資料庫或網路、`tsc` 零錯誤且不用 `any`、規則不依來源分支、使用者看得到的文字一律繁體中文。

- Looks correct
- Request changes

[Answer]: Looks correct
