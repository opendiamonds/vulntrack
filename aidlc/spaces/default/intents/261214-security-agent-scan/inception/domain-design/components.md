# 元件設計：AWS Security Agent 掃描功能

> 依據：`../requirements-analysis/requirements.md`、`../user-stories/stories.md`（已核准）、`codekb/vulntrack/component-inventory.md`、`architecture.md`、`../practices-discovery/team-practices.md`。
> 切法經人確認（`domain-design-questions.md` Q1 選 A，彙整 `Looks correct`）：既有 `src/securityAgent/` 的邊界已由程式與測試確立，只新增兩個元件（見 `decisions.md`）。
> 這裡只記元件、責任、互動與實體的擁有者與欄位名稱；型別、限制與資料表結構屬 Code Generation 計畫。

## 元件清單（machine-readable）

```yaml
components:
  - name: TargetUrl
    summary: 驗證並正規化目標 GitHub URL，套用 owner 白名單
    behaviour: >
      只接受 https://github.com/<owner>/<repo>；owner 必須在 SECURITY_AGENT_ALLOWED_OWNERS 內；
      owner、repo 只允許英數、-、_、.，並拒絕 .、..、以 - 開頭、以 .git 結尾的名稱；
      大小寫與結尾斜線正規化後視為同一個目標；錯誤以代碼回傳，繁中訊息另外對應。
    responsibilities:
      - 目標 URL 驗證與正規化（owner/repo 小寫鍵）
      - 白名單解析
    depends_on: []
    dependents:
      - component: ScanService
        interaction: 開始掃描與上傳前驗證目標
      - component: ReportIntake
        interaction: 以正規化的 owner/repo 產生去重鍵與受影響系統
      - component: ScanRunnerAdapters
        interaction: clone 與工作目錄命名只使用已驗證的 owner/repo
    external_dependencies: []
    entities: []

  - name: ReportIntake
    summary: 把審查輸出或上傳報告當不受信任資料解析，並把 finding 對應成漏洞候選
    behaviour: >
      先檢查大小（1 MB）再解析 JSON，以 zod 驗證 findingsSummaries[]；只取 status 為 ACTIVE；
      缺 findingId 的那一筆略過並計數；riskLevel 對應嚴重度，其他值留空；標題合併空白後截斷 200 字；
      發現日期換成本機日曆日，無法解析時用注入的「今天」；有細節欄位（檔案、行號、修補建議）就帶入純文字說明並截斷到上限；
      以「owner/repo＋findingId」產生去重鍵，並把候選分成新增與已存在。
    responsibilities:
      - 報告大小、格式與結構驗證
      - finding 到漏洞候選的欄位對應
      - 去重鍵與新增／已存在／缺識別碼的分類與計數
    depends_on:
      - component: TargetUrl
        interaction: 使用正規化的目標產生去重鍵與受影響系統
        style: sync
    dependents:
      - component: ScanService
        interaction: 解析自動掃描輸出與上傳報告
      - component: ScanImporter
        interaction: 寫入前依既有去重鍵分出新增與已存在
    external_dependencies:
      - name: zod
        kind: other
        purpose: 結構驗證
    entities:
      - name: Finding
        identifier: findingId
        attributes: [findingId, name, riskLevel, status, createdAt, filePath, startLine, endLine, remediation]

  - name: ScanRunnerAdapters
    summary: 真實外部 I/O：淺層 clone、掃描工作目錄、以 Claude Code 執行 AWS Security Agent plugin
    behaviour: >
      git clone --depth 1、單一分支、不帶 tag、不提示帳密、子程序不帶 GitHub token；
      工作目錄在 data/scans/<scanId>/，刪除前確認解析後的路徑仍在 data/scans/ 之下；
      clone 後刪除 .claude/、CLAUDE.md、CLAUDE.local.md、.mcp.json、舊 .security-agent/，再寫入 plugin 設定（Agent Space、區域、code review 編號）；
      以參數陣列呼叫 claude -p（--plugin-dir、--setting-sources user、--strict-mcp-config、固定工具清單），指示不含使用者輸入；
      解析輸出中的 SETUP_MISSING、SCAN_FAILED、is_error，回報 code review 編號、AWS 掃描工作編號與 finding 細節；
      找不到程式、逾時中止、輸出不符都轉成明確的失敗類別。
    responsibilities:
      - RepoCloner、ScanWorkspace、ScanRunner 三個介面的真實實作
      - 被掃描 repo 的不可信 agent 設定清除
      - 子程序輸出到失敗類別的轉換
    depends_on:
      - component: TargetUrl
        interaction: 只接受已驗證的目標
        style: sync
    dependents:
      - component: ScanService
        interaction: 透過注入的介面 clone、執行審查、清理工作目錄
    external_dependencies:
      - name: git
        kind: other
        purpose: 淺層 clone 目標 repo
      - name: Claude Code CLI + aws-agents-for-devsecops plugin
        kind: other
        purpose: 執行 AWS Security Agent 完整掃描並輸出 findings
      - name: AWS Security Agent（經 plugin 呼叫 aws CLI）
        kind: third-party-api
        purpose: 實際掃描與 finding 細節
      - name: 本機檔案系統 data/scans/
        kind: other
        purpose: 掃描工作目錄
    entities: []

  - name: CodeReviewRegistry
    summary: 記住每個目標 repo 對應的 AWS code review 編號
    behaviour: >
      以正規化的 owner/repo 為鍵；掃描前提供既有編號給 plugin 設定；
      只要掃描過程回報了編號（成功、失敗或逾時都算）就記下；
      回報編號已不存在時清除該筆，下次重新建立；更換 Agent Space 時整份清除。
    responsibilities:
      - code review 編號的查詢、記錄與清除
    depends_on: []
    dependents:
      - component: ScanService
        interaction: 掃描前查詢、掃描後記錄或清除
    external_dependencies:
      - name: SQLite（better-sqlite3 + Drizzle，data/app.db）
        kind: database
        purpose: 保存對應表
    entities:
      - name: CodeReviewMapping
        identifier: targetRepo
        attributes: [targetRepo, codeReviewId, agentSpaceId, updatedAt]

  - name: ScanImporter
    summary: 以單一交易寫入掃描紀錄與新漏洞，並提供掃描紀錄查詢
    behaviour: >
      失敗或逾時的掃描只寫掃描紀錄；成功時依去重鍵略過已存在的 finding，新漏洞與掃描紀錄在同一交易寫入，
      任一筆失敗就全部不寫並把紀錄改為失敗；報告摘要記各嚴重度數量與新建立、已存在略過、缺識別碼略過的筆數；
      平台啟動時把狀態為進行中的紀錄改為失敗（平台重新啟動）；列表新到舊排序。
    responsibilities:
      - ScanRecord 的建立、狀態更新與查詢
      - 掃描匯入的全有或全無寫入
      - 報告摘要計算
    depends_on:
      - component: ReportIntake
        interaction: 取得候選漏洞與分類計數
        style: sync
      - component: VulnCatalog
        interaction: 查詢既有去重鍵、寫入新漏洞（同一交易）
        style: sync
    dependents:
      - component: ScanService
        interaction: 掃描開始、結束與上傳時寫入紀錄與漏洞
      - component: ScanWeb
        interaction: 掃描頁列表與詳細內容
    external_dependencies:
      - name: SQLite（better-sqlite3 + Drizzle，data/app.db）
        kind: database
        purpose: 掃描紀錄表
    entities:
      - name: ScanRecord
        identifier: scanId
        attributes: [scanId, method, targetRepo, commit, startedAt, finishedAt, status, failureKind, awsJobId, codeReviewId, detailsFailed, severityCounts, createdCount, skippedExistingCount, skippedMissingIdCount]

  - name: ScanService
    summary: 掃描流程的協調者：啟用檢查、單一執行、逾時、失敗分類、上傳流程與重啟復原
    behaviour: >
      未啟用或缺設定時拒絕並指出缺哪一個；同時只允許一個自動掃描；固定 60 分鐘逾時（可注入），逾時時中止本機 Claude Code、狀態為逾時並保留 AWS 掃描工作編號；
      在背景執行掃描，HTTP 立即得到「進行中」；結束時一定清理工作目錄；
      每種失敗對應固定原因類別與繁中訊息，不建立漏洞、不拋出到 HTTP 層；上傳報告不受啟用開關影響；
      log 只記掃描編號、目標、狀態與原因類別。
    responsibilities:
      - 自動掃描與上傳報告兩條流程
      - 逾時、單一執行與失敗分類
      - 平台啟動時的中斷掃描復原與殘留工作目錄清除
    depends_on:
      - component: TargetUrl
        interaction: 驗證目標
        style: sync
      - component: ReportIntake
        interaction: 解析輸出與上傳報告
        style: sync
      - component: ScanRunnerAdapters
        interaction: clone、執行審查、清理（經注入的介面）
        style: async
      - component: CodeReviewRegistry
        interaction: 查詢與記錄 code review 編號
        style: sync
      - component: ScanImporter
        interaction: 寫入掃描紀錄與漏洞
        style: sync
    dependents:
      - component: ScanWeb
        interaction: 開始掃描、上傳報告、查詢是否有掃描進行中
    external_dependencies: []
    entities:
      - name: ActiveScan
        identifier: scanId
        attributes: [scanId, targetRepo, startedAt, deadline]
        references:
          - entity: ScanRecord
            owned_by: ScanImporter
            relationship: 每個進行中的掃描對應一筆狀態為進行中的掃描紀錄

  - name: ScanWeb
    summary: 「掃描」頁的 Hono 路由與 JSX 畫面，以及漏洞詳細頁的掃描連結
    behaviour: >
      顯示開始掃描表單（未啟用或缺設定時停用並說明）、上傳表單、掃描紀錄列表與詳細內容；
      上傳只收 JSON、1 MB 上限，超過時不讀內容；所有 finding 文字以 HTML 跳脫的純文字顯示；
      錯誤一律顯示繁中訊息，不回 HTTP 500；骨架合併並經 PO 核准後才接上。
    responsibilities:
      - HTTP 路由與表單處理
      - 掃描頁與掃描連結的畫面
    depends_on:
      - component: ScanService
        interaction: 開始掃描、上傳報告
        style: sync
      - component: ScanImporter
        interaction: 讀取掃描紀錄
        style: sync
    dependents: []
    external_dependencies:
      - name: Hono + Hono JSX（@hono/node-server）
        kind: other
        purpose: 路由與伺服器端畫面
    entities: []

  - name: VulnCatalog
    summary: 主線的漏洞資料與來源清單（彥志負責，本工作只依賴其介面）
    behaviour: >
      保存漏洞；來源名稱集中在一份來源清單（含「AWS Security Agent」）；手動新增的漏洞沒有 finding 去重鍵；
      本工作需要它提供：依去重鍵查詢既有漏洞、在同一交易中新增漏洞、在漏洞上記錄來源掃描編號。
    responsibilities:
      - Vuln 實體與來源清單（主線）
    depends_on: []
    dependents:
      - component: ScanImporter
        interaction: 查詢去重鍵、寫入新漏洞
    external_dependencies:
      - name: SQLite（better-sqlite3 + Drizzle，data/app.db）
        kind: database
        purpose: 漏洞表
    entities:
      - name: Vuln
        identifier: id
        attributes: [id, source, status, severity, exposure, exploit, title, description, affectedSystem, discoveredOn, dedupKey, scanId]
        references:
          - entity: ScanRecord
            owned_by: ScanImporter
            relationship: 由掃描匯入的漏洞指向建立它的那一筆掃描紀錄；手動新增的漏洞沒有
```

