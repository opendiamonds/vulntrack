# 需求：依受影響系統彙總未關閉漏洞（Issue #15）

## 意圖分析

資安窗口開會時要快速回答「哪個系統最危險、要先找誰」。目前只能在列表頁逐列人工數各系統的 P1、P2。本功能新增 `GET /systems`，以「受影響系統」為單位彙總未關閉漏洞的優先級分布，讓使用者一眼決定先找哪個系統的負責人。

- 類型：新功能（加強既有畫面與導覽）；範圍：單一功能，涉及 contracts、VulnRegistry、web 路由與共同版面。
- 複雜度：簡單；Depth：Minimal；Scope：express。

## 功能需求

- **FR1** 受影響系統頁面（Issue #15 AC1、AC8）
  - **FR1.1** `GET /systems` 回 200，頁面標題（`<title>` 與 `<h1>`）為「受影響系統」。
  - **FR1.2** 以表格每列列出一個受影響系統，欄標題依序為：受影響系統、P1、P2、P3、P4、待分級、未關閉合計；欄標題使用 `<th scope="col">`。
  - **FR1.3** 數字為 0 時顯示 `0`，不留空；畫面文字全部為繁體中文。
- **FR2** 未關閉的定義與計數（AC2、AC4）
  - **FR2.1** 「未關閉」為狀態 `new`（新發現）、`in_progress`（處理中）、`fixed`（已修復）；定義為 `src/contracts/domain.ts` 的共用常數 `openVulnStatuses`。
  - **FR2.2** 只有已關閉（`closed`）或接受風險（`risk_accepted`）漏洞的系統不出現在表格中。
  - **FR2.3** `priority` 為 null（待分級）的未關閉漏洞計入該系統的「待分級」與「未關閉合計」，不計入 P1～P4。
  - **FR2.4** 每列「未關閉合計」= P1 + P2 + P3 + P4 + 待分級。
  - **FR2.5** 系統以儲存的 `affectedSystem` 字串完全相同分組（[Q2]）。
- **FR3** 排序（AC3）：依 P1 數、P2 數、P3 數、P4 數、待分級數由多到少；全部相同時依系統名稱的 Unicode 碼位由小到大（[Q3]）。
- **FR4** 空狀態（AC5）：沒有任何未關閉漏洞（空資料庫或全部已關閉／接受風險）時回 200，顯示「目前沒有未關閉的漏洞」，不輸出表格。
- **FR5** 主要導覽（AC7）
  - **FR5.1** 每一頁的主要導覽都有「受影響系統」連結，網址為 `rootPrefix(c.req.path)` 加 `systems` 的相對網址。
  - **FR5.2** 在 `/systems` 頁時，「受影響系統」連結帶 `aria-current="page"`，「漏洞列表」連結不帶；在 `/` 時相反。
- **FR6** 資料存取：彙總由 `VulnRegistry` 新方法 `summarizeOpenBySystem()` 以 Drizzle `groupBy` 與條件加總完成，路由不直接查資料庫（[Q4]，ADR-002）。

## 非功能需求

- **NFR1** 安全（AC6）：系統名稱一律以 Hono JSX 跳脫輸出，不使用 `raw()`；名稱為 `<script>alert(1)</script>` 時 HTML 只出現 `&lt;script&gt;`，不出現原始 `<script>` 標籤。沿用既有 CSP（不加 JavaScript、inline style）。
- **NFR2** 相容：不修改既有列舉值與 `VulnRegistry` 既有方法；`AppDeps` 不變；既有測試全綠。
- **NFR3** 可測性：每條 AC 至少一個測試，HTTP 經 `app.request()`，每個測試使用獨立記憶體 SQLite；`npm run check`（型別、ESLint、Prettier、Vitest）全過。
- **NFR4** 無障礙：表格使用 `<th scope="col">`；沿用共同版面的「跳到主要內容」與 `aria-current`。

## 限制

- 固定技術棧：Hono JSX 伺服器端渲染、Drizzle ORM + better-sqlite3、Vitest；不寫前端 JavaScript；SQL 不用字串拼接；不用 `any`（`project.md`）。
- 頁面網址一律相對網址（`rootPrefix`，261214-ui-style-refresh FR9.1）。
- 新檔案的相對匯入與同層核心程式一致、不帶副檔名（[Q6]）。

## 假設

- 測試要造出已關閉、接受風險的資料時，在測試中以 Drizzle 直接更新記憶體資料庫的 `status`（`VulnRegistry` 尚無改狀態的方法，由其他任務負責）。[assumption]
- 新增 `openVulnStatuses` 常數只新增值、不改 `VulnStatus`，不違反 domain.ts「改列舉需經 Dev 2 同意」；PR 說明會請 Dev 2 確認。[assumption]

## 不在範圍

- 點系統名稱跳到篩選後的列表（依賴任務 #5）。
- 逾期數欄位（依賴任務 #7）。
- 系統負責人、系統清單維護等新資料表；系統名稱正規化。

## 未決問題

None.

## Sources

- Initial description: 實作 GitHub Issue #15：依受影響系統彙總未關閉漏洞（GET /systems 頁面，AC1～AC8 見 Issue #15）[desc]
- Workflow-selected scope: express [scope]
- `requirements-analysis-questions.md` Q1～Q6 [Q1]～[Q6]
- `aidlc/spaces/default/codekb/vulntrack/architecture.md`（ADR-002）、`code-structure.md`
