# U2 u2-overdue 的安全設計（NFR Design）

> 來源：`nfr-requirements/security-requirements.md`（NFR1.1～NFR8.1）、`nfr-requirements/tech-stack-decisions.md`、`functional-design/functional-spec.md`（W6、W7、§4）、`functional-design/rules.md`（BR5.1～BR5.6）、`construction/u1-priority-rules/nfr-design/security-design.md`（沿用 U1 NFR Design Q1：不寫 log 靠審查清單）。
>
> U2 是純函式（library），身分驗證、授權、加密、安全標頭都不適用；效能、擴充、可靠度、監控的設計對 library 不適用，本階段只產出安全設計與邏輯元件。

## 1. 設計總覽

| 關注點 | 設計 | 對應需求 |
|--------|------|----------|
| 輸入驗證 | 「先驗證、後比較」：`today` 與非 `null` 的 `dueDate` 先用 `isIsoDate` 檢查，再呼叫 `compareDates` | NFR2.2、BR5.6 |
| 錯誤訊息 | `RangeError` 訊息只用英文欄位名稱（`invalid today`、`invalid dueDate`），不含輸入原文 | NFR2.2、NFR2.3 |
| 不寫 log | `isOverdue` 不呼叫 `console`、不引入 logger；由審查清單把守（沿用 U1 Q1） | NFR2.3 |
| 來源中立 | `OverdueInput` 只有 `dueDate`、`status`、`today`，型別上拿不到 `source` | NFR7.1 |
| 型別安全 | 不用 `any`；狀態用 `VulnStatus` 字面值聯集；排除狀態寫成 `ReadonlySet<VulnStatus>` | NFR2.1、NFR8.1 |
| 可測試性 | 純函式，`today` 由參數傳入；測試直接呼叫，不建資料庫 | NFR1.1、NFR1.2 |
| 介面變更 | `TriageRules` 只新增 `isOverdue`，U1 的方法不動 | NFR1.3 |

## 2. 先驗證、後比較

```ts
// 示意，非完整實作
const notOverdueStatuses: ReadonlySet<VulnStatus> = new Set(["closed", "risk_accepted"]);

function isOverdue({ dueDate, status, today }: OverdueInput): boolean {
  if (!isIsoDate(today)) throw new RangeError("invalid today");
  if (dueDate === null) return false; // BR5.1
  if (!isIsoDate(dueDate)) throw new RangeError("invalid dueDate");
  if (notOverdueStatuses.has(status)) return false; // BR5.2
  return compareDates(today, dueDate) > 0; // BR5.3：期限當天不算
}
```

- `today` 第一個檢查，待分級時傳入不合法的 `today` 也會丟錯，呼叫端的錯誤不會被藏起來。
- 不依賴 `compareDates` 內部的錯誤，訊息由 `isOverdue` 自己決定（Functional Design §4）。

## 3. 已知後果

列表或總覽逐列呼叫時，一筆不合法的期限會讓整頁回 500。這是 Functional Design Q1 的取捨；期限只由 U1 算出且經過日期檢查，正常不會發生。U2 不加 try/catch 或降級處理。

## 4. 驗收條件

- `npm run check` 全過（`npm test`、`npx tsc --noEmit`、Prettier、ESLint）。
- 測試涵蓋：AC2.4.1（D+3 不逾期、D+4 逾期）、AC2.4.2、AC2.4.3、AC2.4.4；`new`、`in_progress`、`fixed` 已過期限 → `true`；今天早於期限 → `false`；跨月、跨年、閏年；不合法 `today`、`dueDate` 各丟出 `RangeError` 且訊息不含輸入原文；`dueDate` 為 `null` 加不合法 `today` 仍丟出；狀態為已關閉或接受風險、但 `dueDate` 不合法時也丟出（先驗日期、後看狀態）；不同來源的漏洞結果相同；與 U1 串接（`computeDueDate` 的結果餵給 `isOverdue`）。
- U1 的既有測試全部保持通過。

## 5. 審查檢查清單（PR 說明附上）

- [ ] `isOverdue` 沒有 `console.`、沒有 logger。
- [ ] `RangeError` 訊息只有欄位名稱。
- [ ] `OverdueInput` 不含 `source`。
- [ ] 沒有 `any`；`src/contracts/` 只新增。
- [ ] `src/contracts/triage.ts` 檔頭「isOverdue 由 U5 新增」改標為本工作 U2 實作。
- [ ] PR 說明提醒之後的呼叫端（主線 U4、U8、U5）不要吞掉 `isOverdue` 的 `RangeError`（§3 已知後果）。