## 元件圖

```mermaid
graph TD
  ScanWeb -->|開始掃描、上傳| ScanService
  ScanWeb -->|讀取掃描紀錄| ScanImporter
  ScanService -->|驗證目標| TargetUrl
  ScanService -->|解析輸出與報告| ReportIntake
  ScanService -->|clone、審查、清理| ScanRunnerAdapters
  ScanService -->|查詢與記錄編號| CodeReviewRegistry
  ScanService -->|寫入紀錄與漏洞| ScanImporter
  ReportIntake -->|去重鍵| TargetUrl
  ScanRunnerAdapters -->|已驗證目標| TargetUrl
  ScanImporter -->|分類計數| ReportIntake
  ScanImporter -->|查詢去重鍵、寫入漏洞| VulnCatalog
```

文字版：ScanWeb 呼叫 ScanService 與 ScanImporter；ScanService 呼叫 TargetUrl、ReportIntake、ScanRunnerAdapters、CodeReviewRegistry、ScanImporter；ReportIntake 與 ScanRunnerAdapters 呼叫 TargetUrl；ScanImporter 呼叫 ReportIntake 與 VulnCatalog。沒有循環。

## 元件摘要

| Component | Purpose | Depends On | Dependents | Entities Owned |
|---|---|---|---|---|
| TargetUrl | 目標 URL 驗證、正規化與白名單 | — | ScanService、ReportIntake、ScanRunnerAdapters | — |
| ReportIntake | 不受信任報告的解析與 finding 對應、去重分類 | TargetUrl | ScanService、ScanImporter | Finding |
| ScanRunnerAdapters | git、工作目錄、Claude Code plugin 的真實 I/O | TargetUrl | ScanService | — |
| CodeReviewRegistry | repo 對 AWS code review 編號的對應 | — | ScanService | CodeReviewMapping |
| ScanImporter | 掃描紀錄與漏洞的單一交易寫入與查詢 | ReportIntake、VulnCatalog | ScanService、ScanWeb | ScanRecord |
| ScanService | 掃描與上傳流程協調、逾時、失敗分類、重啟復原 | TargetUrl、ReportIntake、ScanRunnerAdapters、CodeReviewRegistry、ScanImporter | ScanWeb | ActiveScan |
| ScanWeb | 掃描頁路由與畫面、漏洞的掃描連結 | ScanService、ScanImporter | — | — |
| VulnCatalog | 主線漏洞資料與來源清單 | — | ScanImporter | Vuln |

