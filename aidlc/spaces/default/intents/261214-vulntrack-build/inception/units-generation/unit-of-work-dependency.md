# VulnTrack Unit 依賴（Units Generation）

> 依據：`unit-of-work.md`、`components.md` 共同約定、`docs/team-plan.md` 的 Issue 依賴欄、`units-generation-questions.md` 摘要（已確認）、審查第 1 輪的修改要求（R-01～R-09）。
> 本文件只描述「誰依賴誰」（拓撲）；不建議實作順序，也不指出關鍵路徑。先做哪個、為什麼，由 Delivery Planning 決定。

## 依賴規則

一個 Unit 依賴另一個 Unit，代表它的程式或測試需要那個 Unit 的程式才能編譯或通過。沒有依賴關係的 Unit 可以同時進行，各自在只有 `main` 與自己依賴的 Unit 的副本中開發，所以每個 Unit 的程式與測試都必須只靠「自己＋依賴的 Unit＋當時的專案」就能通過。

## 依賴圖

```mermaid
graph TD
  U1[U1 骨架]
  U2[U2 共同版面]
  U3[U3 詳細頁與404]
  U4[U4 列表篩選排序分頁]
  U5[U5 逾期判斷]
  U6[U6 狀態流程]
  U7[U7 新增與編輯表單]
  U8[U8 總覽]
  U9[U9 Octokit client]
  U10[U10 Dependabot 匯入]
  U11[U11 審查意見匯入]
  U12[U12 回寫已修復]
  U13[U13 開 Issue]
  U14[U14 錯誤處理]
  U15[U15 來源可擴充]
  U16[U16 plugin 實驗功能]
  U1 --> U2
  U1 --> U3
  U1 --> U5
  U3 --> U5
  U1 --> U9
  U1 --> U4
  U5 --> U4
  U1 --> U6
  U3 --> U6
  U1 --> U7
  U3 --> U7
  U6 --> U7
  U5 --> U8
  U6 --> U8
  U9 --> U10
  U10 --> U11
  U6 --> U12
  U10 --> U12
  U3 --> U13
  U6 --> U13
  U9 --> U13
  U10 --> U14
  U13 --> U14
  U10 --> U15
  U10 --> U16
```

箭頭方向：`A --> B` 表示 B 依賴 A。

文字版：

| Unit | 直接依賴 | 為什麼需要 |
|------|----------|------------|
| U1 | （無） | 骨架，第一個 Unit |
| U2 | U1 | 改的是 U1 建立的版面與 app |
| U3 | U1 | 用 U1 的資料表、`VulnRegistry` 與 app |
| U4 | U1、U5 | 擴充 U1 的列表；逾期篩選用 U5 的逾期判斷 |
| U5 | U1、U3 | 用 U1 的 `TriageRules` 與 `AppSettings`（注入今天）；把 `OverdueTag` 放進 U3 的詳細頁 |
| U6 | U1、U3 | 改狀態區塊與紀錄放在 U3 的詳細頁 |
| U7 | U1、U3、U6 | 新增與編輯完成後導向 U3 的詳細頁；編輯前呼叫 U6 的「檢查編輯」 |
| U8 | U5、U6 | 總覽要算逾期數（U5）與各狀態、平均修補天數（U6 的狀態紀錄） |
| U9 | U1 | 實作 U1 定義的 `GitHubClient` 介面 |
| U10 | U9 | `GitHubSync` 在正式執行時用 U9 的真實 client；測試用 U1 的假 client |
| U11 | U10 | 共用 U10 的 `VulnImport` 與 `GitHubSync` |
| U12 | U6、U10 | 回寫已修復必須經過 U6 的狀態流程（ADR-002），並加在 U10 的 `GitHubSync` 中 |
| U13 | U3、U6、U9 | 開 Issue 區塊在 U3 的詳細頁；「狀態不允許開 Issue」用 U6 的規則；正式執行時用 U9 的真實 client |
| U14 | U10、U13 | 錯誤分類與全有或全無加在 U10 的同步上，開 Issue 失敗處理加在 U13 上 |
| U15 | U10 | 擴充方式的測試要走過 U10 的匯入路線 |
| U16 | U10 | finding 經 U10 的 `VulnImport` 去重匯入 |

依賴會傳遞：U1 是每個 Unit 直接或間接的依賴。圖中沒有循環。

### 和 team-plan Issue 依賴欄的差異

- #4（U3）在 team-plan 依賴 #2；這裡依賴 U1（#2 已併入 U1）。同理，凡是依賴 #1、#2、#6 的都改成依賴 U1。
- #7（U5）在 team-plan 只依賴 #6；這裡另外依賴 U3，因為逾期標籤要放進詳細頁（審查 R-02）。
- #9（U7）在 team-plan 依賴 #4、#6；這裡另外依賴 U6，因為編輯要呼叫「檢查編輯」（審查 R-01）。
- #12（U10）在 team-plan 依賴 #2、#11；#2 已在 U1，U9 又依賴 U1，所以只列 U9。
- #16（U14）沒有依賴 #13、#14（U11、U12）：全有或全無的結構由 U10 建立，U11、U12 各自用測試守住自己那一步（審查 R-05，見 `unit-of-work.md` U14）。

