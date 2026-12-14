# Unit 依賴關係

> 只描述哪個 Unit 依賴哪個（拓撲）。先做哪一個、為什麼，由 Delivery Planning 決定。

## 依賴邊

- **U2 u2-overdue 依賴 U1 u1-priority-rules**：U2 的逾期函式要用 U1 算出的期限，測試也要用 U1 的期限函式產生資料。
- **U3 u3-status-rules 依賴 U1 u1-priority-rules**：U3 要用 U1 的優先級函式判斷 P1 與待分級，並取得缺值欄位清單。
- **U2 與 U3 之間沒有依賴**：U3 的轉換條件不需要逾期判斷。

```yaml
units:
  - name: u1-priority-rules
    kind: library
    depends_on: []
  - name: u2-overdue
    kind: library
    depends_on: [u1-priority-rules]
  - name: u3-status-rules
    kind: library
    depends_on: [u1-priority-rules]
```

```mermaid
flowchart LR
  U1["U1 u1-priority-rules #6"]
  U2["U2 u2-overdue #7"]
  U3["U3 u3-status-rules #8"]
  U2 -->|使用期限函式| U1
  U3 -->|使用優先級與缺值欄位| U1
```

<!-- Text fallback: U2 依賴 U1；U3 依賴 U1；U2 與 U3 之間沒有依賴。 -->

## 整合點

| 從 | 到 | 方式 | 交換的內容 |
|----|----|------|------------|
| U2 | U1 | 同一程式庫內的函式呼叫 | 期限，或待分級時沒有期限 |
| U3 | U1 | 同一程式庫內的函式呼叫 | 優先級或待分級，以及缺值欄位清單 |
| U1、U2、U3 | VulnData（彥志） | 只以 `import type` 取用共用型別 | `Vuln`、`StatusChange` 的形狀 |
| VulnWeb、GitHubSync（組員） | U1、U2、U3 | 函式呼叫 | 見 `components.md`，不屬於這份工作 |

## 可以平行開發的部分

- U2 與 U3 互不依賴。U1 合併後，可以分別在各自的分支上同時進行。
- 每個 Unit 單獨在自己的分支上，搭配已合併的依賴 Unit 與當時的 `main`，就要能通過 `npm test && npx tsc --noEmit`。

## 檢查點（walking skeleton）

- 專案層級的端到端切片是彥志的骨架（列表頁＋同步），也是這份工作的開工前提，這裡不重做。
- 這份工作的第一個 Unit 是 U1（DAG 中唯一沒有依賴的 Unit）。U1 合併後就能獨立執行：
  - 以 `npm test && npx tsc --noEmit` 驗證；
  - 彥志同意時，骨架列表頁實際顯示它算出的優先級，由人確認後才進行 U2、U3。