## 實體擁有者

| Entity | Owning Component | Identifier | Attributes | References |
|---|---|---|---|---|
| Finding | ReportIntake | findingId | findingId, name, riskLevel, status, createdAt, filePath, startLine, endLine, remediation | — |
| CodeReviewMapping | CodeReviewRegistry | targetRepo | targetRepo, codeReviewId, agentSpaceId, updatedAt | — |
| ScanRecord | ScanImporter | scanId | scanId, method, targetRepo, commit, startedAt, finishedAt, status, failureKind, awsJobId, codeReviewId, detailsFailed, severityCounts, createdCount, skippedExistingCount, skippedMissingIdCount | — |
| ActiveScan | ScanService | scanId | scanId, targetRepo, startedAt, deadline | ScanRecord（ScanImporter） |
| Vuln | VulnCatalog | id | id, source, status, severity, exposure, exploit, title, description, affectedSystem, discoveredOn, dedupKey, scanId | ScanRecord（ScanImporter） |

## 外部依賴

| Component | Dependency | Kind | Purpose |
|---|---|---|---|
| ReportIntake | zod | other | 結構驗證 |
| ScanRunnerAdapters | git | other | 淺層 clone |
| ScanRunnerAdapters | Claude Code CLI + plugin | other | 執行完整掃描 |
| ScanRunnerAdapters | AWS Security Agent（經 aws CLI） | third-party-api | 掃描與 finding 細節 |
| ScanRunnerAdapters | 檔案系統 `data/scans/` | other | 工作目錄 |
| CodeReviewRegistry | SQLite（Drizzle） | database | 對應表 |
| ScanImporter | SQLite（Drizzle） | database | 掃描紀錄表 |
| ScanWeb | Hono + Hono JSX | other | 路由與畫面 |
| VulnCatalog | SQLite（Drizzle） | database | 漏洞表 |