## 骨架（walking skeleton）

U1 是依賴圖中唯一沒有依賴的 Unit，所以在任何拓撲順序中都排第一。它本身就能執行：`npm run dev` 開出列表、按「同步 GitHub」經假 client 寫入一筆待分級漏洞，並在最小訊息區顯示同步結果，不需要任何後續 Unit。驗證：`npm test && npx tsc --noEmit`，再由人開啟頁面確認畫面與同步結果（`team.md` Walking Skeleton）。

## Unit 之間的整合點

| 整合點 | 定義在 | 使用者 | 性質 |
|--------|--------|--------|------|
| 資料表、`Vulnerability` 型別、共用列舉 `Priority`／`VulnStatus`／來源代碼 | U1（`StatusChange` 由 U6 加入） | 全部 | 共用資料（SQLite，經 `VulnRegistry`） |
| `VulnRegistry` 的操作 | 各 Unit 依 `unit-of-work.md`「元件與 Unit 的對照」加入 | 全部 | 唯一寫入口（ADR-002） |
| `GitHubClient` 介面與假 client | U1 | U9、U10、U11、U12、U13、U14、QA #19 | 程式介面（注入） |
| `TriageRules`（優先級、期限、逾期） | U1、U5 | U3、U4、U7、U8、U10、U15 | 純函式 |
| `StatusWorkflow` 允許／拒絕原因代碼 | U6 | U7、U8、U12、U13 | 純函式 |
| 匯入候選型別與 `VulnImport` | U10 | U11、U15、U16 | 程式介面 |
| 錯誤分類 | `components.md` 共同約定 | U9、U13、U14 | 固定代碼 |
| `notice` 代碼與訊息區 | U1（最小訊息區與同步成功代碼）、`interaction-spec.md` 結果訊息代碼表 | 每個 ui Unit 加自己的代碼；U2 補齊樣式與狀態 | 固定代碼 |
| Hono app 與路由註冊處 | U1 | 所有 ui Unit、U16 | 共用 app（ADR-007） |
| 共同版面元件（`SiteNav`、`NoticeBanner` 完整版、`PriorityBadge`、`Button`） | U2 | 之後的 ui Unit 可改用 | 畫面元件；未依賴 U2 的 Unit 用 U1 的最小版面與最小訊息區，U2 合併後再換上不影響測試 |

沒有事件或訊息佇列；Unit 之間都是同一個程式內的函式呼叫與共用資料庫。

## 彼此沒有依賴的 Unit

以下每一組內的 Unit 之間沒有直接或間接的依賴，可以各自在隔離的副本中開發（拓撲順序不只一種；誰先做由 Delivery Planning 決定）：

- U2、U3、U9
- U2、U5、U6、U9
- U4、U6、U10
- U7、U8、U10、U13
- U11、U12、U14、U15、U16（U11、U15、U16 只依賴 U10；U12、U14 另有 U6、U13 的依賴，但五者之間互不依賴）
- U2 與 U1 以外的任何 Unit 都沒有依賴；U8 與 U9～U16 都沒有依賴

## 機器可讀的依賴清單

```yaml
units:
  - name: u1-walking-skeleton
    kind: service
    depends_on: []
  - name: u2-shared-layout
    kind: ui
    depends_on: [u1-walking-skeleton]
  - name: u3-detail-and-404
    kind: ui
    depends_on: [u1-walking-skeleton]
  - name: u4-list-filter-sort-page
    kind: ui
    depends_on: [u1-walking-skeleton, u5-overdue]
  - name: u5-overdue
    kind: library
    depends_on: [u1-walking-skeleton, u3-detail-and-404]
  - name: u6-status-workflow
    kind: ui
    depends_on: [u1-walking-skeleton, u3-detail-and-404]
  - name: u7-vuln-forms
    kind: ui
    depends_on: [u1-walking-skeleton, u3-detail-and-404, u6-status-workflow]
  - name: u8-overview
    kind: ui
    depends_on: [u5-overdue, u6-status-workflow]
  - name: u9-octokit-client
    kind: library
    depends_on: [u1-walking-skeleton]
  - name: u10-dependabot-import
    kind: library
    depends_on: [u9-octokit-client]
  - name: u11-security-agent-comments
    kind: library
    depends_on: [u10-dependabot-import]
  - name: u12-fixed-writeback
    kind: library
    depends_on: [u6-status-workflow, u10-dependabot-import]
  - name: u13-issue-launcher
    kind: ui
    depends_on: [u3-detail-and-404, u6-status-workflow, u9-octokit-client]
  - name: u14-sync-error-handling
    kind: library
    depends_on: [u10-dependabot-import, u13-issue-launcher]
  - name: u15-source-extensibility
    kind: library
    depends_on: [u10-dependabot-import]
  - name: u16-security-agent-plugin
    kind: library
    depends_on: [u10-dependabot-import]
```
