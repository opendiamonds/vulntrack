# U2 u2-overdue 程式產生摘要（Issue #7）

> 依據：`code-generation-plan.md` Step 1～5、`functional-design/`（W6、W7、BR5.1～BR5.6、判斷順序）、`nfr-requirements/security-requirements.md`（NFR1.1～NFR8.1）、`nfr-design/security-design.md`（§2～§5）。
> 方法：test-after：先實作規則層，再寫並執行該層測試。程式寫在目前的工作目錄（分支 `unit/priority-rules`，疊在 U1 尚未提交的變更上）。未提交、未 push、未切換分支。

## 變更的檔案

| 檔案 | 變更 | 對應 |
|------|------|------|
| `src/contracts/triage.ts` | 只新增：匯入 `VulnStatus`；新增 `OverdueInput { dueDate, status, today }`（不含 `source`）；`TriageRules` 加 `isOverdue(input): boolean`；檔頭改標「由 261214-dev2-priority-rules U2 實作」 | US2.4、NFR2.1、NFR7.1、NFR8.1 |
| `src/triage/triageRules.ts` | 新增 `notOverdueStatuses`（`ReadonlySet<VulnStatus>`）與 `isOverdue`；`triageRules` 物件加入 `isOverdue`；檔頭補 FR2.3、BR5.1～BR5.6 | BR5.1～BR5.6、NFR2.2、NFR2.3 |
| `test/triage/isOverdue.test.ts`（新檔） | 30 個測試：AC2.4.1～AC2.4.4、各狀態、期限當天、今天早於期限、跨月、跨年、閏年、不合法日期、來源中立、一致性、與 U1 `computeDueDate` 串接 | AC2.4.1～AC2.4.4、AC2.5.1～AC2.5.3、NFR1.1、NFR1.2 |

不新增資料表、欄位、套件或畫面；U1 的方法未改動。

## 主要決定

- 判斷順序照 `rules.md`：先驗 `today` → `dueDate === null` 回 `false` → 驗 `dueDate` → 排除狀態 → `compareDates(today, dueDate) > 0`。所以待分級加不合法的 `today`、以及已關閉／接受風險加不合法的 `dueDate` 都會丟錯。
- `RangeError` 訊息固定為 `invalid today`、`invalid dueDate`，由 `isOverdue` 自己決定，不依賴 `compareDates` 內部的中文錯誤訊息。
- `notOverdueStatuses` 以具名匯出，方便之後的篩選（主線 U5）共用同一份排除清單；目前沒有其他呼叫端。

## 測試結果

| 指令 | 結果 |
|------|------|
| `npx vitest run test/triage/triageRules.test.ts`（Step 1 基準，改動前） | 1 檔、43 個通過 |
| `npx vitest run test/triage/isOverdue.test.ts` | 1 檔、30 個通過 |
| `npx vitest run test/triage`（Step 4） | 3 檔、78 個通過 |
| `npm run check`（tsc、ESLint、Prettier、`npm test`） | 第一次 Prettier 指出 `test/triage/isOverdue.test.ts` 格式；以 `npx prettier --write` 修正後全部通過：19 檔、316 個測試通過 |

`grep` 檢查 `src/triage/` 沒有 `console.` 與 `any`。

## PR 說明草稿

```markdown
## 逾期判斷規則（U2）

Closes #7

- 新增純函式 `isOverdue({ dueDate, status, today }): boolean`（主線契約 C5）。
- 今天晚於期限且狀態不是已關閉／接受風險時逾期；期限當天不算；待分級（`dueDate` 為 `null`）不逾期。
- `today` 或非 `null` 的 `dueDate` 不合法時丟出 `RangeError`（`invalid today`／`invalid dueDate`），不回傳 true/false。
- 新增 `test/triage/isOverdue.test.ts`（30 個測試）；U1 既有測試不變。

### 審查檢查清單

- [ ] `isOverdue` 沒有 `console.`、沒有 logger。
- [ ] `RangeError` 訊息只有欄位名稱。
- [ ] `OverdueInput` 不含 `source`。
- [ ] 沒有 `any`；`src/contracts/` 只新增。
- [ ] `src/contracts/triage.ts` 檔頭「isOverdue 由 U5 新增」已改標為本工作 U2 實作。
- [ ] 之後的呼叫端（主線 U4、U8、U5）不要吞掉 `isOverdue` 的 `RangeError`：一筆不合法的期限會讓整頁回 500，這是 Functional Design Q1 的取捨，錯誤應該被看見而不是被藏起來。

### 本機檢查

- `npm run check` 全部通過（19 檔、316 個測試）。
```
