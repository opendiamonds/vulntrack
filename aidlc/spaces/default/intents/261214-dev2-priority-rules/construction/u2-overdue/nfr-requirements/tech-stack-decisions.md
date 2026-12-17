# U2 u2-overdue 的技術選擇（NFR Requirements）

> 來源：`construction/u1-priority-rules/nfr-requirements/tech-stack-decisions.md`、`construction/u2-overdue/functional-design/functional-spec.md` §2、團隊實務（`team.md`）、專案規則（`project.md`）。
>
> 技術棧由團隊固定，U2 沿用 U1 的選擇，不新增套件。

| 項目 | 選擇 | 理由 | 來源 |
|------|------|------|------|
| 程式位置 | `src/triage/triageRules.ts`（`isOverdue`）、`src/contracts/triage.ts`（`OverdueInput` 與介面） | 與 U1 同模組；主線契約 C5 把 `isOverdue` 放在 `TriageRules` | functional-spec.md §2 |
| 日期比較 | 既有 `src/dates.ts` 的 `isIsoDate`、`compareDates` | 已是 UTC 日曆日比較，跨月、跨年、閏年正確 | rules.md BR5.4 |
| 錯誤處理 | 丟出 `RangeError`（程式錯誤） | 輸入由程式產生；與 `addDays` 一致（Functional Design Q1） | rules.md BR5.6 |
| 語言與型別 | TypeScript strict、`noUncheckedIndexedAccess` | 團隊固定 | project.md Mandated |
| 測試 | Vitest 表格式測試（`it.each`），放在 `test/triage/` | 團隊固定；與 U1 同一套測試風格 | team.md Testing Posture |
| 品質關卡 | `npm run check` | 開 PR 前在本機執行 | team.md Way of Working |

## 不採用

- 日期套件：`src/dates.ts` 已足夠。
- 回傳 `Result`：與主線契約 C5 的 `boolean` 不同，Functional Design Q1 已決定不採用。
