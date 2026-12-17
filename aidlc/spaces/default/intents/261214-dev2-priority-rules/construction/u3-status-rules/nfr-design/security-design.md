# U3 u3-status-rules 的安全設計（NFR Design）

> 來源：`nfr-requirements/security-requirements.md`（NFR1.1～NFR8.2）、`nfr-requirements/tech-stack-decisions.md`、`functional-design/functional-spec.md`（W8～W10、§7）、`inception/contract-design/contract-summary.md`（錯誤處理約定，名稱改以主線 C6 為準）、主線契約 C2、C6。
>
> U3 是純函式（library），身分驗證、授權、加密、安全標頭都不適用；效能、擴充、可靠度、監控對 library 不適用，這一步只產出安全設計與邏輯元件。沒有需要問你的新決定。

## 1. 設計總覽

| 關注點 | 設計 | 對應需求 |
|--------|------|----------|
| 單一規則來源 | 人的轉換表是一個常數 `personTransitions: Readonly<Record<VulnStatus, readonly VulnStatus[]>>`，共 7 組 (current → target)；`checkTransition` 與 `listAllowedTargets` 都只讀它 | NFR1.3、BR8.1 |
| 輸入驗證 | 必填文字以 `isBlank(text) = text === null \|\| text.trim() === ""` 判斷；`trim()` 涵蓋空格、Tab、換行、全形空白 U+3000 | NFR2.1、BR6.6 |
| 錯誤資訊 | 拒絕結果只有代碼、`reasons`、`fields`（欄位名 → 代碼），不帶理由或複測方式的內容 | NFR2.4 |
| 不寫 log | `src/status/` 不呼叫 `console`、不引入 logger；由審查清單把守（沿用 U1、U2） | NFR2.4 |
| 來源中立 | `TransitionInput` 不含 `source` | NFR7.1 |
| 型別安全 | 不用 `any`；狀態、原因用字面值聯集；訊息表 `satisfies Record<StatusWorkflowReason, string>` | NFR2.1、NFR8.1 |
| 可測試性 | 純函式，沒有時鐘、資料庫或網路 | NFR1.1 |

## 2. `result.ts` 的變更（開 PR 前先告知彥志）

全部都是新增，既有呼叫端不需修改（NFR2.2）：

1. `StatusWorkflowReason` 新增 `"status_unchanged"`。
2. `Result` 失敗分支新增可選欄位：`{ ok: false; reason: R; reasons?: R[]; fields?: Record<string, R> }`。
3. 新增一個輔助函式，不改 `fail()` 既有的兩個參數：

```ts
// 示意，非完整實作
export function failAll<R>(reasons: [R, ...R[]], fields?: Record<string, R>) {
  const [reason] = reasons;
  return fields === undefined ? { ok: false as const, reason, reasons }
                              : { ok: false as const, reason, reasons, fields };
}
```

- 非空陣列型別 `[R, ...R[]]` 保證 `reason === reasons[0]`，而且至少一項。
- 成功時沿用 `ok(undefined)`。

## 3. 檢查流程（W8 的落地方式）

- 第 1～4 步（已關閉、沒有改變、同步、不在表內）一遇到就回傳 `failAll([code])`，只有一個原因（BR7.1～BR7.3）。
- 第 5 步先收集到 `reasons` 陣列與 `fields` 物件，最後一次回傳（BR7.4）。順序固定：`p1_cannot_accept_risk`／`untriaged_cannot_accept_risk` 在前，`reason_required`／`retest_method_required` 在後。
- `priority` 是判斷依據；只有 `priority === null` 且有傳 `triage` 時，才用 U1 的 `missingTriageFields(triage)` 標欄位（NFR2.3）。

## 4. 已知限制

- `trim()` 不處理零寬空白（U+200B）等格式字元，只含這類字元的理由會被當成有填。需求 BR6.6 列的字元（空格、換行、全形空白）都已涵蓋；表單路由可以另外用 zod 擋下，U3 不額外處理。
- 紀錄內容由寫入端產生（Functional Design Q4 B、Q8 A）。U3 只能保證判斷一致和理由常數一致，紀錄的完整性要靠主線 U6 與金泓同步回寫的測試。

## 5. 驗收條件

- `npm run check` 全過（`npm test`、`npx tsc --noEmit`、Prettier、ESLint）。
- 測試涵蓋：7 組人的轉換各一個允許案例；同步 2 組允許案例；functional-spec §8 的拒絕情況；`reason === reasons[0]`；清單與驗證一致的組合測試（5 狀態 × P1／P3／待分級）；只含空白（含全形空白、換行）視為未填；`priority` 為 `null` 但 `triage` 完整時不標分級欄位；訊息表涵蓋每個代碼；結果不含輸入文字。
- 既有測試全部保持通過，不需修改。

## 6. 審查檢查清單（PR 說明附上）

- [ ] `src/status/` 沒有 `console.`、沒有 logger。
- [ ] 拒絕結果不含輸入文字。
- [ ] `TransitionInput` 不含 `source`。
- [ ] 沒有 `any`；`result.ts` 只新增（`status_unchanged`、`reasons?`、`failAll`），已告知彥志。
- [ ] PR 說明列出 functional-spec W10 的寫入端約定，請彥志（U6 狀態寫入）與金泓（同步回寫）照做。
