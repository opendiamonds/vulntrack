# U2 u2-overdue 的安全與品質需求（NFR Requirements）

> 來源：`inception/requirements-analysis/requirements.md`（NFR1、NFR2、NFR7、NFR8）、`construction/u2-overdue/functional-design/functional-spec.md`（W6、W7、§4）、`rules.md`（BR5.1～BR5.6）、`construction/u1-priority-rules/nfr-requirements/security-requirements.md`（沿用同一組要求）、主線契約 C5。
>
> U2 是純函式（library），沒有入口、網路、儲存或憑證；身分驗證、授權、加密不適用。本階段沒有需要問人的新決定：所有要求都由 U1 的 NFR 與 U2 的 Functional Design Q1 決定。

## 1. 威脅與範圍

| 項目 | 是否適用 | 理由 |
|------|----------|------|
| 身分驗證、授權、加密 | 不適用 | 同一程式內的純函式，不連網、不儲存 |
| 輸入驗證 | 適用 | `today`、`dueDate` 可能不合法（BR5.6） |
| 錯誤資訊外洩 | 適用 | `RangeError` 訊息只寫欄位名稱 |
| 記錄（log） | 適用 | 不寫 log（團隊規則） |
| 共用介面變更 | 適用 | 在 `TriageRules` 介面新增方法；只新增，不改 U1 的既有方法 |

## 2. 需求

| ID | 需求 | 驗收方式 | 來源 |
|----|------|----------|------|
| NFR1.1 | `isOverdue` 的測試不需要資料庫、網路或 GitHub，也不讀系統時鐘；`today` 一律由參數傳入。 | `test/triage/` 的逾期測試不建立資料庫即通過 | NFR1、BR5.5、AC2.5.2 |
| NFR1.2 | AC2.4.1～AC2.4.4 各至少一個測試，另含期限當天、跨月、跨年、閏年、`fixed` 狀態與不合法日期。 | `npm test` 全綠 | NFR1 |
| NFR1.3 | 既有測試全部保持通過（數量不設死；U1 完成時的基準是 286 個）。 | `npm test` 全綠 | NFR1 |
| NFR2.1 | 程式與測試在 `npx tsc --noEmit` 下零錯誤，不使用 `any`；狀態用 `VulnStatus` 字面值聯集。 | `npx tsc --noEmit`、ESLint | NFR2、AC2.5.5 |
| NFR2.2 | 不合法的 `today` 或 `dueDate` 先以 `isIsoDate` 檢查，丟出帶欄位名稱的 `RangeError`，不依賴 `compareDates` 的錯誤（Functional Design Q1、§4）。 | 單元測試：`2026-02-30`、`2026/12/01` 各自丟出，訊息含 `today` 或 `dueDate`；`dueDate` 為 `null` 且 `today` 不合法時也丟出。訊息為英文欄位名稱（程式錯誤，不顯示給使用者），例如 `invalid today` | NFR2、BR5.6 |
| NFR2.3 | `RangeError` 訊息不含輸入原文；`src/triage/` 不寫 log。 | 單元測試確認訊息不含輸入字串；程式審查 | NFR2、team.md Code Style |
| NFR7.1 | 規則不依漏洞來源分支：輸入型別不含 `source`。 | 由輸入型別保證：`OverdueInput` 不含 `source`，傳入多餘欄位在型別上不被使用；另以測試確認不同來源的漏洞取 `dueDate`、`status` 呼叫結果相同 | NFR7、AC2.5.3 |
| NFR8.1 | 識別字英文 camelCase，型別 PascalCase。 | ESLint、程式審查 | NFR8、AC2.5.5 |

## 3. 已知後果

列表或總覽逐列呼叫時，一筆不合法的期限會讓整頁回 500（Functional Design §4 已知後果）。正常情況期限只由 U1 算出且經過日期檢查，不會出現；U2 不另加防護。
