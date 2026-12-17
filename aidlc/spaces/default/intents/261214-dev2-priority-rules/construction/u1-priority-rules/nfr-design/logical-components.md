# U1 u1-priority-rules 的邏輯元件（NFR Design）

> 來源：`nfr-requirements/tech-stack-decisions.md`、`nfr-requirements/security-requirements.md`、`functional-design/functional-spec.md`（W1～W5、§5）、`inception/contract-design/contract-summary.md`、`security-design.md`。
>
> U1 不部署、沒有獨立的服務或基礎設施；下表的「元件」是同一個 Node.js 程式裡的模組。

## 1. 元件清單

| 元件 | 檔案 | 擁有者 | 職責 | U1 的變更 |
|------|------|--------|------|-----------|
| TriageRules | `src/triage/triageRules.ts` | 彥煒（Dev 2） | `computePriority`（W1）、缺值欄位清單（W2）、`computeDueDate`（W3） | 新增缺值欄位清單函式；`computeDueDate` 改回傳 `Result`（或替代路徑加 `tryComputeDueDate`） |
| TriageMessages | `src/triage/triageMessages.ts`（新檔） | 彥煒 | 原因代碼與缺值欄位對繁中文字的對照 | 新增 |
| Triage 契約 | `src/contracts/triage.ts` | 彥煒 | `PriorityInput`、`DueDateInput`、`TriageRules` 介面 | 依路徑調整介面，新增 `TriageField` |
| 結果型別 | `src/contracts/result.ts` | 共用（各元件只新增自己的代碼） | `Result`、`ok`、`fail` 與原因代碼 | 新增 `TriageReason` |
| 日期工具 | `src/dates.ts` | 彥志 | `isIsoDate`、`addDays` | 不改，只使用 |
| VulnRegistry | `src/registry/vulnRegistry.ts` | 彥志 | 寫入漏洞時算優先級與期限（W4） | 主路徑才改，需彥志同意 |
| 列表頁 | `src/web/routes/list.tsx` | 彥志 | 顯示待分級與缺值欄位（W5） | 主路徑才改，需彥志同意 |

## 2. 相依方向

```mermaid
flowchart LR
  List["列表頁 list.tsx"] --> Rules["TriageRules"]
  List --> Msg["TriageMessages"]
  Registry["VulnRegistry"] --> Rules
  Rules --> Dates["dates.ts"]
  Rules --> Contracts["contracts: triage.ts, result.ts, domain.ts"]
  Msg --> Contracts
```

文字版：列表頁依賴 TriageRules 與 TriageMessages；VulnRegistry 依賴 TriageRules；TriageRules 依賴 `dates.ts` 與 `src/contracts/`；TriageMessages 只依賴 `src/contracts/`。U1 的模組不依賴資料庫、Hono、GitHub client 或任何呼叫端，相依只往內指。

## 3. 失敗範圍（blast radius）

| 失敗情況 | 影響範圍 | 隔離方式 |
|----------|----------|----------|
| 非法發現日期 | 只影響該筆漏洞的寫入 | 回傳 `invalid_date`，不丟例外，不中斷同步或列表頁 |
| 分級欄位缺值 | 該筆漏洞顯示「待分級」、沒有期限 | 不是錯誤（`null`），其他漏洞照常計算 |
| 規則程式錯誤（bug） | 所有漏洞的優先級 | 16 列表格測試與邊界測試在合併前擋下 |
| 介面變更與呼叫端不一致 | `VulnRegistry`、列表頁 | `npx tsc --noEmit` 在編譯期擋下；替代路徑完全不改呼叫端 |

## 4. 共用資源

- `src/contracts/result.ts`：多個元件共用，U1 只新增 `TriageReason`，合併衝突時保留雙方新增的型別。
- `src/dates.ts`：只讀使用，不改。
- U1 沒有共用的資料庫連線、檔案、快取或程序狀態，可以和任何測試平行執行。
