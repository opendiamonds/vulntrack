# 架構（Architecture）

## Architecture Analysis

### System Overview

單一 Node.js 程序：Hono 伺服器在 `127.0.0.1:3000` 以 Hono JSX 做伺服器端渲染，資料存在本機 SQLite（`data/app.db`，Drizzle ORM＋better-sqlite3）。瀏覽器端沒有 JavaScript，只有一份手寫 `public/style.css`。GitHub 以 `GitHubClient` 介面注入；骨架階段一律使用不連網的示範 client（`src/server.ts:61-62`）。AWS Security Agent 掃描的領域模組（`src/securityAgent/`）已在程式中，但尚未註冊進 `createApp`／`AppDeps`，不在執行路徑上。

### Architectural Style

模組化單體（modular monolith），伺服器端渲染。證據：單一 `package.json`、單一進入點 `src/server.ts`、所有服務在 `createApp(deps)` 由依賴物件注入（`src/app.ts:17`、`src/contracts/app.ts:17-26`）。分層方式是「介面集中在 `src/contracts/`、實作各自一個資料夾」。

### Component Relationships

```mermaid
flowchart LR
  Browser["瀏覽器"] -->|HTTP| App["App Assembly<br/>createApp"]
  Server["Server Bootstrap"] --> App
  App --> ListRoute["List Route<br/>GET /"]
  App --> SyncRoute["Sync Route<br/>POST /sync"]
  App --> Static["Stylesheet<br/>public/style.css"]
  ListRoute --> Layout["Web Layout"]
  ListRoute --> Registry["VulnRegistry"]
  ListRoute --> Sources["SourceCatalog"]
  SyncRoute --> Sync["SkeletonSync"]
  Sync --> Settings["Settings and Clock"]
  Sync --> GitHub["DemoGitHubClient"]
  Sync --> Registry
  Sync --> Logger["Logger"]
  Registry --> Triage["TriageRules"]
  Registry --> DB["Database Layer<br/>data/app.db"]
  Server --> Seed["SeedData"]
  Seed --> Registry
  SA["Security Agent Module<br/>（尚未接線）"]
```

文字版（Security Agent Module 尚未接上任何元件，圖中為孤立節點）：瀏覽器呼叫 App Assembly；它掛上列表路由、同步路由與靜態樣式表。列表路由從 VulnRegistry 讀漏洞，以 Web Layout 與 SourceCatalog 輸出頁面。同步路由呼叫 SkeletonSync，後者檢查設定、向 GitHub client 取警示、寫入 VulnRegistry 並記 log。VulnRegistry 寫入前以 TriageRules 算優先級與期限，資料存於 Database Layer。Server Bootstrap 啟動時以 SeedData 經 VulnRegistry 載入種子。元件細節見 `component-inventory.md`。

### Data Flow

1. 啟動：讀 `.env` → 建設定與 GitHub client → 開資料庫 → `ensureSchema` 建表／補欄位 → 空資料庫載入種子 → 監聽（`src/server.ts:54-110`）。
2. 讀取：`GET /` → `registry.list()` → 依優先級（待分級最後）、期限、id 排序 → JSX 渲染。
3. 寫入：`POST /sync` → 先完成全部讀取，失敗就不寫入；成功時寫入一筆並 303 重導回列表，訊息只以代碼與數字放在網址上（`src/contracts/notices.ts`）。

### Key Design Decisions

