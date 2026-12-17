# Architecture — VulnTrack

## Architecture Analysis

### System Overview

VulnTrack 是單一 Node.js 程序的伺服器端渲染（SSR）網頁應用：Hono 處理 HTTP、Hono JSX 產生 HTML、Drizzle ORM 透過 better-sqlite3 讀寫本機 `data/app.db`。沒有前端 JavaScript（CSP `script-src 'none'`），所有互動都是 HTML 表單 POST 後以 303 重導或重畫頁面。外部系統（GitHub、git、Claude Code + AWS Security Agent plugin）一律經由介面（port）注入，測試換成假實作。

### Architectural Style

**模組化單體（modular monolith）＋ ports and adapters**，證據：

- 單一套件、單一程序（`src/server.ts` 組裝並 `serve()`）。
- `src/contracts/` 集中定義所有元件介面（C1～C15 編號），實作分散在 `src/registry/`、`src/triage/`、`src/status/`、`src/sync/`、`src/github/`、`src/securityAgent/`。
- 組裝根（composition root）：`src/server.ts` 建立依賴 → `AppDeps` → `createApp(deps)`；路由只從 `deps` 取服務（`src/app.ts` 檔頭）。
- 每個畫面模組匯出 `register(app, deps)`，在 `createApp` 加一行呼叫（NFR7.4）。
- 純規則層（`triageRules`、`statusWorkflow`）不碰資料庫、時鐘與網路。
- 單一寫入者：`VulnRegistry` 是唯一讀寫 `vulnerabilities` 表的元件（ADR-002）；掃描模組也經由它寫入漏洞。

### Component Relationships

```mermaid
flowchart TD
  Server["server.ts<br/>組裝根"] --> App["app.ts<br/>createApp"]
  Server --> Settings["settings.ts<br/>AppSettings / Clock"]
  Server --> DemoGH["github/demoGitHubClient"]
  Server --> DB["db/open + ensureSchema"]
  Server --> Seed["seed/seedData"]
  Server --> ScanWebDeps["securityAgent/web/createScanWebDeps"]
  App --> ListRoute["web/routes/list"]
  App --> SyncRoute["web/routes/sync"]
  App --> ScanRoutes["securityAgent/web/routes"]
  App --> DetailRoute["web/routes/detail"]
  App --> NotFound["web/routes/vulnNotFound"]
  App --> Static["serveStatic public/"]
  ListRoute --> Registry["registry/vulnRegistry"]
  DetailRoute --> Registry
  SyncRoute --> Sync["sync/skeletonSync"]
  Sync --> DemoGH
  Sync --> Registry
  Seed --> Registry
  ScanRoutes --> ScanService["securityAgent/scanService"]
  ScanService --> Importer["securityAgent/importer + mapping + report"]
  Importer --> ScanStore["securityAgent/drizzle/scanStore"]
  ScanStore --> Registry
  ScanStore --> DB
  Registry --> Triage["triage/triageRules"]
  Registry --> Sources["sources/sourceCatalog"]
  Registry --> DB
  Status["status/statusWorkflow"] --> Triage
  ListRoute --> Layout["web/layout + paths"]
  DetailRoute --> Layout
  ScanRoutes --> Layout
```

文字版：`server.ts` 建立設定、示範 GitHub client、資料庫、種子資料與掃描依賴，交給 `createApp`。`createApp` 依序註冊列表、同步、掃描、詳細頁、萬用 404 與靜態檔。列表與詳細頁讀 `VulnRegistry`；同步經 `skeletonSync` 呼叫 GitHub client 後寫入 `VulnRegistry`；掃描頁經 `ScanService` → importer → `DrizzleScanStore`，漏洞仍經 `VulnRegistry` 寫入。`VulnRegistry` 寫入時呼叫 `triageRules` 算優先級與期限。`statusWorkflow` 目前沒有被任何路由使用。

### Data Flow

1. **讀取**：HTTP 請求 → 路由 → `deps.registry.list()` / `getById()` → Drizzle 查詢 → JSX 渲染（文字自動跳脫）→ HTML。
2. **寫入（漏洞）**：來源（種子、同步、掃描匯入，之後的表單）→ `NewVulnerabilityInput` → `VulnRegistry.create(input, today, origin)` → 驗證必填、日期、來源、初始狀態 → `computePriority` + `computeDueDate` → INSERT。
3. **結果回報**：預期中的失敗以 `Result`（`{ ok: false, reason, fields? }`）往回傳；路由轉成 303 重導（網址只帶代碼與非負整數，`buildNoticeUrl`）或 400 重畫表單；程式錯誤由 `app.onError` 回 500 一般錯誤頁並記錄錯誤類別與路由樣式。
4. **啟動**：`.env` → 設定 → 開 DB（WAL、foreign_keys）→ `ensureSchema`（CREATE／ADD COLUMN／CREATE INDEX，單一交易）→ 空 DB 時種子 → 把上次殘留的 running 掃描標為 interrupted → 只監聽 127.0.0.1:3000。

### Key Design Decisions

