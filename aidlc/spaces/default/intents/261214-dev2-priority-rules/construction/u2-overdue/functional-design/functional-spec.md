# U2 u2-overdue 的功能規格（Functional Design）

> 來源：`inception/requirements-analysis/requirements.md`（FR2.3、NFR1、NFR2、NFR7）、`inception/user-stories/stories.md`（US2.4、AC2.4.1～AC2.4.4、US2.5、AC2.5.1）、`inception/units-generation/unit-of-work.md`（U2）、`inception/domain-design/components.md`（PriorityRules）、`inception/contract-design/contract-summary.md`、主線契約 C5、`rules.md`（BR5.1～BR5.6）、`entities.md`、`functional-design-questions.md` Q1。

## 1. 範圍

- 包含：逾期判斷函式 `isOverdue` 與它的測試。
- 不包含：期限計算（直接使用 U1 的 `computeDueDate`）、列表頁的逾期標籤與篩選（主線 U4、U5）、總覽頁（Issue #10）。

## 2. 介面

沿用 U1 的做法（U1 Functional Design Q4），放在 `main` 既有的模組：

- `src/contracts/triage.ts`：新增 `OverdueInput { dueDate: IsoDate | null; status: VulnStatus; today: IsoDate }`，並在 `TriageRules` 介面加上 `isOverdue(input: OverdueInput): boolean`。簽名與主線契約 C5 相同。檔頭「isOverdue 由 U5 新增」改為標明由本工作 U2 實作。
- `src/triage/triageRules.ts`：新增 `isOverdue`，並放進 `triageRules` 物件。

## 3. 流程

### W6 判斷是否逾期（US2.4、AC2.4.1～AC2.4.4）

1. 呼叫端傳入 `dueDate`、`status`、`today`。
2. `today` 不合法 → 丟出 `RangeError`（BR5.6）。
3. `dueDate` 為 `null` → `false`（BR5.1）。
4. `dueDate` 不合法 → 丟出 `RangeError`（BR5.6）。
5. 狀態為已關閉或接受風險 → `false`（BR5.2）。
6. `today` 晚於 `dueDate` → `true`；否則（含期限當天）→ `false`（BR5.3、BR5.4）。

```mermaid
flowchart TD
  A["輸入 dueDate、status、today"] --> B{"today 合法?"}
  B -- 否 --> X["丟出 RangeError"]
  B -- 是 --> C{"dueDate 為 null?"}
  C -- 是 --> F["false"]
  C -- 否 --> D{"dueDate 合法?"}
  D -- 否 --> X
  D -- 是 --> E{"closed 或 risk_accepted?"}
  E -- 是 --> F
  E -- 否 --> G{"today 晚於 dueDate?"}
  G -- 是 --> T["true"]
  G -- 否 --> F
```

文字版：先檢查 today；待分級為 false；再檢查 dueDate；已關閉、接受風險為 false；其餘 today 晚於 dueDate 才是 true。

### W7 呼叫端取得一致的結果（US2.5、AC2.5.1）

依主線契約 C5，只有列表篩選（主線 U4）、總覽（主線 U8）與逾期標籤（主線 U5 的 OverdueTag）呼叫 `isOverdue`，並傳入同一個 Clock 給的 `today`；同一組輸入一定得到同一個結果。表單與同步只用 U1 的優先級與期限，不呼叫 `isOverdue`。

## 4. 錯誤處理

| 情況 | 結果 | 理由 |
|------|------|------|
| `today` 不合法（例如 `2026-02-30`、`2026/12/01`） | 丟出 `RangeError` | 程式錯誤，不是使用者輸入（Q1） |
| `dueDate` 不合法 | 丟出 `RangeError` | 資料庫中的期限由 U1 算出，不合法代表程式或資料有錯（Q1） |
| 待分級、已關閉、接受風險 | `false` | 不是錯誤（BR5.1、BR5.2） |

錯誤訊息只寫欄位名稱（`today`、`dueDate`），不帶輸入原文，也不寫 log。`compareDates` 自己丟出的錯誤沒有欄位名稱，所以 `isOverdue` 先用 `isIsoDate` 各自檢查 `today` 與 `dueDate`，由自己丟出帶欄位名稱的 `RangeError`，不依賴 `compareDates` 的錯誤。

**已知後果（Q1 的取捨）**：列表或總覽逐列呼叫 `isOverdue` 時，資料庫裡只要有一筆不合法的期限，整頁都會回 500，而不是只有那一列不顯示逾期。這是選擇「程式錯誤要大聲失敗」的代價：期限只由 U1 算出並經過日期檢查，正常情況不會出現不合法值；萬一出現，錯誤會立刻被看見，而不是被靜默當成不逾期。

## 5. 測試要點

- AC2.4.1：P1 發現日 `2026-12-01`、期限 `2026-12-04`：今天 `2026-12-04` → `false`；`2026-12-05` → `true`。
- AC2.4.2、AC2.4.3：已過期限，狀態 `closed`、`risk_accepted` → `false`。
- AC2.4.4：`dueDate` 為 `null` → `false`。
- 已過期限，狀態 `new`、`in_progress`、`fixed` → `true`；今天早於期限 → `false`。
- 跨月、跨年、閏年（期限 `2028-02-29`：今天 `2028-03-01` → `true`）。
- 不合法的 `today`、`dueDate` 各丟出 `RangeError`；待分級加不合法 `today` 也丟出。
- AC2.5.1：同一組輸入呼叫兩次結果相同；與 U1 串接：`computeDueDate` 的結果直接餵給 `isOverdue`。
