# U2 u2-overdue 的業務規則（Functional Design）

> 來源：`inception/requirements-analysis/requirements.md`（FR2.3）、`inception/user-stories/stories.md`（US2.4、AC2.4.1～AC2.4.4、AC2.5.1）、`vision.md` §5、主線契約 C5、`src/contracts/result.ts` 的錯誤約定、`functional-design-questions.md` Q1。

| ID | 規則 | 來源 |
|----|------|------|
| BR5.1 | `dueDate` 為 `null`（待分級）時不逾期。 | FR2.3、AC2.4.4 |
| BR5.2 | 狀態為 `closed`（已關閉）或 `risk_accepted`（接受風險）時不逾期，不論期限。 | FR2.3、AC2.4.2、AC2.4.3 |
| BR5.3 | 其餘狀態（`new`、`in_progress`、`fixed`）在 `today` 晚於 `dueDate` 時逾期；期限當天不算逾期。例：P1 發現日 D，期限 D+3；今天 D+3 不逾期、D+4 逾期。 | FR2.3、AC2.4.1、vision §5 |
| BR5.4 | 比較以日曆日為單位（`src/dates.ts` 的 `compareDates`），跨月、跨年、閏年都正確。 | FR2.3、U1 日期計算規則 |
| BR5.5 | `today` 一律由參數傳入，規則不讀系統時鐘；不依漏洞來源分支；同一組輸入一定得到同一個結果。 | AC2.5.1、NFR1、NFR7 |
| BR5.6 | `today` 或 `dueDate`（非 `null` 時）不是合法日期時，視為程式錯誤，丟出 `RangeError`，不回傳 `true`／`false`。兩者都由程式產生，不是使用者輸入（Q1）。 | Q1、`src/contracts/result.ts`（只有程式錯誤才 throw） |

## 判斷順序

1. 檢查 `today` 合法（BR5.6）。
2. `dueDate === null` → `false`（BR5.1）。
3. 檢查 `dueDate` 合法（BR5.6）。
4. 狀態是 `closed` 或 `risk_accepted` → `false`（BR5.2）。
5. `compareDates(today, dueDate) > 0` → `true`，否則 `false`（BR5.3、BR5.4）。

`today` 先檢查，所以即使是待分級，傳入不合法的 `today` 也會丟錯，呼叫端的錯誤不會被藏起來。
