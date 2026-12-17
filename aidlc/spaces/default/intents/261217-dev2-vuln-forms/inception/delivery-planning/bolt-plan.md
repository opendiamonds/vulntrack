# Bolt 計畫：新增與編輯漏洞表單（Issue #12）

Bolt：一次把一部分工作做到能實際執行為止的建造回合。這份工作只有一個 Bolt。

## 依據的團隊做法

- **分支與合併**：從最新 `main` 開的 `unit/vuln-forms` 分支直接寫程式（不另建 bolt 分支或 worktree），完成後 push、開一個 PR（`Closes #12`），在 GitHub 上 squash 合併。[team-practices Way of Working]
- **骨架**：主線骨架已合併並核准，這個 Bolt 不是骨架（walking skeleton：最先做的一條最薄、從頭走到尾的切片）。[team-practices Walking Skeleton]
- **部署**：不部署；「發佈」= PR squash 合併進 `main`，驗收在本機進行。[team-practices Deployment]

## Bolt 順序

| 順序 | Bolt | Units | 骨架 |
|---|---|---|---|
| 1 | `bolt-1` vuln-forms | U1 `u1-vuln-forms` | 否 |

## bolt-1 vuln-forms

- **包含的 Unit**：U1 `u1-vuln-forms`（kind `ui`）。
- **Bolt 內順序**：
  1. `StatusWorkflow.checkEdit` 與訊息（風險最高：規則組合與優先順序）。
  2. `EditVulnInput` 與 `VulnRegistry.update`（重算、嚴重度不可清空、已關閉短路、`failAll` 合併）。
  3. `notices.ts` 新增 `created`、`updated`。
  4. 表單 zod schema 與畫面元件（S4、S3、S3-closed、錯誤摘要）。
  5. 路由與入口（`app.ts` 註冊順序、導覽列、詳細頁按鈕與通知）。
- **完成標準（Definition of Done）**：
  - US6.1、US6.2、US2.3 的驗收條件都有對應測試並通過；`vision.md` §5 必測清單中與本工作相關的項目保持通過。
  - 契約審查提醒都有測試：severity 省略由 `update` 回 `required`；舊暫定訊息的斷言已更新。
  - `npm run check`（tsc、ESLint、Prettier、Vitest）全部通過，既有測試全綠。
  - 你在本機 `npm run dev` 開頁面走過：新增一筆、編輯一筆、補齊待分級的漏洞、嘗試編輯已關閉的漏洞。
  - PR 說明列出共用檔清單與三項契約差異，請彥志審查。
- **信心假設**：在不改既有行為的前提下，只靠新增 `checkEdit`、`update` 與四條路由，就能讓使用者在網頁上完成新增、編輯與補齊分級，且所有狀態限制都在伺服器端擋下。
- **來源**：`requirements.md`（FR1～FR6、NFR1～NFR7）、`unit-of-work.md`（U1 的範圍與實作順序）、`unit-of-work-dependency.md`（只有 U1、無相依）、`components.md`、`contract-summary.md`。
- **預期展示**：在本機頁面按「新增漏洞」建立一筆，跳到詳細頁看到「已新增漏洞」；按「編輯」改嚴重度，看到優先級與期限更新；對已關閉的漏洞打開編輯頁看到不可編輯的說明。
