# NFR Design 問題：U1 u1-priority-rules（Issue #6）

## 評估

- U1 是純函式的規則模組（library）：沒有網路、資料儲存或長時間執行的工作，效能、擴充、可靠度與監控的設計不適用；這個階段只產出安全設計（security-design）與邏輯元件（logical-components）。
- 錯誤訊息的位置（`src/triage/triageMessages.ts`）、彥志不同意時的替代做法（`tryComputeDueDate`）都已在 NFR Requirements 決定，不再重問。
- NFR Requirements 審查留下一個建議：NFR2.3「不寫 log」目前只靠程式審查。下面這題決定要不要用工具把守。

## Q1. [架構師] 「U1 不寫 log」要怎麼把守？

背景：團隊禁止在 log 寫入個資、token 或完整程式碼片段；U1 的規則函式完全不需要寫 log。目前只能靠審查者看程式碼發現。`eslint.config` 是全專案共用的設定檔。

A. 只靠程式審查與 PR 檢查清單，不改 ESLint 設定（不動共用檔）。
B. 在 `eslint.config` 只對 `src/triage/**` 開啟 `no-console: error`，讓 `npm run check` 自動擋下；改共用設定檔前先在 PR 說明告知團隊。
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- U1 是純函式規則模組：效能、擴充、可靠度、監控的設計不適用，只產出安全設計與邏輯元件。
- 安全設計：發現日期先用 `isIsoDate` 檢查再進 `addDays`；失敗結果只帶 `ok`、`reason`、`fields`，不回傳輸入原文；中文訊息集中在 `src/triage/triageMessages.ts`；規則不依漏洞來源分支。
- 「不寫 log」靠程式審查與 PR 檢查清單把守，不改共用的 ESLint 設定（Q1）。
- 邏輯元件：`src/triage/triageRules.ts`（`computePriority`、缺值欄位清單、`computeDueDate`）、`src/triage/triageMessages.ts`、`src/contracts/result.ts` 新增的 `TriageReason`；呼叫端是彥志的 `VulnRegistry` 與列表頁。主路徑（改 `computeDueDate` 簽名）與替代路徑（另加 `tryComputeDueDate`）各有驗收條件。

- Looks correct
- Request changes

[Answer]: Looks correct
