# 架構（Architecture）

## Architecture Analysis

### System Overview

單一 Node.js 程序：`src/server.ts` 讀 `.env` → 建立設定、示範 GitHub client、logger → 開 SQLite（`data/app.db`，WAL、`foreign_keys = ON`）→ `ensureSchema` → 空資料庫時載種子 → 組 `AppDeps` → `createApp(deps)` → 只在 `127.0.0.1:3000` 監聽。頁面以 Hono JSX 在伺服器端渲染，沒有前端 JavaScript。`src/securityAgent/` 是尚未接進 `AppDeps` 的獨立領域模組。

### Architectural Style

分層的模組化單體（modular monolith），採 ports-and-adapters：`src/contracts/` 定義介面與型別，具體實作在各資料夾，`createApp(deps)` 只從注入的 `deps` 取服務（`src/app.ts` 檔頭）。預期中的失敗以結果型別 `Result<T, R>`（`src/contracts/result.ts`）回傳，只有程式錯誤才 throw。

### Component Relationships

```mermaid
flowchart TB
  Browser["瀏覽器"] -->|HTTP| App["App Assembly<br/>src/app.ts"]
  Server["Server Bootstrap<br/>src/server.ts"] --> App
  Server --> DB["Database Layer<br/>src/db/"]
  App --> ListRoute["List Route<br/>GET /"]
  App --> SyncRoute["Sync Route<br/>POST /sync"]
  App --> Static["serveStatic<br/>public/"]
  ListRoute --> Layout["Web Layout"]
  ListRoute --> Registry["VulnRegistry"]
  ListRoute --> Sources["SourceCatalog"]
  SyncRoute --> Sync["SkeletonSync"]
  Sync --> GitHub["DemoGitHubClient"]
  Sync --> Registry
  Sync --> Settings["Settings and Clock"]
  Registry --> Triage["TriageRules"]
  Registry --> DB
  Seed["SeedData"] --> Registry
  ScanSvc["Scan Service"] --> Importer["Scan Importer"]
  ScanSvc --> Adapters["Scan Adapters"]
  ScanSvc --> CRR["Code Review Registry"]
  Importer --> Mapping["Finding Mapping"]
  ScanSvc --> Report["Report Parser"]
  Script["Dev Scripts<br/>scan-once.ts"] --> ScanSvc
```

文字版：瀏覽器只與 `createApp` 組出的 Hono app 溝通；app 依序套用安全標頭、錯誤處理，註冊列表與同步兩個路由，最後是靜態檔 catch-all。列表路由讀 `VulnRegistry`，同步路由經 `SkeletonSync` 呼叫示範 GitHub client 後寫回 `VulnRegistry`；`VulnRegistry` 是唯一讀寫 `vulnerabilities` 表的元件，寫入時以 `TriageRules` 算優先級與期限。AWS Security Agent 掃描模組自成一組（Scan Service → Adapters／Importer／Report／Mapping／Code Review Registry），目前只由 `scripts/scan-once.ts` 使用，與 HTTP 及資料庫沒有連線。

### Data Flow

- 讀：`GET /` → `parseListQuery`（zod，不合法欄位忽略）→ `registry.list()` → JSX（自動跳脫）→ HTML。
- 寫：`POST /sync` → `settings.github()` → `githubClient.listOpenDependabotAlerts()` → 全部讀完才寫 → `registry.create(..., "sync")` → 303 重導到 `buildNoticeUrl(...)`，畫面依代碼查固定訊息（`contracts/notices.ts`）。
- 掃描：URL 白名單驗證 → 建「進行中」紀錄 → 背景 clone／審查（60 分鐘逾時）→ `parseReport`（1 MB、JSON、zod）→ `toCandidates`（只取 ACTIVE、去重）→ `importScanResult` 單一交易寫入 → 一定清理 `data/scans/<scanId>/`。

### Key Design Decisions

