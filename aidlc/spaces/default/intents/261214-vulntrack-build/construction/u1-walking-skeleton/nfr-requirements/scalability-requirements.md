# U1 骨架：擴充性需求

> Unit：`u1-walking-skeleton`。依據：`requirements.md`（NFR7、NFR10、A14）、`contract-summary.md`（C1、C3、C8、C14、約定的變更規則）、本 Unit 的 `functional-spec.md`（第 2、11 節）與 `rules.md`（BR1.x、BR4.1）。

VulnTrack 是單人本機程式，不需要水平擴充；資料量上限約 1,000 筆（A14）。骨架要顧的「擴充」是：之後 15 個 Unit 加功能、加來源時，不必改骨架已定的東西。

| ID | 需求 | 驗證方式 |
|----|------|----------|
| NFR7.1 | `TriageRules` 的優先級與期限計算不讀取、也不依來源分支；函式的輸入只有嚴重度、曝露、攻擊程式、發現日期 | 型別簽章（C5）；PR 審查 |
| NFR7.2 | 畫面上的來源名稱只從 `SourceCatalog` 取；新增來源只需在清單加一筆，不改列表與規則 | 測試：列表顯示的來源名稱與 `SourceCatalog` 一致 |
| NFR7.3 | 資料表的新增欄位由啟動時的補欄位流程處理（BR4.1），後續 Unit 加欄位不需 migration 也不需刪資料庫 | 測試：先建舊版表、再跑建表流程，新欄位出現且既有資料不變 |
| NFR7.4 | 依賴集中在 `createApp(deps)` 的 `AppDeps`；後續 Unit 只新增欄位，不改既有欄位（C14） | PR 審查 |
| NFR10.3 | 單人、單一程序、單一 SQLite 檔；同時只有一個使用者操作，不設計並行寫入控制（同步鎖由 U10 加入） | 記錄於本文件 |
