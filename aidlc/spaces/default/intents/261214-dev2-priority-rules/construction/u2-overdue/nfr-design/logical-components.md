# U2 u2-overdue 的邏輯元件（NFR Design）

> 來源：`nfr-requirements/tech-stack-decisions.md`、`nfr-requirements/security-requirements.md`、`functional-design/functional-spec.md`（§2、W7）、`security-design.md`、主線契約 C5。
>
> U2 不部署、沒有獨立的服務；下表的元件是同一個 Node.js 程式裡的模組。

## 1. 元件清單

| 元件 | 檔案 | 擁有者 | U2 的變更 |
|------|------|--------|-----------|
| TriageRules | `src/triage/triageRules.ts` | 彥煒（Dev 2） | 新增 `isOverdue`，放進 `triageRules` 物件 |
| Triage 契約 | `src/contracts/triage.ts` | 彥煒 | 新增 `OverdueInput`，`TriageRules` 介面加 `isOverdue`；檔頭改標由本工作 U2 實作 |
| 日期工具 | `src/dates.ts` | 彥志 | 不改，只使用 `isIsoDate`、`compareDates` |
| 領域型別 | `src/contracts/domain.ts` | 彥志 | 不改，只使用 `VulnStatus`、`IsoDate` |

## 2. 相依方向

```mermaid
flowchart LR
  Callers["列表篩選、總覽、逾期標籤（主線 U4、U8、U5）"] --> Rules["TriageRules.isOverdue"]
  Rules --> Dates["dates.ts"]
  Rules --> Contracts["contracts: triage.ts, domain.ts"]
```

文字版：未來的呼叫端（主線 U4、U8、U5）依賴 `isOverdue`；`isOverdue` 只依賴 `dates.ts` 與 `src/contracts/`。U2 本身不接任何呼叫端，也不改畫面。

## 3. 失敗範圍

| 失敗情況 | 影響範圍 | 隔離方式 |
|----------|----------|----------|
| 待分級、已關閉、接受風險 | 該筆不顯示逾期 | 正常結果 `false` |
| 不合法的 `today` | 呼叫的整個請求 | 丟出 `RangeError`；`today` 來自 Clock，正常不會發生 |
| 不合法的 `dueDate` | 逐列呼叫時整頁 500 | 已知後果（Q1）；期限只由 U1 算出 |
| 規則 bug | 所有逾期判斷 | 表格式邊界測試在合併前擋下 |

## 4. 共用資源

- `src/contracts/triage.ts`：U1、U2 共用，U2 只新增；若 U1 的 PR 尚未合併，U2 的 PR 以堆疊 PR 開在 U1 的分支上（team.md Q3）。
- 沒有共用的資料庫、檔案或程序狀態。
