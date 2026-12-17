# 需求分析問題：新增與編輯漏洞表單（Issue #12）

需求主要來自 Issue #12 與主線故事 US6.1、US6.2、US2.3（`261214-vulntrack-build/inception/user-stories/stories.md`），以及主線契約 C6、C7（`contract-design/contract-summary.md`）。下面只問程式碼與文件無法替你決定的事。每題第一個選項是建議。

## Q1. 編輯存檔需要的 `VulnRegistry.update` 由誰加

編輯表單要存檔，但 `VulnRegistry` 目前只有 `create`、`list`、`getById` 等，沒有 `update`。主線契約 C7 已經寫好 `update(id, input, today)` 由 U7（就是這份工作）新增，但 `src/contracts/registry.ts` 與 `src/registry/` 屬於彥志負責的範圍。

A. 由這份工作照主線契約新增 `update`（只新增，不改既有方法），開 PR 前先告知彥志，PR 說明寫清楚影響（建議）
B. 先請彥志加 `update`，這份工作等他的 PR 合併後再接上（堆疊 PR）
C. 不改 `VulnRegistry`，在自己的檔案裡另寫一個只給表單用的寫入函式
X. Other (please specify)

[Answer]: A

## Q2. 彥志負責的畫面檔案要不要順手做小改動

表單要能被找到，需要動到彥志負責的三個地方：上方導覽列加「新增漏洞」（`src/web/layout.tsx`）、詳細頁加「編輯」／「補齊分級」按鈕（`src/web/routes/detail.tsx` 已留了位置）、表單欄位與錯誤訊息的樣式（`public/style.css`）。

A. 由這份工作做這三處小改動（只新增，不改既有內容），開 PR 前告知彥志（建議）
B. 只做導覽列與按鈕，樣式先沿用現有的 class，不改 `style.css`
C. 這三處都不動，請彥志另外加；這份工作只做表單路由與畫面
X. Other (please specify)

[Answer]: A

## Q3. 已分級的漏洞能不能在編輯時把欄位改回「未判斷」

主線 AC2.3.5（Should）：狀態「新發現」或「處理中」的已分級漏洞，把曝露或攻擊程式改回「未判斷」後會變回待分級（沒有優先級與期限，狀態不變）；「已修復」「接受風險」則不允許改回，並標出該欄。

A. 這次一起做（建議；規則代碼 `cannot_revert_to_unknown` 已預留）
B. 這次不做：編輯表單上已分級漏洞的這兩欄只有「是」「否」可選
C. 允許任何狀態都改回「未判斷」
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Q1：這份工作照主線契約 C7 在 `VulnRegistry` 只新增 `update`，不改既有方法；開 PR 前告知彥志。
- Q2：這份工作在 `layout.tsx`（導覽列「新增漏洞」）、`detail.tsx`（「編輯」／「補齊分級」按鈕）、`style.css`（表單樣式）做只新增的小改動；開 PR 前告知彥志。
- Q3：照 AC2.3.5 一起做：「新發現」「處理中」可改回「未判斷」並變回待分級；「已修復」「接受風險」不允許並標出該欄。
- 已在範圍內、不另提問：新增（US6.1 含 AC6.1.6）、編輯（US6.2）、補齊分級（US2.3）、編輯檢查 `checkEdit`（主線契約 C6，屬本工作）。

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
