# 故事與 Unit 對照

> 依 `stories.md` 的故事編號。三個 Unit 都是 `library`，沒有自己的畫面；故事的呼叫端是組員的程式（彥志的路由與畫面、金泓的同步）。

| Story | Unit ID | Directory | Reached through | 說明 |
|-------|---------|-----------|-----------------|------|
| US2.1 | U1 | u1-priority-rules | interface | 優先級 16 種組合、待分級與缺值欄位 |
| US2.2 | U1 | u1-priority-rules | interface | 期限、非法日期、閏年、待分級沒有期限 |
| US2.4 | U2 | u2-overdue | interface | 逾期判斷 |
| US2.5 | U1; U2 | u1-priority-rules; u2-overdue | interface | 組員呼叫分級規則：U1 負責優先級與期限的條件，U2 負責逾期的條件 |
| US4.3 | U3 | u3-status-rules | interface | 填複測方式後關閉、已關閉不能再變更 |
| US4.4 | U3 | u3-status-rules | interface | 接受風險（P1 與待分級除外） |
| US4.5 | U3 | u3-status-rules | interface | 重新開啟接受風險 |
| US4.6 | U3 | u3-status-rules | interface | 狀態變更紀錄內容、同步固定理由 |
| US4.7 | U3 | u3-status-rules | interface | 組員呼叫狀態規則、允許的下一步 |
| US2.3 | U1 | u1-priority-rules | interface | 主線故事，只有規則部分（AC2.1.9 補齊分級欄位後才分級）；表單屬彥志 |
| US4.1 | U3 | u3-status-rules | interface | 主線故事，只有規則部分（AC4.7.1、AC4.7.2）；詳細頁屬彥志 |
| US4.2 | U3 | u3-status-rules | interface | 主線故事，只有規則部分（AC4.6.5 同步紀錄）；偵測 PR 關閉屬金泓 |
| US5.2 | none | — | — | 總覽頁屬 Issue #10，不在這份工作；規則模組只提供已關閉紀錄的日期 |

Reached through: interface（呼叫端是組員的程式）

## 跨 Unit 的項目

- **US2.5** 橫跨 U1、U2。共用的條件（純函式、不依來源分支、`tsc` 零錯誤）兩個 Unit 各自驗收。
- **NFR1、NFR2、NFR8**（測試、型別、繁體中文原因）適用於全部三個 Unit。

## 各 Unit 內的實作順序

- **U1**：
  1. 優先級對照表與待分級。
  2. 缺值欄位清單。
  3. 期限計算與日期檢查。
  4. 表格式測試。
- **U2**：
  1. 逾期函式。
  2. 邊界與排除情況的測試。
- **U3**：
  1. 轉換表與允許的下一步清單。
  2. 驗證函式，依拒絕判斷順序實作。
  3. 同步來源。
  4. 紀錄內容。
  5. 每列轉換與拒絕情況的測試。

依團隊的 test-after 做法，每完成一層就寫並執行該層的測試。

## 涵蓋檢查

- 13 則故事都已分配：12 則有 Unit，US5.2 標 `none`（Deferred 到 Issue #10）。
- 每個 Unit 都至少有一列：U1 有 4 列，U2 有 2 列，U3 有 7 列。