## 理由

| 元件 | 為什麼是獨立的元件 |
|---|---|
| TargetUrl | 安全邊界的第一道檢查，三個元件共用；規則（白名單、名稱排除）變動與其他邏輯無關 |
| ReportIntake | 不受信任資料的唯一入口；AWS 報告格式改變時只動這裡 |
| ScanRunnerAdapters | 唯一碰外部程式與檔案系統的地方；測試全部換成假實作（NFR3） |
| CodeReviewRegistry | 生命週期跨越多次掃描、且要能整份清除（換 Agent Space），與單次掃描紀錄不同 |
| ScanImporter | 擁有掃描紀錄並負責全有或全無的交易；自動與上傳兩條流程共用 |
| ScanService | 流程與時間規則（單一執行、逾時、重啟復原）集中一處，不依賴 HTTP 或資料庫實作 |
| ScanWeb | 依賴主線骨架，交付時間不同；畫面變動不影響領域邏輯 |
| VulnCatalog | 主線擁有；本工作只依賴它的介面，避免兩條工作改同一份程式 |

- **Alternatives Rejected**：見 `decisions.md` 各 ADR。
- **與既有程式的對應**：TargetUrl＝`targetUrl.ts`；ReportIntake＝`report.ts`＋`mapping.ts`；ScanRunnerAdapters＝`adapters.ts`（介面在 `ports.ts`）；ScanService＝`scanService.ts`；ScanImporter＝`importer.ts`（尚缺 Drizzle 實作）。新增：CodeReviewRegistry、ScanWeb，以及 ScanImporter／CodeReviewRegistry 的 Drizzle 實作。

## Sources

- 需求：`../requirements-analysis/requirements.md`（FR1～FR5、NFR1～NFR6、A3、A4、OQ1、OQ2）
- 故事：`../user-stories/stories.md`（US1.1～US4.1）
- 程式知識庫：`aidlc/spaces/default/codekb/vulntrack/component-inventory.md`、`architecture.md`
- 團隊做法：`../practices-discovery/team-practices.md`（port／adapter 注入、骨架依賴、結果型別）

## Assumptions & Open Questions

- 主線 VulnCatalog 的實際欄位名稱與介面形狀由骨架決定；本設計列的是本工作需要的最小欄位，Code Generation 依骨架合併後的實際形狀調整（`team-practices.md` 未解的不確定）。
- OQ1（逾時後重掃、AWS 前一次工作仍在進行）與 OQ2（細節長度上限）在 Code Generation 計畫中由人決定。
