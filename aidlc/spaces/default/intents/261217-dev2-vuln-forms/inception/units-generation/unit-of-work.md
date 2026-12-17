# Unit 定義：新增與編輯漏洞表單（Issue #12）

> 來源：
> - `units-generation-questions.md` Q1（A. 一個 Unit）與摘要確認。
> - `domain-design/components.md`（含「本工作改動的共用檔」）、`decisions.md` ADR-001～ADR-004。
> - `requirements.md`（FR1～FR6、NFR1～NFR7）、`stories.md`（US6.1、US6.2、US2.3）、`refined-mockups/mockups.md`、`interaction-spec.md`、`practices-discovery/team-practices.md`。

## 一覽

| Unit ID | Directory | Issue | 元件 | 種類 | 分支 | 複雜度 | 部署 |
|---------|-----------|-------|------|------|------|--------|------|
| U1 | u1-vuln-forms | #12（team-plan 任務 9；主線 U7） | WebUI、VulnRegistry、StatusWorkflow（新增部分），使用 TriageRules、SourceCatalog、AppSettings | ui | `unit/vuln-forms` | M | embedded |

- **部署方式**：嵌在既有的 Hono 應用程式裡（embedded），由 `npm run dev` 執行，沒有獨立部署。[team-practices Deployment]
- **可能變更的位置**：這份工作沒有記錄多個 repo，全部在本 repo：`src/status/`、`src/registry/`、`src/contracts/`、`src/web/`、`public/style.css` 與對應的 `test/`。
- **骨架**：主線骨架已合併進 `main` 並經核准，這份工作不另做骨架；U1 接在既有的列表、詳細頁與 404 路由上。[team-practices Walking Skeleton]
- **命名說明**：本工作的 U1 即主線 Unit 表中的 U7 `u7-vuln-forms`；程式註解沿用主線的「U7」稱呼，避免和已完成的 U1～U3 混淆。

## U1 u1-vuln-forms

- **說明**：讓使用者在網頁上手動新增漏洞、編輯既有漏洞，並補齊或改回分級欄位；編輯後重算優先級與期限，依狀態規則擋下不允許的編輯。
- **邊界**：
  - 包含：`StatusWorkflow.checkEdit` 與訊息；`EditVulnInput` 與 `VulnRegistry.update`；`notices.ts` 的 `created`、`updated`；表單路由與 zod 驗證；S4 新增、S3 編輯、S3-closed 畫面；導覽列「新增漏洞」；詳細頁「編輯」／「補齊分級」按鈕、「仍待分級，尚缺：…」提示與成功通知；`form-` CSS 類別。
  - 不包含：改狀態表單與狀態紀錄（主線 U6）、總覽頁（team-plan 任務 10）、同步流程、刪除漏洞。
- **負責與交付**（建造的畫面與控制項）：
  - S4 新增表單 `GET /vulns/new`、`POST /vulns`：標題、受影響系統、嚴重度、對外曝露、已有公開攻擊程式、發現日期、處理人、來源、來源連結。
  - S3 編輯表單 `GET /vulns/:id/edit`、`POST /vulns/:id`：同上欄位，來源與來源連結唯讀；曝露與攻擊程式多「未判斷」；嚴重度原本空白時可維持空白。
  - S3-closed：已關閉漏洞的 GET 與 POST 都回 400、不顯示表單。
  - 錯誤摘要（`role="alert"`、連到欄位）與欄位錯誤，驗證失敗與規則擋下都回 400 並保留輸入。
  - 導覽列「新增漏洞」連結（`NavItem` 新增 `new`）。
  - 詳細頁「編輯」／「補齊分級」按鈕、仍待分級提示、`?notice=created|updated` 成功通知。
  - `interaction-spec.md` 通知代碼表補上 `created`、`updated`（domain-design 審查 R-07）。
- **Unit 內實作順序**（test-after，每層完成就寫並執行測試）：
  1. `checkEdit` 與訊息（表格式測試：已關閉、改回未判斷、接受風險變 P1、規則同時成立的順序）。
  2. `EditVulnInput` 與 `VulnRegistry.update`（記憶體 SQLite：重算優先級與期限、嚴重度不可清空、找不到、checkEdit 拒絕不寫入）。
  3. `notices.ts` 的 `created`、`updated`。
  4. 表單 zod schema 與畫面元件。
  5. 路由與入口（`app.request()`：200／303／400／404、路由註冊順序、標題含 `<script>` 以純文字顯示）。
- **實作注意**：
  - 業務規則不寫在畫面；畫面只把原因代碼轉成繁中訊息。
  - 共用檔只新增、不改既有行為；開 PR 前告知彥志（清單見 `components.md`）。
  - 不用 `any`；SQL 只經 Drizzle；不寫前端 JavaScript；「今天」可注入。
  - `npm run check`（tsc、ESLint、Prettier、Vitest）全部通過，既有測試保持全綠。
- **複雜度**：M。欄位與錯誤情境多，但每層邏輯單純，且沿用既有的 TriageRules、Result 型別與路由結構。
