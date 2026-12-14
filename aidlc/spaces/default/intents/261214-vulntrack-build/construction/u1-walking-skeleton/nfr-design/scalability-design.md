# U1 骨架：擴充性設計

> Unit：`u1-walking-skeleton`。依據：`nfr-requirements/scalability-requirements.md`（NFR7.1～NFR7.4、NFR10.3）、`functional-design/functional-spec.md`（第 2、11 節）、`contract-summary.md`（C3、C5、C8、C14）、`nfr-design-questions.md` Q1。

VulnTrack 是單人本機、單一程序、單一 SQLite 檔（上限約 1,000 筆），不做水平擴充、負載平衡、分區或自動擴展。這裡的「擴充」是讓後續 15 個 Unit 加功能時只新增、不改骨架。

## 擴充點

| 擴充點 | 後續 Unit 怎麼加 | 不必改的地方 | 需求 |
|--------|------------------|--------------|------|
| 資料表與欄位 | 在 `src/db/schema/` 新增或修改自己的 schema 檔，並在 `index.ts` 註冊；新欄位可為空或有預設值 | `ensureSchema`、既有資料（Q1） | NFR7.3 |
| 依賴 | 在 `AppDeps` 新增欄位，在 `src/server.ts` 與 `test/helpers/createTestApp.ts` 建立 | 既有欄位與 `createApp` 的簽章 | NFR7.4 |
| 路由 | 各 Unit 在自己的 `src/web/routes/*.tsx` 匯出 `register(app, deps)`，在 `createApp` 加一行呼叫 | 其他路由檔 | NFR7.4 |
| 來源 | 在 `SourceCatalog` 清單加一筆，在 `SourceCode` 列舉加值 | `TriageRules`、列表頁 | NFR7.1、NFR7.2 |
| 結果訊息 | 在 `src/contracts/notices.ts` 加代碼與中文訊息 | 列表頁的訊息區 | NFR9.3 |
| 紀錄事件 | 在 `LogEvent` 加一種事件 | `Logger` 介面 | NFR9.1 |

## 設計重點

- `TriageRules.computePriority` 與 `computeDueDate` 的參數型別只有嚴重度、曝露、攻擊程式、發現日期，沒有來源參數，型別上就不可能依來源分支（NFR7.1）。
- 列表頁的來源名稱以 `SourceCatalog.label(source)` 取得，不在 JSX 裡寫死中文名稱（NFR7.2）。
- 「新增來源不改規則與列表」的完整驗證（加一個額外的假來源）由 `u15-source-extensibility` 負責；U1 只保證上述擴充點存在。
- 單一程序、同時只有一個使用者，不設計並行寫入控制；同步鎖由 U10 加在 `GitHubSync` 內（NFR10.3）。