- **依賴注入**：路由只從 `deps` 取服務，測試以假 client、記憶體 DB、固定日期組出同一個 app（`test/helpers/createTestApp.ts`）。
- **優先級寫入時算好存下**：呼叫端不能指定 priority／dueDate（`src/registry/vulnRegistry.ts:73-79`）。
- **Result 物件**：預期中的失敗回 `{ ok: false, reason }`，只有程式錯誤才 throw（`src/contracts/result.ts`）。
- **啟動時建表、不做 migration**：以 Drizzle schema 為唯一來源，只會 CREATE TABLE 或 ADD COLUMN（`src/db/ensureSchema.ts`）。
- **安全預設**：只監聽 127.0.0.1、嚴格 CSP（禁止 script）、token 不保存於設定物件、log 事件為固定欄位型別（`src/app.ts:22-40`、`src/settings.ts`、`src/contracts/logger.ts`）。
- **相對網址**：頁內連結由請求路徑算出相對前綴，以支援編輯器的轉址網址（`src/web/paths.ts`）；`rootPrefix("/systems")` 回 `./`（`src/web/paths.ts:13-17`）。
- **路由擴充點**：`src/app.ts:49-50` 以 `registerX(app, deps)` 逐一註冊路由，`serveStatic` 必須留在最後（`src/app.ts:52`）；檔頭（`src/app.ts:2-3`）約定新頁面放在 `src/web/routes/*.tsx` 並在此加一行。`AppDeps`（`src/contracts/app.ts:17-26`）依 NFR7.4 只允許新增欄位。
- **單一資料擁有者**：`VulnRegistry` 是唯一讀寫漏洞表的元件（`src/contracts/registry.ts:2`、ADR-002）；新的讀取需求（例如彙總）應擴充這個介面，不在路由直接查 `deps.db`。
- **導覽型別**：`NavItem`（`src/web/layout.tsx:18`）目前只有 `"list"`，決定哪個導覽項帶 `aria-current="page"`；`Layout` 也用於 500 錯誤頁，改動會影響每一頁。

### Improvement Opportunities

見 `code-quality-assessment.md` 的技術債清單（`list()` 忽略篩選與分頁且無彙總查詢、重導網址非相對、缺 404 頁與詳細頁路由、尚無真正的 GitHub client、Security Agent 模組未接線）。

## Interaction Diagrams

### 同步 GitHub（POST /sync）

```mermaid
sequenceDiagram
  participant B as 瀏覽器
  participant R as Sync Route
  participant S as SkeletonSync
  participant C as DemoGitHubClient
  participant V as VulnRegistry
  B->>R: POST /sync
  R->>S: run(today)
  S->>S: settings.github()
  alt 未設定 token 或 repo
    S-->>R: fail github_not_configured
    R-->>B: 303 /?notice=no_token
  else 已設定
    S->>C: listOpenDependabotAlerts()
    alt 取資料失敗
      C-->>S: fail reason
      S-->>R: fail reason
      R-->>B: 303 /?notice=sync_error&reason=...
    else 成功
      C-->>S: ok alerts
      S->>V: existsBySourceKey(dependabot, url)
      S->>V: create(第一則警示, sync)
      S-->>R: ok added, fixed=0
      R-->>B: 303 /?notice=sync&added=N&fixed=0
    end
  end
  B->>R: GET /?notice=...
```

文字版：瀏覽器送出同步；未設定 token／repo 時直接重導並顯示橘色提示，不呼叫 GitHub。已設定時取回 Dependabot 警示，失敗則不寫入、重導並顯示紅色錯誤；成功時只處理第一則警示，尚未匯入過才寫入為「待分級」，再重導回列表顯示綠色成功訊息。

### 檢視漏洞列表（GET /）

```mermaid
sequenceDiagram
  participant B as 瀏覽器
  participant L as List Route
  participant V as VulnRegistry
  participant D as Database Layer
  B->>L: GET /?notice=...
  L->>L: parseListQuery（zod，不合法欄位忽略）
  L->>V: list(filters, 1, today)
  V->>D: SELECT ... ORDER BY 優先級, 期限, id
  D-->>V: rows
  V-->>L: items
  L-->>B: 200 HTML（版面＋訊息區＋表格或空狀態）
```

文字版：列表路由先驗證查詢參數，再向 VulnRegistry 取全部漏洞（目前不篩選、不分頁），渲染為帶訊息區與表格的繁體中文頁面；沒有資料時顯示「目前沒有漏洞」。
