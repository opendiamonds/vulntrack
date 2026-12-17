# U1 u1-priority-rules 的安全設計（NFR Design）

> 來源：`nfr-requirements/security-requirements.md`（NFR1.1～NFR8.3、§3）、`nfr-requirements/tech-stack-decisions.md`、`functional-design/functional-spec.md`（W1～W5、§3）、`functional-design/rules.md`（BR1.6、BR2.4、BR3.1、BR3.2、BR4.1）、`inception/contract-design/contract-summary.md`（契約擁有權規則）、`nfr-design-questions.md` Q1。
>
> U1 是只在本機、同一個程式內被呼叫的純函式規則模組（library）。沒有入口、網路、儲存與憑證，所以身分驗證、授權、加密、安全標頭、CSRF 都不適用（見 `security-requirements.md` §1）。效能、擴充、可靠度與監控的設計對 library 不適用，本階段不產出那些文件。

## 1. 設計總覽

| 關注點 | 設計 | 對應需求 |
|--------|------|----------|
| 輸入驗證 | 「先驗證、後計算」：`computeDueDate` 第一步呼叫 `isIsoDate`，不合法就回傳 `invalid_date`，合法才呼叫 `addDays` | NFR2.2、BR2.4 |
| 錯誤不外洩 | 失敗結果只有 `ok`、`reason`、`fields` 三個鍵，值都是固定代碼 | NFR2.3、BR3.1 |
| 代碼與訊息分離 | 中文訊息只在 `src/triage/triageMessages.ts`，以 `Record<TriageReason, string>` 對照 | NFR8.1 |
| 不寫 log | U1 的檔案不呼叫 `console`、不引入任何 logger；由程式審查與 PR 檢查清單把守，不改共用 ESLint 設定（Q1） | NFR2.3 |
| 來源中立 | 規則函式的參數只有分級欄位與日期，型別上拿不到 `source` | NFR7.1、BR3.2 |
| 型別安全 | 不用 `any`；用字面值聯集與 `satisfies` 讓編譯器檢查對照表完整 | NFR2.1、NFR8.3 |
| 可測試性 | 純函式：不讀時鐘、不碰資料庫與網路，測試直接呼叫 | NFR1.1、NFR1.2 |
| 共用介面變更 | 主路徑與替代路徑兩種做法，各有驗收條件（§4） | NFR1.3、§3 |

## 2. 輸入驗證：先驗證、後計算

`addDays` 遇到不合法日期會丟出 `RangeError`；U1 不讓這個例外跑出規則模組。

```ts
// 示意，非完整實作
function computeDueDate(input: DueDateInput): Result<IsoDate | null, TriageReason> {
  if (!isIsoDate(input.discoveredOn)) {
    return fail("invalid_date", { discoveredOn: "invalid_date" });
  }
  if (input.priority === null) return ok(null); // 待分級沒有期限（BR2.5）
  return ok(addDays(input.discoveredOn, dueDays[input.priority]));
}
```

- 驗證放在函式第一行，所以「待分級」加「非法日期」也回傳 `invalid_date`（先檢查資料正確，再看是否待分級）。
- `isIsoDate` 同時擋掉格式錯誤（`2026/12/01`）與不存在的日期（`2026-02-30`）。
- `VulnRegistry` 寫入前已先驗證日期（W4 第 1 步）；U1 的檢查是第二道防線，兩道各自成立，不互相依賴。

## 3. 錯誤結果與訊息

- 新增 `TriageReason = "invalid_date"` 到 `src/contracts/result.ts`，只新增，不改既有代碼（`security-requirements.md` §3）。
- 失敗結果的 `fields` 只放欄位識別字對代碼（`{ discoveredOn: "invalid_date" }`），不放使用者輸入的字串；這讓錯誤結果可以安全地出現在畫面或測試快照裡。
- `triageMessages.ts` 以 `satisfies Record<TriageReason, string>` 宣告，之後新增代碼卻漏寫訊息時 `tsc` 會失敗。
- 缺值欄位的中文名稱（嚴重度、是否對外曝露、是否已有公開攻擊程式）也放在 `triageMessages.ts`，以 `Record<TriageField, string>` 對照；列表頁只依代碼取字，不比對中文。
- 中文訊息由 Hono JSX 輸出，JSX 會跳脫文字，訊息本身也是常數，沒有注入風險。

## 4. 共用介面變更的兩條路徑

開工前先問彥志是否同意 U1 的 PR 修改 `VulnRegistry` 與列表頁（Functional Design Q8、Q6）。

| 項目 | 主路徑（彥志同意） | 替代路徑（彥志不同意，NFR Requirements Q2） |
|------|------------------|------------------------------------------|
| `computeDueDate` | 改成回傳 `Result<IsoDate \| null, TriageReason>` | 簽名不變（回傳 `IsoDate \| null`） |
| 新函式 | — | `tryComputeDueDate` 回傳 `Result`；`computeDueDate` 改為呼叫它，收到 `invalid_date` 時 `throw new RangeError(...)`，保留原本遇非法日期丟 `RangeError` 的行為 |
| `VulnRegistry` | 同一個 PR 改呼叫方式；收到 `invalid_date` 時以既有的 `invalid_format` 欄位錯誤回應 | 不改 |
| 列表頁 | 待分級列顯示「缺：嚴重度、是否對外曝露」 | 不改 |
| 既有測試第 77 行（預期 `RangeError`） | 改成預期 `{ ok: false, reason: "invalid_date" }` | 保留；另加 `tryComputeDueDate` 的測試 |
| 驗收條件 | `npm run check` 全過；16 列表格測試、閏年、跨月、跨年、非法日期、待分級、「待分級加非法日期回傳 `invalid_date`」都通過；`app.request()` 測試確認列表頁的「缺：…」文字；`VulnRegistry` 既有測試全綠；PR 標出由彥志審閱 | `npm run check` 全過；同樣的規則測試（含「待分級加非法日期回傳 `invalid_date`」）改對 `tryComputeDueDate` 執行；缺值欄位清單以單元測試驗證；既有測試一行不改且全綠 |

兩條路徑都不改 `src/contracts/domain.ts` 的既有列舉。

## 5. 審查檢查清單（PR 說明附上）

- [ ] `src/triage/` 沒有 `console.`、沒有引入 logger（Q1）。
- [ ] 失敗結果只有 `ok`、`reason`、`fields`，沒有回傳輸入原文。
- [ ] 規則函式的參數不含 `source`。
- [ ] 沒有 `any`；`triageMessages.ts` 用 `satisfies` 檢查完整。
- [ ] `src/contracts/` 只新增型別，沒有改既有值。
- [ ] 走主路徑時，PR 標出彥志為 `VulnRegistry` 與列表頁的審閱者。
