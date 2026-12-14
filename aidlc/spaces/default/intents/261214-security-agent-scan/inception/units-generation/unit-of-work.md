# 工作單元（Units of Work）：AWS Security Agent 掃描功能

> 依據：`../domain-design/components.md`、`../domain-design/decisions.md`（ADR-001～005）、`../requirements-analysis/requirements.md`、`../user-stories/stories.md`；拆法經人核准（`units-generation-questions.md` Q1 選 A，彙整 `Looks correct`）。
> 本工作不另做骨架，接在主線骨架之上（`team-practices.md` Walking Skeleton）。

| Unit ID | Directory | Kind | 複雜度 | 部署模式 | 需要主線骨架 |
|---|---|---|---|---|---|
| U1 | `u1-scan-domain` | library | M | embedded（同一個 `npm run dev` 行程） | 否 |
| U2 | `u2-scan-web` | service | M | embedded（掛在主線 Hono app） | 是（合併並經 PO 核准骨架檢查點後） |

Repo：單一 repo `vulntrack`；各 Unit 可能改動的資料夾列在下方。

## U1 `u1-scan-domain` — 掃描領域與 adapter

- **說明**：AWS Security Agent 掃描的純領域邏輯與外部 I/O adapter，全部以假 cloner／runner／workspace 與記憶體 store 測試。
- **元件**：TargetUrl、ReportIntake、ScanRunnerAdapters、CodeReviewRegistry（介面與記憶體實作）、ScanImporter（介面、記憶體實作與匯入邏輯）、ScanService。
- **責任**：
  - 結果型別（`ScanSuccess`、`ScanFailure`、`ScanFailureKind`）移到共用模組；ScanService 只透過注入的介面寫入紀錄，消除與 importer 的型別循環（設計審查 R-01）。
  - `ScanRecord` 改為設計的欄位與狀態（進行中／完成／失敗／逾時）；`ScanImportStore` 新增建立進行中、完成時更新、中斷改失敗、新到舊列出；連動的既有測試一起更新（R-02、R-03）。
  - 在 `ScanImportStore` 定義漏洞寫入型別 `NewVulnFromScan`：`source`、`status`、`severity`（可空）、`exposure`、`exploit`、`title`、`description`（純文字，可空）、`affectedSystem`、`discoveredOn`、`dedupKey`、`scanId`。這是本工作需要主線漏洞表提供的最小欄位，U2 依此對應主線 schema。
  - TargetUrl 拒絕 `.`、`..`、以 `-` 開頭、以 `.git` 結尾的名稱（AC3.1.2）。
  - ReportIntake：選擇性細節欄位（檔案、行號、修補建議）、缺 `findingId` 略過並計數、報告摘要計數（AC1.2.3、AC2.1.3、AC3.2.1～3.2.3）。
  - ScanService：背景執行、60 分鐘逾時保留 AWS 掃描工作編號、code review 編號查詢／記錄／清除、重啟復原觸發與 `data/scans/` 殘留清除（AC3.2.4～3.2.6、AC3.3.1～3.3.5）。
  - ScanRunnerAdapters：審查指示要求同時輸出細節、code review 編號與 AWS 掃描工作編號；刪除路徑檢查（AC3.3.3）。
  - `scripts/` 納入 `tsconfig.json` 的 `include`（practices Q5）。
- **不含**：任何 HTTP 路由、畫面、Drizzle 或主線程式。
- **可能改動的資料夾**：`src/securityAgent/`、`test/securityAgent/`、`scripts/`、`tsconfig.json`。
- **實作備註**：結果型別、不使用 `any`、錯誤代碼與繁中訊息分開；OQ1（逾時後重掃、AWS 前一次仍在跑）與 OQ2（細節長度上限）在本 Unit 的程式計畫中由人決定。

## U2 `u2-scan-web` — 掃描頁與持久化

- **說明**：把 U1 接到主線骨架：Drizzle 持久化、「掃描」頁與漏洞詳細頁的掃描連結。
- **元件**：ScanWeb；ScanImporter、CodeReviewRegistry 的 Drizzle 實作；與主線 VulnCatalog 的整合。
- **責任**：
  - `ScanImportStore`、CodeReviewRegistry 的 Drizzle 實作，使用主線的 `data/app.db` 與漏洞表；漏洞與掃描紀錄單一交易寫入（AC1.2.4）。
  - 「掃描」頁：開始掃描表單（未啟用或缺設定時停用並說明）、上傳表單（只收 JSON、1 MB 上限）、掃描紀錄列表與詳細內容（US1.1、US2.1、US3.1）。
  - 漏洞詳細頁的掃描連結（US1.3）。
  - 平台啟動時呼叫重啟復原（AC3.3.4）。
  - 確認主線來源清單含「AWS Security Agent」，名稱一致（US4.1；表單本身由主線交付）。
  - 以 Hono 的 `app.request()` 測試路由，記憶體 SQLite；包含 AC1.2.4 的 Drizzle 單一交易測試（寫第 2 筆失敗時全部不寫入、紀錄改失敗）。
- **可能改動的資料夾**：新檔案放在 `src/securityAgent/drizzle/`（store 實作）與 `src/securityAgent/web/`（路由與 JSX），測試在 `test/securityAgent/drizzle/`、`test/securityAgent/web/`；U2 不修改 U1 擁有的 `src/securityAgent/*.ts`，需要改時回到 U1 另開 PR。主線檔案只在骨架約定的掛載點（路由註冊、schema）加入最少的接線。
- **外部前置條件**（主線骨架，`261214-vulntrack-build`）：
  - 主線骨架（Issue #2）的 PR 已合併進 `main`，且 PO 已核准骨架檢查點（`team.md` Walking Skeleton）。
  - 主線漏洞表能存 U1 `NewVulnFromScan` 的欄位，至少包括 `dedupKey`（可查詢）、`scanId`（可空）、`description`（純文字）；缺的欄位由 PO 與彥志協調，透過主線 PR 加入。
  - 主線 Hono app 提供路由掛載點，並匯出 Drizzle 的資料庫連線。
  - 未滿足時：U2 的 PR 以堆疊 PR 開在主線骨架分支上，等它合併進 `main` 後把 base 改回 `main`（`team.md` Way of Working Q3）。