| 決策 | 內容 | 影響 |
|---|---|---|
| ADR-002 單一寫入者 | 只有 `VulnRegistry` 讀寫漏洞表 | 新增 `update` 等操作都要加在 contracts 與 registry；掃描模組不能直接寫漏洞表 |
| ADR-008 寫入時計算 | `priority`、`dueDate` 在寫入時算好存下，不在讀取時算 | 編輯分級欄位或發現日時必須重算；列表排序直接用欄位 |
| ADR-004 全有或全無同步 | 先取回所有 GitHub 資料，失敗就不寫入 | 同步失敗不留下部分資料 |
| 結果型別取代例外 | `Result<T, R>`、`fail`、`failAll`；錯誤代碼與繁中訊息分開（`*Messages.ts`） | 表單錯誤摘要可由 `fields` 與訊息表組出 |
| 路由順序 | `/vulns/:id/*` 萬用 404 也比對 `/vulns/:id` 本身 | `/vulns/new` 要在 `registerDetail` 之前；`/vulns/:id` 的 GET／POST 子路由要在 `registerVulnNotFound` 之前 |
| 相對網址 | 頁面內所有站內網址由 `rootPrefix(c.req.path)` 算出 | 新頁面與表單 `action` 也要用相對前綴，轉址網址下才可用 |
| 安全標頭 | 全站 CSP（`default-src 'self'`、`script-src 'none'`、`form-action 'self'`）、`X-Frame-Options: DENY`、`no-referrer` | 不能用 inline style、`<style>` 或 JavaScript；CSRF 為已接受風險 |
| schema 自動補齊 | `ensureSchema` 只建表、補欄位、建索引，不刪改 | 新欄位必須可為空或有常數預設值 |
| 外部依賴以 port 注入 | GitHub client、cloner、runner、workspace、clock、logger 皆可替換 | 測試完全不連外 |

### Improvement Opportunities

- `VulnRegistry.list()` 尚未實作篩選與分頁，而掃描模組的 `listSystems()`、`createdVulnerabilities()` 每次取全表；資料量小時可接受，U4 時可加專用查詢。
- 掃描模組有自己的 `Severity` 與狀態字面值，與 `contracts/domain.ts` 不同，靠對照表轉換；可考慮統一。
- `StatusWorkflow` 已完成但沒有接上畫面與 `status_changes` 表（U6）。
- 沒有 CSRF 防護；若要加，在 `app.ts` 的 secureHeaders 之後加只檢查 POST 的 middleware。

## Interaction Diagrams

### 1. 開啟列表（GET /）

```mermaid
sequenceDiagram
  participant B as 瀏覽器
  participant L as list.tsx
  participant Q as listQuery (zod)
  participant R as VulnRegistry
  participant D as SQLite
  B->>L: GET /?notice=sync&added=1
  L->>Q: parseListQuery(query)
  Q-->>L: 合法欄位（不合法者為 undefined）
  L->>R: list({untriaged:false}, 1, today)
  R->>D: SELECT ... ORDER BY priority IS NULL, priority, due_date, id
  D-->>R: rows
  R-->>L: { items, total }
  L-->>B: 200 HTML（NoticeArea + 表格）
```

文字版：列表路由先以 zod 解析查詢參數（單一欄位不合法只忽略該欄位），再向 `VulnRegistry` 取全部漏洞並渲染。

### 2. 同步 GitHub（POST /sync）

```mermaid
sequenceDiagram
  participant B as 瀏覽器
  participant S as sync.ts
  participant Y as skeletonSync
  participant G as GitHubClient
  participant R as VulnRegistry
  B->>S: POST /sync
  S->>Y: run(today)
  Y->>Y: settings.github() 未設定 → fail(github_not_configured)
  Y->>G: listOpenDependabotAlerts()
  G-->>Y: Result<alerts>
  Y->>R: existsBySourceKey("dependabot", url)
  Y->>R: create(mapDependabotAlert(first), today, "sync")
  Y-->>S: ok({added, fixed:0, securityAgentAccountUnset})
  S-->>B: 303 → /?notice=sync&added=1&fixed=0[&sa_unset=1]
```

文字版：同步先檢查設定，再取警示；任何失敗都以 notice 代碼重導（`no_token`、`sync_error&reason=…`），不回 500。

### 3. 上傳 AWS Security Agent 報告（POST /scans/upload）

```mermaid
sequenceDiagram
  participant B as 瀏覽器
  participant W as scan routes
  participant SV as ScanService
  participant I as importer
  participant ST as DrizzleScanStore
  participant R as VulnRegistry
  B->>W: POST /scans/upload (multipart: system, report)
  W->>W: bodyLimit、parseBody、system 在清單內、readReportUpload
  W->>SV: uploadForSystem(system, text)
  SV->>SV: parseReport (1 MB, JSON, zod)
  SV->>ST: createRunning(record)
  SV->>I: importCompleted(candidates)
  I->>ST: findExistingDedupKeys
  I->>ST: finish(record, toCreate)
  ST->>R: create(..., "sync")（同一交易）
  ST-->>SV: ScanRecord
  SV-->>W: ok({record})
  W-->>B: 303 → ./<scanId>?notice=upload_done&added=n
```

文字版：表單錯誤回 400 並重畫表單；寫入失敗時整批不寫入、紀錄改為 failed（other），回 500 表單。

### 4. 預定：新增漏洞表單（本工作，尚未實作）

```mermaid
sequenceDiagram
  participant B as 瀏覽器
  participant F as 表單路由（新）
  participant Z as zod 表單 schema（新）
  participant C as SourceCatalog
  participant R as VulnRegistry
  B->>F: GET /vulns/new
  F->>C: listManualSources()
  F-->>B: 200 表單
  B->>F: POST /vulns (urlencoded)
  F->>Z: 驗證欄位
  Z-->>F: 欄位錯誤 → 400 重畫表單＋錯誤摘要
  F->>R: create(input, today, "user")
  R-->>F: fail(reason, fields) → 400 重畫 / ok(vuln)
  F-->>B: 303 → 詳細頁（相對網址）
```

文字版：這是依既有元件推得的接點，不是既有程式。編輯（`GET /vulns/:id/edit`、`POST /vulns/:id`）還需要 `VulnRegistry` 新增更新方法，目前不存在。
