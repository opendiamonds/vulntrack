# 架構（Architecture）

## Architecture Analysis

### System Overview

單一 Node.js 程序：`src/server.ts` 讀 `.env` → 建立設定、示範 GitHub client、logger → 開 SQLite（`data/app.db`，WAL、`foreign_keys = ON`）→ `ensureSchema` → 空資料庫時載種子 → `createScanWeb(...)` 組掃描頁依賴並把殘留的進行中掃描標為中斷 → 組 `AppDeps` → `createApp(deps)` → 只在 `127.0.0.1:3000` 監聽。頁面以 Hono JSX 在伺服器端渲染，沒有前端 JavaScript（CSP `script-src 'none'`）。`src/securityAgent/` 的上傳報告與掃描紀錄已接進 `AppDeps.scans`；自動掃描仍只由 `scripts/scan-once.ts` 使用。

### Architectural Style

分層的模組化單體（modular monolith），採 ports-and-adapters：`src/contracts/` 定義介面與型別，具體實作在各資料夾，`createApp(deps)` 只從注入的 `deps` 取服務（`src/app.ts` 檔頭）。預期中的失敗以結果型別回傳（核心用 `Result<T, R>`，`src/securityAgent/` 用各自的 `{ ok, reason | error }`），只有程式錯誤才 throw。功能模組可自帶網頁層：`src/securityAgent/web/` 匯出 `register` 與組裝函式 `createScanWeb`，由 `app.ts`／`server.ts` 接上。

### Component Relationships

```mermaid
flowchart TB
  Browser["瀏覽器"] -->|HTTP| App["App Assembly<br/>src/app.ts"]
  Server["Server Bootstrap<br/>src/server.ts"] --> App
  Server --> DB["Database Layer<br/>src/db/"]
  Server --> ScanWeb["Scan Web Routes<br/>createScanWeb"]
  App --> ListRoute["List Route<br/>GET /"]
  App --> SyncRoute["Sync Route<br/>POST /sync"]
  App --> SystemsRoute["Systems Route<br/>GET /systems"]
  App --> SocRoute["SOC Route<br/>/soc"]
  App --> ScanWeb
  App --> DetailRoute["Detail Route<br/>/vulns/:id"]
  App --> NotFound["Not Found Pages"]
  App --> Static["serveStatic<br/>public/"]
  ListRoute --> Registry["VulnRegistry"]
  DetailRoute --> Registry
  SystemsRoute --> Registry
  SocRoute --> Soc["SOC Report Module"]
  SocRoute --> Registry
  SyncRoute --> Sync["SkeletonSync"]
  Sync --> GitHub["DemoGitHubClient"]
  Sync --> Registry
  ScanWeb --> ScanSvc["Scan Service"]
  ScanWeb --> ScanStore["Scan Store (Drizzle)"]
  ScanStore --> Registry
  ScanSvc --> Importer["Scan Importer"]
  ScanSvc --> Adapters["Scan Adapters"]
  ScanSvc --> CRR["Code Review Registry"]
  Importer --> Mapping["Finding Mapping"]
  ScanSvc --> Report["Report Parser"]
  Registry --> Triage["TriageRules"]
  Registry --> DB
  Script["Dev Scripts<br/>scan-once.ts"] --> ScanSvc
```

文字版：瀏覽器只與 `createApp` 組出的 Hono app 溝通；app 依序套用安全標頭、錯誤處理，再註冊列表、同步、受影響系統、SOC、掃描、詳細頁、`/vulns/:id/*` 萬用 404，最後是靜態檔與全站 `notFound`。所有讀寫漏洞的路徑都經 `VulnRegistry`（唯一讀寫 `vulnerabilities` 表的元件，寫入時以 `TriageRules` 算優先級與期限）。掃描頁由 `createScanWeb` 組出：上傳時 `ScanService.uploadForSystem` 解析報告，`DrizzleScanStore` 在單一交易中透過 `VulnRegistry` 建立漏洞並寫掃描紀錄。自動掃描（Adapters：git、Claude Code）在網頁上以停用狀態建立，只有 `scripts/scan-once.ts` 會真的執行。

### Data Flow

- 讀：`GET /` → `parseListQuery`（zod，不合法欄位忽略）→ `registry.list()` → JSX（自動跳脫）→ HTML。`GET /systems` → `registry.summarizeOpenBySystem()`。
- 寫（同步）：`POST /sync` → `settings.github()` → `githubClient.listOpenDependabotAlerts()` → 全部讀完才寫 → `registry.create(..., "sync")` → 303 重導到 `buildNoticeUrl(...)`。
- 寫（上傳報告）：`POST /scans/upload`（`bodyLimit` 1 MB + 64 KB）→ `parseBody` → 系統必須在 `systems()` 清單中 → `readReportUpload` → `uploadForSystem` → 303 `./<scanId>?notice=upload_done`；預期錯誤 400 重畫表單，寫入失敗 500。
- 自動掃描（只有 scan-once）：URL 白名單驗證 → 建「進行中」紀錄 → 背景 clone／審查（60 分鐘逾時）→ `parseReport` → `toCandidates` → `importScanResult` 單一交易寫入 → 一定清理 `data/scans/<scanId>/`。
- 背景工作的狀態只存在紀錄中；頁面不輪詢，進行中時提示「完成後重新整理即可看到結果」。

### Key Design Decisions

