## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14T08:51:31Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261214-security-agent-scan/inception/domain-design/components.md > 元件 ScanService 的 depends_on（ScanImporter）與元件 ScanImporter；對照 src/securityAgent/importer.ts 第 6 行、scanService.ts | 設計寫「ScanService 同步依賴 ScanImporter」，ADR-003 也寫「ScanService 結束時呼叫 ScanImporter」。但既有程式相反：`importer.ts` 從 `scanService.js` 匯入 `ScanSuccess`、`ScanFailure`、`ScanFailureKind`，`scanService.ts` 完全沒有匯入 importer，結果由呼叫端交給 `importScanResult`。照設計實作會在型別上形成 ScanService 與 ScanImporter 的循環，等於改掉「已由程式與測試確立」的邊界。ADR-001 說這幾個元件的邊界保留不變，與此矛盾。 | 在 components.md 與 ADR-003 明說由誰呼叫 ScanImporter（路由層、ScanWeb，或 ScanService 透過注入的 `ScanImportStore` 介面）。把結果型別（`ScanSuccess`、`ScanFailure`、`ScanFailureKind`）放在兩邊都能依賴的位置，或讓 ScanService 只依賴介面。再讓 depends_on 與圖和選定的方向一致。 | New |
| R-02 | Major | aidlc/spaces/default/intents/261214-security-agent-scan/inception/domain-design/components.md > 實體 ScanRecord（ScanImporter）與 ActiveScan；decisions.md > ADR-003 | 設計的 ScanRecord 欄位（`targetRepo`、`failureKind`、`awsJobId`、`codeReviewId`、`detailsFailed`、`severityCounts`、`skippedExistingCount`、`skippedMissingIdCount`、狀態含「進行中」「逾時」）和既有 `importer.ts` 的 `ScanRecord` 不同。既有的是 `target`、`failure`、`findingCount`、`skippedCount`，狀態只有 completed 或 failed，`finishedAt` 必填，`saveScan` 只能一次寫入完成後的紀錄。ADR-003 要求「開始時先建立進行中的紀錄、結束時更新」，現有的 `ScanImportStore` 做不到這件事：沒有建立進行中紀錄、更新紀錄、把進行中改成失敗、列表查詢這幾個操作。ADR-001 的「只新增兩個元件、少量擴充」低估了這一塊。 | 在 components.md 或 decisions.md 列出 ScanImportStore 需要新增的操作（建立進行中紀錄、完成時更新、重啟時把進行中改為失敗、依時間倒序列出）和 ScanRecord 的欄位與狀態差異。這會連動既有 72 個測試，請說明哪些測試要改。 | New |
| R-03 | Minor | aidlc/spaces/default/intents/261214-security-agent-scan/inception/domain-design/components.md > 元件 ScanService responsibilities「平台啟動時的中斷掃描復原」 | 重啟復原的實際寫入（把進行中的紀錄改為失敗）屬於 ScanRecord 的擁有者 ScanImporter，ScanService 只有記憶體中的 ActiveScan。ActiveScan 在重啟後不存在，所以責任應該寫成由 ScanService 觸發、ScanImporter 執行。目前 ScanImporter 的 responsibilities 沒有這一項。 | 把「中斷紀錄改為失敗」加到 ScanImporter 的 responsibilities，ScanService 只寫成觸發與清理 `data/scans/`。 | New |
| R-04 | Minor | aidlc/spaces/default/intents/261214-security-agent-scan/inception/domain-design/traceability.json > US4.1；components.md > VulnCatalog | US4.1（手動新增時可選來源「AWS Security Agent」）只對應到主線擁有的 VulnCatalog，而本工作不能改主線程式。沒有任何本工作的元件負責交付它，也沒有寫明由主線哪個交付物承擔。US1.3 與 US3.2 的 target 同樣把實體（Vuln、ScanRecord、CodeReviewMapping）混在元件名稱中。 | 在 traceability 或 Assumptions 註明 US4.1 由主線骨架交付（或需要的 PR 與協調方式），並讓 target 欄只填元件名稱。 | New |
| R-05 | Minor | aidlc/spaces/default/intents/261214-security-agent-scan/inception/domain-design/components.md > 元件 ReportIntake、ADR-005 | 細節欄位（檔案、行號、修補建議）和「細節取得失敗」的註記已寫進設計，但既有 `report.ts` 只有 68 行，尚未看到細節欄位的驗證。ADR-005 把細節輸出的穩定度風險推給 Claude Code，卻沒有說明細節缺少時的畫面與紀錄欄位（`detailsFailed` 只在 ScanRecord 出現）。 | 在 Code Generation 計畫中確認 `report.ts` 要擴充的部分，並說明 `detailsFailed` 是記在整筆掃描還是每個 finding。 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 人工檢查 components.md 的 YAML | 元件名稱唯一；depends_on 與 dependents 兩邊對稱；每個實體只有一個擁有者；references（ScanRecord、ScanImporter）都指到已宣告的實體 | 結構良構。唯一的循環是上面第一項所說的型別層級，不在 YAML 宣告中 |
| 對照 src/securityAgent 匯入關係 | importer.ts 匯入 scanService.ts；scanService.ts 未匯入 importer.ts | 與設計的依賴方向相反，已列為 Major |
| ADR 結構 | ADR-001 到 ADR-005 都有 Context、Decision、Consequences（含安全）、Alternatives Rejected | 完整 |
| 故事覆蓋 | traceability.json 涵蓋 US1.1 到 US4.1，US1.6、US1.7 標 N/A 並說明原因 | 都有對應元件，US4.1 的擁有者見 Minor |

### Summary

元件切法大致可行，安全邊界集中，與主線骨架的依賴（以 `ScanImportStore` 介面隔開、骨架合併後才接 Drizzle 實作）也合理。核准前請處理兩項 Major：ScanService 與 ScanImporter 的依賴方向和既有程式相反，而設計中的 ScanRecord 與 ScanImportStore 比「只新增兩個元件」所說的需要更多變動。兩項都屬設計文字的修正，不需要重做切法。
