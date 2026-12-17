# 架構決定紀錄：新增與編輯漏洞表單

## ADR-001：沿用主線元件，不新增元件

- **Context**：主線已定案 WebUI、VulnRegistry、StatusWorkflow、TriageRules 等元件與擁有權（主線 `domain-design/components.md`、ADR-002「唯一寫入者」、ADR-008「每次寫入重算」）。本工作是表單功能，落在既有元件裡。
- **Decision**：不新增元件。表單路由與驗證放 WebUI；編輯寫入放 VulnRegistry 的新方法 `update`；編輯一致性規則放 StatusWorkflow 的新方法 `checkEdit`。
- **Consequences**：與主線設計一致，其他成員讀得懂；但要修改彥志負責的 `src/registry/`、`src/contracts/registry.ts`、`src/contracts/statusWorkflow.ts`、`src/contracts/notices.ts`（新增 `created`、`updated` 通知代碼）與 `src/web/routes/detail.tsx`（需求 Q1、Q2 同意，只新增），清單見 `components.md`「本工作改動的共用檔」，PR 說明告知彥志。
- **Alternatives Rejected**：
  - 另建 `VulnEditor` 元件負責編輯寫入：會出現第二個寫漏洞表的地方，違反主線 ADR-002，且重算與檢查可能被繞過。
  - 在路由裡直接用 Drizzle 更新：業務規則散到畫面層，無法單獨測試，也違反「業務規則不寫在畫面裡」。

## ADR-002：表單驗證（zod）放在 WebUI，業務規則放在 StatusWorkflow／TriageRules

- **Context**：表單錯誤有三類：輸入不合格（空白、超長、格式、列舉值、日期晚於今天）、依目前資料的輸入規則（嚴重度原本有值不可清空）、狀態不允許（已關閉、接受風險變 P1、不可改回未判斷）。三類都回 400、同一個錯誤摘要（使用者故事 Q2）。
- **Decision**：輸入格式由 WebUI 的 zod schema 檢查（編輯時允許嚴重度空白）；「嚴重度原本有值不可清空」需要目前資料，由 `VulnRegistry.update` 讀出目前漏洞後檢查，回 `required` 並標 `severity`；狀態一致性由 `StatusWorkflow.checkEdit` 判斷、經 `VulnRegistry.update` 以 `failAll` 形狀（全部 reasons 與 fields）回傳。WebUI 合併顯示，欄位錯誤在前。
- **Consequences**：規則可用純函式表格式測試；畫面只負責轉成訊息。缺點：發現日期不晚於今天在 zod 與 VulnRegistry（主線 A3）各檢查一次，以 VulnRegistry 為最後防線。
- **Alternatives Rejected**：
  - 全部放 zod（用 refine 讀資料庫狀態）：驗證依賴資料庫，難測，且編輯以外的寫入（例如同步）不會經過。
  - 全部放 VulnRegistry：登錄層要處理字串長度、表單欄位名稱等畫面細節，關注點混在一起。

## ADR-003：`checkEdit` 輸入比主線契約多「編輯前的曝露、攻擊程式」

- **Context**：主線契約 C6 的 `checkEdit` 輸入為 `{ current, priorityAfterEdit, exposure, exploitAvailable }`。但「不可改回未判斷」要知道欄位**原本**已判斷；同步改成已修復的 Dependabot 漏洞可能本來就是「未判斷」，那不是「改回」，不應擋下。
- **Decision**：在 C6 的輸入上**只新增**兩個欄位 `previousExposure`、`previousExploitAvailable`；只有「原本為是／否、編輯後為未判斷」才算改回。其他欄位與回傳型別照 C6。
- **Consequences**：規則精確，不會誤擋本來就待分級的已修復漏洞；契約形狀與主線略有不同，在 PR 說明告知彥志（契約檔屬共用介面）。本 ADR 取代需求 FR4.1 對 `checkEdit` 輸入的敘述（FR4.1 只寫編輯後的值）；後續設計、程式與測試一律以含 `previousExposure`、`previousExploitAvailable` 的輸入為準（元件設計 Q1 = A）。
- **Alternatives Rejected**：
  - 照 C6 原樣，只看編輯後的值：已修復且原本待分級的漏洞永遠無法編輯其他欄位（因為曝露仍是未判斷），不合理。
  - 把「改回」判斷放在 VulnRegistry：規則分散到兩處，checkEdit 不再是完整的編輯規則。

## ADR-004：規則原因的優先順序與已關閉的短路

- **Context**：多個規則可能同時成立（例如接受風險漏洞改回未判斷且重算會是 P1），故事審查 R-02 要求定義順序。
- **Decision**：已關閉時只回 `closed_locked`（不再檢查其他）；否則依序收集 `cannot_revert_to_unknown`、`accepted_risk_edit_would_be_p1`，全部回傳（沿用 U3 的 `failAll`）。
- **Consequences**：使用者一次看到所有要改的地方；已關閉時訊息單純。
- **Alternatives Rejected**：只回第一個原因：使用者改完一個又出現下一個，來回多次。
