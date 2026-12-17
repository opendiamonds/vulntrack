# U3 u3-status-rules 的邏輯元件（NFR Design）

> 來源：`nfr-requirements/tech-stack-decisions.md`、`nfr-requirements/security-requirements.md`、`functional-design/functional-spec.md`（§2、W10）、`inception/contract-design/contract-summary.md`（名稱改以主線 C6 為準）、`security-design.md`。
>
> U3 不部署、沒有獨立的服務；下表的元件是同一個 Node.js 程式裡的模組。

## 1. 元件清單

| 元件 | 檔案 | 擁有者 | U3 的變更 |
|------|------|--------|-----------|
| StatusWorkflow 契約 | `src/contracts/statusWorkflow.ts` | 彥煒（Dev 2） | 新增：`TransitionInput`、`AllowedTarget`、`StatusWorkflow` 介面 |
| StatusWorkflow | `src/status/statusWorkflow.ts` | 彥煒 | 新增：轉換表、`checkTransition`、`listAllowedTargets`、`syncFixedReason` |
| 訊息對照 | `src/status/statusWorkflowMessages.ts` | 彥煒 | 新增：代碼 → 繁中訊息 |
| 結果型別 | `src/contracts/result.ts` | 彥志 | 只新增：`status_unchanged`、`reasons?`、`failAll`（先告知彥志） |
| TriageRules | `src/triage/triageRules.ts` | 彥煒 | 不改，只使用 `missingTriageFields` |
| 領域型別 | `src/contracts/domain.ts`、`src/contracts/triage.ts` | 彥志、彥煒 | 不改，只使用型別 |

## 2. 相依方向

```mermaid
flowchart LR
  Web["狀態變更畫面與寫入（主線 U6）"] --> SW["StatusWorkflow"]
  Sync["同步回寫已修復（金泓）"] --> SW
  SW --> TR["TriageRules.missingTriageFields"]
  SW --> C["contracts: result.ts, domain.ts, statusWorkflow.ts"]
```

<!-- Text fallback: 主線 U6 的畫面與寫入、金泓的同步回寫都呼叫 StatusWorkflow；StatusWorkflow 只依賴 TriageRules 的 missingTriageFields 與 src/contracts/ 的型別。U3 不接任何呼叫端。 -->

## 3. 失敗範圍

| 失敗情況 | 影響範圍 | 隔離方式 |
|----------|----------|----------|
| 被規則拒絕 | 那一次變更 | 回傳 `Result` 失敗；寫入端不寫，同步略過那筆 |
| 違反型別的輸入 | 那一次請求 | 型別檢查在編譯時擋下；執行期由呼叫端的一般錯誤處理接住 |
| 轉換表有錯 | 所有狀態變更 | 清單與驗證共用同一張表，且有一致性組合測試，合併前擋下 |
| 寫入端沒照 W10 約定 | 紀錄內容不一致 | U3 無法隔離；靠 `syncFixedReason` 常數與寫入端的測試 |

## 4. 共用資源

- `src/contracts/result.ts`：全專案共用，U3 只新增。
- 沒有共用的資料庫、檔案或程序狀態。
- 若 U1、U2 的 PR 尚未合併，U3 的 PR 以堆疊 PR 開在 `unit/overdue` 上（team.md Q3）。
