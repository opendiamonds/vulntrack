# Dev 2 規則模組的 Unit 定義（Issue #6～#8）

> 來源：
> - `units-generation-questions.md` Q1（B. 三個 Unit）、Q2（A. 測試＋接列表頁）與拆分計畫核准（Approve Plan）。
> - `domain-design/components.md`、`decisions.md` ADR-001～ADR-005。
> - `requirements.md`、`stories.md`、`team-practices.md`。

## 一覽

| Unit ID | Directory | Issue | 元件 | 種類 | 分支 | 複雜度 |
|---------|-----------|-------|------|------|------|--------|
| U1 | u1-priority-rules | #6 | PriorityRules（優先級、期限） | library | `unit/priority-rules` | M |
| U2 | u2-overdue | #7 | PriorityRules（逾期） | library | `unit/overdue` | S |
| U3 | u3-status-rules | #8 | StatusRules | library | `unit/status-rules` | L |

- **部署方式**：三個 Unit 都嵌在同一個 Hono 應用程式裡（embedded），由 `npm run dev` 一起執行，沒有獨立部署。[team-practices Deployment]
- **可能變更的位置**：這份工作沒有記錄多個 repo，三個 Unit 都在本 repo 的 `src/domain/` 與對應的 `test/`。只改 Dev 2 負責的檔案。[team-practices 檔案範圍]
- **開工前提**：`unit/project-init` 與彥志的骨架 PR 都合併進 `main`，共用的 `Vuln`、`StatusChange` 型別也已定案（OQ5、OQ6、ADR-002）。每個 Unit 都從最新的 `main` 開分支。
- **共用型別的匯入**（回應 Domain Design 審查 R-01）：規則模組只以 `import type` 取用 `Vuln`、`StatusChange`，不匯入 `db`、`github`、`hono` 的執行期程式（ADR-003）。型別放在哪個檔案，在骨架 PR 中和彥志確認。

## U1 u1-priority-rules（Issue #6）

- **說明**：依分級欄位算出優先級，並依優先級與發現日期算出修補期限。
- **邊界**：
  - 包含：優先級對照表、待分級判斷與缺值欄位、期限計算、日期合法性檢查。
  - 不包含：逾期判斷（U2）、狀態規則（U3）。
- **負責與交付**：
  - 優先級函式：16 種組合、待分級，並回傳缺值欄位清單（回應 User Stories 審查 R-06）。
  - 期限函式：四級天數、跨月、跨年、閏年；非法日期時回傳錯誤結果「發現日期不是有效的日期」。
  - 表格式測試：16 列，再加上 `vision.md` §5 必測清單中的優先級案例。
- **檢查點**（Q2）：這是這份工作的第一個 Unit。
  - 驗證指令：`npm test && npx tsc --noEmit`。
  - 彥志同意時，讓骨架列表頁實際呼叫 `PriorityRules` 顯示優先級，由你開頁面確認。列表頁的改動屬於彥志的檔案，由彥志修改，或經他同意後改。
  - 彥志不同意接畫面時，只以測試驗證。
  - 你確認後，才開始 U2、U3。
- **實作注意**：
  - 純函式，不讀時鐘、不存取資料庫、不呼叫網路（ADR-003）。
  - 不依漏洞來源分支（NFR7）。
  - 不用 `any`。
- **複雜度**：M。表格與日期邊界多，邏輯本身單純。

## U2 u2-overdue（Issue #7）

- **說明**：依期限、狀態與呼叫端傳入的「今天」判斷是否逾期。
- **邊界**：
  - 包含：逾期函式。
  - 不包含：期限計算（直接使用 U1 的函式）。
- **負責與交付**：
  - 逾期函式：期限當天不算逾期；「已關閉」「接受風險」與待分級都不算逾期。
  - 「今天」或期限不合法時的處理（回應 User Stories 審查 R-04、Domain Design 審查前的 F1），在 Functional Design 定案。
  - 測試：P1 在 D+3 不逾期、D+4 逾期，以及上述排除情況。
- **實作注意**：「今天」一律由參數傳入；和 U1 一樣是純函式。
- **複雜度**：S。

## U3 u3-status-rules（Issue #8）

- **說明**：驗證狀態變更，產生狀態變更紀錄的內容，並提供「目前允許的下一步」清單。
- **邊界**：
  - 包含：轉換表、拒絕判斷順序、同步固定理由、允許的下一步清單、紀錄內容。
  - 不包含：寫入資料庫（VulnData）、畫面與同步流程（VulnWeb、GitHubSync）。
- **負責與交付**：
  - 驗證函式：主線 FR3.1 六列轉換、A24 判斷順序、只有空白視為未填、P1 與待分級不能接受風險。
  - 同步來源：理由固定為「關聯 Issue 已由合併的 PR 關閉」。同步要把已是「已修復」「已關閉」「接受風險」的漏洞改成「已修復」時，回傳一般拒絕（ADR-004）。
  - 允許的下一步清單：依狀態、變更來源與優先級決定（ADR-005）。
  - 紀錄內容：依 `StatusChange` 形狀產生，日期為傳入的今天。
  - 測試：轉換表每一列至少一個，再加上補充的拒絕情況。
- **實作注意**：
  - 只呼叫 U1 的優先級函式取得優先級、待分級與缺值欄位。
  - 以下細節在 Functional Design 定案（Domain Design 審查 R-02、R-03）：同步來源的其他目標狀態怎麼處理、待分級又缺理由時是否兩個原因一起回報、清單是否附上不可選的原因。
- **複雜度**：L。條件與拒絕組合最多。
