# 依賴關係（Dependencies）

## 外部依賴（直接使用處）

版本見 `technology-stack.md`。

| 套件 | 使用的檔案 |
|---|---|
| hono | `src/app.ts`、`src/web/layout.tsx`、`src/web/routes/*`、`src/securityAgent/web/routes.tsx`（含 `hono/body-limit`）、`test/helpers/createTestApp.ts` |
| @hono/node-server | `src/server.ts`（`serve`）、`src/app.ts`（`serveStatic`） |
| drizzle-orm | `src/db/*`、`src/registry/vulnRegistry.ts`、`src/securityAgent/drizzle/*`、`src/contracts/app.ts`（型別） |
| better-sqlite3 | `src/db/open.ts`、`src/contracts/app.ts`（型別） |
| zod | `src/web/listQuery.ts`、`src/securityAgent/report.ts`、`src/soc/`、`src/contracts/soc.ts`（型別） |
| node:child_process、node:fs/promises、node:path、node:crypto | `src/securityAgent/adapters.ts`（只有它啟動子程序）、`scanService.ts`（`randomUUID`）、`scripts/scan-once.ts`、`src/db/open.ts` |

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
```

文字版：`server.ts` 是唯一組裝所有核心模組的地方，也呼叫 `createScanWeb`；`app.ts` 依賴各路由、版面、contracts 與掃描頁的 `register`。`registry/` 依賴 `db/`、`triage/`、`dates.ts`。`src/securityAgent/` 的領域模組（scanService、importer、mapping、report、targetUrl、ports、adapters、codeReviewRegistry）仍不匯入核心；只有它的 `web/` 與 `drizzle/` 子資料夾匯入核心的 contracts、版面、`registry` 與 `db` schema。`contracts/app.ts` 以型別匯入 `ScanWebDeps`（核心型別指向功能模組，僅型別）。

- 循環依賴：未發現執行期循環；`contracts/app.ts` ↔ `securityAgent/web/deps.ts` 只有型別匯入。
- 測試依賴：`test/helpers/createTestApp.ts` 依賴 app、registry、seed、settings、sources、sync、soc store、`createScanWeb` 與兩個 fakes。

## Issue #20 會新增的依賴（預期）

`src/analysisAgent/` 的 adapter → `node:child_process`、`node:fs/promises`（暫存 cwd）、`node:os`；可匯入 `securityAgent/adapters.ts` 的 `scrubbedEnv`（會讓兩個功能模組之間多一條依賴，或改為複製／抽出共用）。快照組成 → `contracts/registry`、`contracts/domain`（型別）；`analysisAgent/web/` → `web/layout`、`web/paths`；`contracts/app.ts` 的 `AppDeps` 新增欄位；`contracts/logger.ts` 新增事件。不需新增外部套件。