- **路由擴充點**：每個路由模組匯出 `register(app: Hono, deps: AppDeps)`，在 `src/app.ts` 的 `serveStatic` 之前加一行呼叫（NFR7.4）。`AppDeps` 只新增欄位，不改既有欄位。
- **建表方式**：不做 migration；`ensureSchema` 以 `src/db/schema/index.ts` 的 `registeredTables` 為唯一來源，表不存在就 `CREATE TABLE`，缺欄位就 `ADD COLUMN`，索引 `CREATE [UNIQUE] INDEX IF NOT EXISTS`，全部在一個 transaction。不支援 CHECK、帶 WHERE 的索引、運算式索引與 generated 欄位，會丟 `SchemaUpgradeError`。
- **單一寫入者**：`vulnerabilities` 只由 `VulnRegistry` 讀寫（ADR-002）；優先級與期限寫入時算好存下（ADR-008）。
- **安全標頭**：全域 `secureHeaders`，CSP `default-src 'self'`、`script-src 'none'`、`form-action 'self'`、`frame-ancestors 'none'`；不使用 inline style、`raw()`。
- **相對網址**：頁面中的站內網址由 `rootPrefix(c.req.path)` 算出（`/`、`/soc` → `./`；`/soc/1` → `../`），讓程式編輯器轉址前綴下也能運作（FR9.1）。重導網址目前仍由 `buildNoticeUrl` 組成 `/?…`。
- **紀錄**：`LogEvent` 是固定欄位的封閉聯集，型別上放不進自由文字（NFR9.2）。
- **錯誤**：`app.onError` 回 500 繁中錯誤頁，只記錯誤類別與路由樣式；沒有自訂 `notFound`。
- 選擇與替代方案：模組化單體＋port 注入（替代：每功能獨立服務，因只在本機執行、技術棧固定而不採用）；啟動時 `ensureSchema`（替代：drizzle-kit migration，`vision.md` §7 明定「不做 migration」）。

### Improvement Opportunities

- 為未知路徑加繁中 `notFound` 頁（Issue #18 AC12 需要）。
- 把 `src/securityAgent/` 接上 Drizzle store、`AppDeps` 與路由，並統一 `Severity`／狀態型別。
- `buildNoticeUrl` 改為相對網址，與 FR9.1 一致。
- `VulnRegistry.list()` 實作篩選（U4）。

## Interaction Diagrams

### 同步 GitHub（POST /sync）

```mermaid
sequenceDiagram
  participant B as 瀏覽器
  participant R as Sync Route
  participant S as SkeletonSync
  participant St as Settings
  participant G as GitHubClient
  participant V as VulnRegistry
  B->>R: POST /sync
  R->>S: run(today)
  S->>St: github()
  alt 未設定 token 或 repo
    S-->>R: fail(github_not_configured)
    R-->>B: 303 /?notice=no_token
  else 已設定
    S->>G: listOpenDependabotAlerts()
    alt GitHub 錯誤
      S-->>R: fail(reason)
      R-->>B: 303 /?notice=sync_error&reason=…
    else 成功
      S->>V: existsBySourceKey / create(…, "sync")
      S-->>R: ok(added, fixed, saUnset)
      R-->>B: 303 /?notice=sync&added=…
    end
  end
```

文字版：瀏覽器送出同步表單；路由呼叫 `SkeletonSync.run`。未設定 GitHub 時直接重導帶 `no_token`；GitHub 回錯誤時不寫入、重導帶 `sync_error`；成功時以來源網址去重後寫入一筆待分級漏洞，重導帶新增筆數。預期中的失敗一律 303，不回 500。

### 上傳 AWS Security Agent 報告（ScanService.upload，尚無 HTTP 路由）

```mermaid
sequenceDiagram
  participant C as 呼叫端（未來路由／scan-once）
  participant Svc as ScanService
  participant P as Report Parser
  participant M as Finding Mapping
  participant I as Scan Importer
  participant Store as ScanImportStore
  C->>Svc: upload(targetUrl, reportText)
  Svc->>Svc: parseTargetUrl（白名單）
  Svc->>P: parseReport（1 MB → JSON → zod）
  alt 不合格
    Svc-->>C: ok:false, reason
  else 合格
    Svc->>M: toCandidates（ACTIVE、去重）
    Svc->>Store: createRunning
    Svc->>I: importScanResult
    I->>Store: findExistingDedupKeys / finish（單一交易）
    Svc-->>C: ok:true, record
  end
```

文字版：呼叫端先以 `readReportUpload` 從表單 Blob 取得文字（超過 1 MB 不讀），交給 `upload`。服務驗證 URL 與報告，對應成待匯入候選並去重，建立紀錄後以單一交易寫入；任何驗證失敗都回原因代碼，不寫入。這是 Issue #18「SOC 通報上傳」可以參考的解析與驗證流程。