- **路由擴充點**：每個路由模組匯出 `register(app: Hono, deps: AppDeps)`，在 `src/app.ts` 的 `registerVulnNotFound` 與 `serveStatic` 之前加一行呼叫（NFR7.4）。`AppDeps` 只新增欄位，不改既有欄位。
- **功能模組的組裝函式**：`createScanWeb(options)` 回 `{ deps, store }`，`server.ts` 與 `test/helpers/createTestApp.ts` 共用，讓測試與正式執行走同一條組裝路徑。
- **建表方式**：不做 migration；`ensureSchema` 以 `registeredTables` 為唯一來源（掃描的 `scans`、`scan_vulnerabilities` 定義在 `src/securityAgent/drizzle/schema.ts`；本次未重讀 `src/db/`）；不支援 CHECK、帶 WHERE 的索引、運算式索引與 generated 欄位。
- **單一寫入者**：`vulnerabilities` 只由 `VulnRegistry` 讀寫（ADR-002）；掃描 store 也透過它建立漏洞。
- **安全標頭**：全域 `secureHeaders`，CSP `default-src 'self'`、`script-src 'none'`、`form-action 'self'`、`frame-ancestors 'none'`；不使用 inline style、`raw()`。
- **相對網址**：站內網址由 `rootPrefix(c.req.path)` 算出；POST 後的 303 也用相對網址（`./soc/<id>`、`./<scanId>`）。`buildNoticeUrl` 仍產生 `/?…`。
- **子程序**：一律 `execFile` 參數陣列、不經 shell；環境變數經 `scrubbedEnv()` 去掉 GitHub token；被掃描 repo 的 Claude Code 設定檔先刪除（`src/securityAgent/adapters.ts`）。
- **紀錄**：`LogEvent` 是固定欄位的封閉聯集，`formatLogEvent` 是窮舉 switch（NFR9.2）。
- **錯誤**：`app.onError` 回 500 繁中錯誤頁；`app.notFound` 回全站繁中 404。
- 選擇與替代方案：模組化單體＋port 注入（替代：每功能獨立服務，因只在本機執行、技術棧固定而不採用）；啟動時 `ensureSchema`（替代：drizzle-kit migration，`vision.md` §7 明定「不做 migration」）。

### Improvement Opportunities

- 讀取 `SECURITY_AGENT_ENABLED` 並把自動掃描接上網頁（目前 `createScanWeb` 寫死停用）。
- 把子程序呼叫（execFile 包裝、外層 JSON 解析、ENOENT 判斷）抽成可共用的小模組；目前都是 `adapters.ts` 的私有函式。
- 統一 `Severity`／結果型別與相對匯入副檔名。
- `buildNoticeUrl` 改為相對網址；`VulnRegistry.list()` 實作篩選（U4）。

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

### 上傳報告到系統（POST /scans/upload）

```mermaid
sequenceDiagram
  participant B as 瀏覽器
  participant R as Scan Web Routes
  participant Svc as ScanService
  participant P as Report Parser
  participant Store as DrizzleScanStore
  participant V as VulnRegistry
  B->>R: POST /scans/upload（multipart）
  R->>R: bodyLimit、parseBody、系統在清單中
  alt 表單或檔案不合格
    R-->>B: 400 重畫表單
  else 合格
    R->>Svc: uploadForSystem(system, text)
    Svc->>P: parseReport（1 MB → JSON → zod）
    Svc->>Store: createRunning
    Svc->>Store: findExistingDedupKeys / finish（單一交易）
    Store->>V: create(…)
    alt 寫入失敗
      Svc-->>R: ok:false, store_failed
      R-->>B: 500 重畫表單
    else 成功
      Svc-->>R: ok:true, record
      R-->>B: 303 ./<scanId>?notice=upload_done
    end
  end
```

文字版：路由先以 `bodyLimit` 擋過大的請求，解析表單，系統必須是資料庫中已有的受影響系統；報告不合格回 400 並保留已選系統。服務驗證報告、建立進行中紀錄，store 在單一交易中經 `VulnRegistry` 建立漏洞並完成紀錄；寫入失敗時盡力把紀錄改為失敗並回 500。成功以 303 相對重導到該次紀錄頁（PRG）。

### 自動掃描的背景執行（ScanService.start，網頁上尚未啟用）

```mermaid
sequenceDiagram
  participant C as 呼叫端（scan-once）
  participant Svc as ScanService
  participant Store as ScanImportStore
  participant Cl as RepoCloner
  participant Ru as ScanRunner
  C->>Svc: start(url)
  Svc->>Svc: enabled？設定齊全？白名單？running？
  Svc->>Svc: running = true（第一個 await 之前）
  Svc->>Store: createRunning
  Svc-->>C: ok:true, scanId, done（背景 Promise）
  Svc->>Cl: clone(target, dir, signal)
  Svc->>Ru: run(dir, codeReviewId, signal)
  alt 逾時（setTimeout → abort）
    Svc->>Store: finish(timed_out)
  else 成功或失敗
    Svc->>Store: finish(completed / failed)
  end
  Svc->>Svc: 清理工作目錄；finally running = false
```

文字版：`start` 依序檢查啟用、設定、URL、是否已有掃描在跑，先上鎖再建立進行中紀錄，立即回傳 `done`（不會 reject）。背景以 `AbortController` 與計時器控制逾時，每一步以 `withAbort` 包住；任何結果都寫成紀錄，失敗只留原因類別，最後清理目錄並解鎖。這是 Issue #20「背景、單一執行、逾時」可參考的形狀。
