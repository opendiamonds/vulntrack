# Requirements Analysis 問題（Dev 2：分級與狀態規則）

背景：主線工作（`261214-vulntrack-build`）的 `requirements.md` 已經核准，裡面已經寫好 Dev 2 負責的需求：漏洞新增與編輯（FR1.1、FR1.2）、優先級、期限、逾期與待分級（FR2.1～FR2.4）、狀態流程與紀錄（FR3.1～FR3.4）、總覽頁（FR6.2）。這裡只問這份工作還需要決定的事。

## Q1. [產品經理] 這份工作的範圍要包含哪些 Issue？

背景：你負責 Issue #6～#10。#6～#8 是不需要畫面的規則模組（`src/domain/`），可以先做；#9（新增與編輯表單）、#10（總覽頁）要等彥志的骨架合併後才能接畫面。

A. 只做 #6（優先級與修補期限規則，含表格式測試）
B. 做 #6～#8（優先級與期限、逾期判斷、狀態流程與狀態變更紀錄），都是規則模組
C. 做 #6～#10 全部（規則模組，加上新增與編輯表單、總覽頁）
X. Other (please specify)

[Answer]: B

## Q2. [產品經理] 需求內容要沿用主線已核准的版本嗎？

背景：主線 `requirements.md` 的 FR1、FR2、FR3、FR6.2 已經核准，編號會被後面的設計和測試引用。

A. 原樣沿用主線的需求與編號，這份文件只標出 Dev 2 範圍並補上規則模組的介面細節
B. 沿用，但這份工作可以修改或新增需求（改動要回報給 PO）
C. 不沿用，重新整理一份
X. Other (please specify)

[Answer]: A

## Q3. [開發者] 規則模組要不要等共用的 `Vuln` 型別定好？

背景：`Vuln` 型別要在彥志的骨架 PR 中，和彥志、金泓一起定。規則模組（優先級、期限、逾期、狀態流程）其實只需要幾個欄位：嚴重度、是否對外曝露、是否已有公開攻擊程式、發現日期、目前狀態。

A. 規則模組定義自己的最小輸入型別（只含上面幾個欄位），不依賴 `Vuln`；之後 `Vuln` 只要滿足這個型別就能直接用
B. 等 `Vuln` 型別定好後再寫規則模組
X. Other (please specify)

[Answer]: B

## Q4. [品質工程師] 優先級規則的表格式測試要列多少情況？

背景：嚴重度 4 種 × 對外曝露 是/否 × 已有攻擊程式 是/否，總共 16 種組合。目前測試策略是 Minimal（每條需求至少一個測試）；`vision.md` §5 的必測案例是四種優先級各至少一例，另外包含「High、對外曝露、沒有攻擊程式 → P2」。

A. 16 種組合全部列進表格
B. 只列 FR2.1 驗收條件裡的 7 個情況（涵蓋必測案例）
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- 這份工作做 Issue #6～#8：優先級與修補期限（FR2.1、FR2.2）、待分級（FR2.4）、逾期判斷（FR2.3）、狀態流程與狀態變更紀錄（FR3.1～FR3.4），都是 `src/domain/` 的規則模組；#9 表單與 #10 總覽頁不在這份工作內（Q1）
- 需求與編號原樣沿用主線已核准的 `requirements.md`，這份文件只標出範圍、補上規則模組的介面細節（Q2）
- 規則模組等共用的 `Vuln` 型別在骨架 PR 中定好後再寫（Q3）
- 優先級規則的表格式測試列出全部 16 種組合（Q4）

- Looks correct
- Request changes

[Answer]: Looks correct
