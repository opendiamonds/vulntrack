# U1 u1-priority-rules 的安全與品質需求（NFR Requirements）

> 來源：`inception/requirements-analysis/requirements.md`（NFR1、NFR2、NFR7、NFR8）、`inception/contract-design/contract-summary.md`（「錯誤、逾時與重試」、契約擁有權規則）、`construction/u1-priority-rules/functional-design/functional-spec.md`（W1～W5、§3 錯誤處理）、`construction/u1-priority-rules/functional-design/rules.md`（BR2.4、BR3.1、BR3.2、BR4.1）、`nfr-requirements-questions.md` Q1、Q2。
>
> U1 是只在本機執行的純函式規則模組，沒有登入、授權、網路或資料儲存，所以傳統的身分驗證、授權與加密需求不適用。這份文件記錄的是 U1 實際要守的安全與品質要求：輸入驗證、錯誤不外洩、不寫 log、型別與測試的品質關卡，以及共用介面變更的把關。

## 1. 威脅與範圍

| 項目 | 是否適用 | 理由 |
|------|----------|------|
| 身分驗證、授權 | 不適用 | 規則模組沒有入口；呼叫端是同一個程式內的 `VulnRegistry` 與列表頁 |
| 傳輸與儲存加密 | 不適用 | 不連網、不寫入任何儲存 |
| 輸入驗證 | 適用 | 發現日期可能是不合法的字串（BR2.4） |
| 錯誤資訊外洩 | 適用 | 錯誤只帶代碼與固定中文訊息，不回傳輸入內容 |
| 記錄（log） | 適用 | 團隊禁止在 log 寫入個資與 token；U1 不寫 log |
| 共用介面變更 | 適用 | 改 `computeDueDate` 簽名會影響彥志的 `VulnRegistry`（Functional Design Q8） |

## 2. 需求

| ID | 需求 | 驗收方式 | 來源 |
|----|------|----------|------|
| NFR1.1 | U1 的規則測試不需要資料庫、網路或 GitHub 就能執行，也不讀系統時鐘。 | `test/triage/` 的測試不建立資料庫、不注入 GitHub client 即通過 | NFR1、BR3.2 |
| NFR1.2 | FR2.1 的 16 列對照表每列一個表格式測試，另含閏年、跨月、跨年、非法日期與待分級的測試。 | `npm test` 全綠，16 列各有一個測試案例 | NFR1 |
| NFR1.3 | 既有測試配合介面變更調整後全部通過，包括原本預期 `computeDueDate` 丟出 `RangeError` 的測試。 | `npm test` 全綠 | NFR1 |
| NFR2.1 | U1 的程式與測試在 `npx tsc --noEmit` 下零錯誤，不使用 `any`。 | `npx tsc --noEmit`；ESLint 的 `no-explicit-any` 規則通過 | NFR2 |
| NFR2.2 | 非法發現日期在進入日期計算前先檢查（`src/dates.ts` 的 `isIsoDate`），回傳 `invalid_date` 失敗結果，不讓 `addDays` 丟出例外。 | 單元測試：`2026-02-30` 與 `2026/12/01` 都回傳 `{ ok: false, reason: invalid_date }`，且不丟例外 | NFR2、BR2.4 |
| NFR2.3 | 錯誤結果只包含原因代碼與欄位識別字，不回傳或記錄輸入的原始內容。 | 程式審查；測試確認失敗結果只有 `ok`、`reason`、`fields` | NFR2、BR3.1 |
| NFR7.1 | 規則不依漏洞來源分支；測試中用不同來源的漏洞呼叫，結果相同。 | 單元測試：同一組分級欄位，來源為 `manual`、`dependabot`、`aws_security_agent` 時結果一致 | NFR7、BR3.2 |
| NFR8.1 | 原因代碼對應的中文訊息集中在 U1 自己的 `src/triage/triageMessages.ts`，目前只有 `invalid_date` →「發現日期不是有效的日期」；呼叫端依代碼取訊息，不比對中文字串。 | 單元測試確認對照表的內容；程式審查確認沒有其他地方寫死同一段中文 | NFR8、BR3.1、Q1 |
| NFR8.2 | 列表頁顯示的缺值欄位名稱使用繁體中文：嚴重度、是否對外曝露、是否已有公開攻擊程式。 | `app.request()` 測試確認待分級列的文字 | NFR8、BR4.1 |
| NFR8.3 | 識別字英文 camelCase，型別 PascalCase。 | ESLint 與程式審查 | NFR8 |

## 3. 共用介面變更的把關

- 依 Functional Design Q8，`computeDueDate` 改成回傳結果物件，同一個 PR 更新 `VulnRegistry` 的呼叫；列表頁依 Q6 顯示缺值欄位。兩者都改到彥志的檔案，開工前先取得他同意，PR 說明標出由他審閱。[contract-summary.md 契約擁有權規則]
- 彥志不同意時（Q2）：
  - 保留 `computeDueDate` 原本的簽名（回傳 `IsoDate | null`），另加回傳結果物件的 `tryComputeDueDate`，非法日期回傳 `invalid_date`。
  - 列表頁不改；缺值欄位清單只以單元測試驗證，等 U3 或列表頁的擁有者需要時再接。
- 不論哪一種做法，`src/contracts/` 的既有型別都只新增，不改既有值（`src/contracts/domain.ts` 的列舉、`src/contracts/result.ts` 的既有代碼）。
