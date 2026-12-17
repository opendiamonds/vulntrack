# 元件設計問題

元件切分沿用主線（WebUI、VulnRegistry、StatusWorkflow、TriageRules、SourceCatalog、AppSettings），不新增元件；表單驗證放 WebUI，編輯存檔放 VulnRegistry 新的 `update`，編輯規則放 StatusWorkflow 新的 `checkEdit`。只有一件事需要你決定。

## Q1. `checkEdit` 要不要比主線契約多帶「編輯前的曝露、攻擊程式」

主線契約 C6 的 `checkEdit` 只看編輯後的值。但「已修復、接受風險不可改回未判斷」需要知道欄位原本是否已判斷：同步改成已修復的 Dependabot 漏洞，本來就可能是「未判斷」，那不是「改回」。只看編輯後的值會讓這類漏洞完全無法編輯其他欄位。

A. 在 C6 的輸入上只新增 `previousExposure`、`previousExploitAvailable` 兩個欄位，只有「原本是／否 → 改成未判斷」才擋；開 PR 時告知彥志契約有新增（建議）
B. 照 C6 原樣，只看編輯後的值（本來就待分級的已修復漏洞將無法編輯）
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- 元件沿用主線六個（WebUI、VulnRegistry、StatusWorkflow、TriageRules、SourceCatalog、AppSettings），不新增元件。
- 表單路由與 zod 驗證放 WebUI；編輯存檔放 VulnRegistry 新增的 `update`（寫入時重算優先級與期限，不改狀態、不寫狀態紀錄）。
- 編輯規則放 StatusWorkflow 新增的 `checkEdit`，輸入在 C6 上只新增 `previousExposure`、`previousExploitAvailable`；只有「原本是／否 → 改成未判斷」才擋（Q1 = A），開 PR 時告知彥志。
- 規則順序：已關閉只回 `closed_locked`；否則依序收集 `cannot_revert_to_unknown`、`accepted_risk_edit_would_be_p1`，全部回傳。

- Looks correct
- Request changes

[Answer]: Looks correct
