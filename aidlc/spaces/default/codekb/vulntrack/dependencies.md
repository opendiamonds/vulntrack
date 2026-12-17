# 依賴關係（Dependencies）

## 外部依賴（直接使用處）

版本見 `technology-stack.md`。

| 套件 | 使用的檔案 |
|---|---|
| hono | `src/app.ts`（含 `hono/route`、`hono/secure-headers`）、`src/web/layout.tsx`、`src/web/components.tsx`（`hono/jsx` 型別）、`src/web/routes/*`、`src/securityAgent/web/routes.tsx`、`src/analysisAgent/web/routes.tsx`（後兩者含 `hono/body-limit`）、`test/helpers/createTestApp.ts` |
| @hono/node-server | `src/server.ts`（`serve`）、`src/app.ts`（`serveStatic`，`public/`） |
| drizzle-orm | `src/db/*`、`src/registry/vulnRegistry.ts`、`src/securityAgent/drizzle/*`、`src/contracts/app.ts`（型別） |
| better-sqlite3 | `src/db/open.ts`、`src/contracts/app.ts`（型別） |
| zod | `src/web/listQuery.ts`、`src/web/trendsQuery.ts`、`src/securityAgent/report.ts`、`src/analysisAgent/web/routes.tsx`（問題驗證）、`src/soc/`、`src/contracts/soc.ts`（型別） |
| node:child_process、node:fs/promises、node:path、node:crypto | `src/securityAgent/adapters.ts`、`src/analysisAgent/claudeCodeRunner.ts`（兩者各自啟動子程序）、`scanService.ts` 與 `analysisAgent/service.ts`（`randomUUID`）、`scripts/scan-once.ts`、`src/db/open.ts` |

## 內部模組依賴

```mermaid
flowchart LR
  server[server.ts] --> app[app.ts]
  server --> db[db/]
  server --> registry[registry/]
  server --> seed[seed/]
  server --> sync[sync/]
  server --> github[github/]
  server --> settings[settings.ts]
  server --> logger[logger.ts]
  server --> sources[sources/]
  server --> soc[soc/]
  server --> sa_web[securityAgent/web/]
  app --> routes[web/routes/]
  app --> layout[web/layout.tsx]
  app --> sa_web
  routes --> layout
  routes --> paths[web/paths.ts]
  routes --> soc
  layout --> paths
  registry --> db
  registry --> triage[triage/]
  registry --> dates[dates.ts]
  settings --> config[config.ts]
  settings --> dates
  contracts[contracts/]
  app --> contracts
  registry --> contracts
  routes --> contracts
  contracts -.型別.-> sa_web
  sa_web --> layout
  sa_web --> paths
  sa_web --> sa_drz[securityAgent/drizzle/]
  sa_web --> sa_scan[securityAgent/scanService]
  sa_web --> sa_adp[securityAgent/adapters]
  sa_drz --> registry
  sa_drz --> db
  sa_scan --> sa_imp[securityAgent/importer]
  sa_scan --> sa_map[securityAgent/mapping]
  sa_scan --> sa_rep[securityAgent/report]
  sa_scan --> sa_url[securityAgent/targetUrl]
  sa_scan --> sa_ports[securityAgent/ports]
  sa_scan --> sa_crr[securityAgent/codeReviewRegistry]
  sa_imp --> sa_map
  sa_map --> sa_rep
  sa_adp --> sa_ports
  sa_adp --> sa_crr
  sa_adp --> sa_rep
  script[scripts/scan-once.ts] --> sa_scan
  script --> sa_adp
  server --> aa_web[analysisAgent/web/]
  server --> aa_run[analysisAgent/claudeCodeRunner]
  app --> aa_web
  aa_web --> layout
  aa_web --> paths
  aa_web --> aa_svc[analysisAgent/service]
  aa_web --> aa_mem[analysisAgent/memoryStore]
  aa_svc --> aa_prompt[analysisAgent/prompt]
  aa_svc --> aa_ports[analysisAgent/ports]
  aa_run --> aa_ports
  aa_svc --> contracts
  contracts -.型別.-> aa_web
  contracts -.型別.-> aa_types[analysisAgent/types]
  layout --> components[web/components.tsx]
```

文字版：`server.ts` 是唯一組裝所有核心模組的地方，也呼叫 `createScanWeb` 與 `createAnalysisAgentWeb`（並建立真 runner）；`app.ts` 依賴各路由、版面、contracts 與掃描頁、分析代理頁的 `register`。`src/analysisAgent/` 的核心（service、prompt、ports、types、memoryStore、claudeCodeRunner）只匯入核心的 contracts（`Result`、`Logger`、`VulnRegistry`、`Clock`、domain 型別），不匯入 `securityAgent/`；它的 `web/` 另外匯入 `web/layout`、`web/paths`。`contracts/app.ts` 以型別匯入 `AnalysisAgentWebDeps`，`contracts/logger.ts` 以型別匯入 `AgentFailureKind`（核心型別指向功能模組，僅型別）。`layout.tsx` 從 `components.tsx` 取 `SiteNav` 並轉匯出 `NavItem`。`registry/` 依賴 `db/`、`triage/`、`dates.ts`。`src/securityAgent/` 的領域模組（scanService、importer、mapping、report、targetUrl、ports、adapters、codeReviewRegistry）仍不匯入核心；只有它的 `web/` 與 `drizzle/` 子資料夾匯入核心的 contracts、版面、`registry` 與 `db` schema。`contracts/app.ts` 以型別匯入 `ScanWebDeps`（核心型別指向功能模組，僅型別）。

- 循環依賴：未發現執行期循環；`contracts/app.ts` ↔ `securityAgent/web/deps.ts`、`contracts/app.ts` ↔ `analysisAgent/web/createAnalysisAgentWeb.ts`、`contracts/logger.ts` ↔ `analysisAgent/types.ts` 都只有型別匯入。
- 測試依賴：`test/helpers/createTestApp.ts` 依賴 app、registry、seed、settings、sources、sync、soc store、`createScanWeb`、`createAnalysisAgentWeb` 與三個 fakes（GitHub client、logger、analysis runner）。

## Issue #49 預期的依賴變化

不需新增 npm 套件（也不能加前端框架或 build）。`public/agent-chat.js` 是瀏覽器端，只依賴瀏覽器內建 API（`fetch`、DOM），與伺服器端模組沒有匯入關係，只透過頁面上的 HTML 屬性與 JSON API 溝通。`eslint.config.js` 需要為它加 `globals.browser`。
