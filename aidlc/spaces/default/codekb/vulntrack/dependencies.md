# 依賴關係（Dependencies）

## 外部依賴（直接使用處）

版本見 `technology-stack.md`。

| 套件 | 使用的檔案 |
|---|---|
| hono | `src/app.ts`、`src/web/layout.tsx`、`src/web/routes/*`、`test/helpers/createTestApp.ts` |
| @hono/node-server | `src/server.ts`（`serve`）、`src/app.ts`（`serveStatic`） |
| drizzle-orm | `src/db/*`、`src/registry/vulnRegistry.ts`、`src/contracts/app.ts`（型別）、`test/db/ensureSchema.test.ts` |
| better-sqlite3 | `src/db/open.ts`、`src/contracts/app.ts`（型別） |
| zod | `src/web/listQuery.ts`、`src/securityAgent/report.ts` |
| node:child_process、node:fs/promises、node:path、node:crypto | `src/securityAgent/adapters.ts`、`scanService.ts`、`scripts/scan-once.ts`、`src/db/open.ts` |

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
  app --> routes[web/routes/]
  app --> layout[web/layout.tsx]
  routes --> layout
  routes --> listQuery[web/listQuery.ts]
  routes --> paths[web/paths.ts]
  layout --> paths
  registry --> db
  registry --> triage[triage/]
  registry --> dates[dates.ts]
  triage --> dates
  seed --> dates
  sync --> dates
  settings --> config[config.ts]
  settings --> dates
  contracts[contracts/]
  app --> contracts
  registry --> contracts
  sync --> contracts
  routes --> contracts
  sa_scan[securityAgent/scanService] --> sa_imp[securityAgent/importer]
  sa_scan --> sa_map[securityAgent/mapping]
  sa_scan --> sa_rep[securityAgent/report]
  sa_scan --> sa_url[securityAgent/targetUrl]
  sa_scan --> sa_ports[securityAgent/ports]
  sa_scan --> sa_crr[securityAgent/codeReviewRegistry]
  sa_imp --> sa_map
  sa_map --> sa_rep
  sa_map --> sa_url
  sa_adp[securityAgent/adapters] --> sa_ports
  sa_adp --> sa_crr
  sa_adp --> sa_rep
  sa_crr --> sa_rep
  script[scripts/scan-once.ts] --> sa_scan
  script --> sa_adp
```

文字版：`server.ts` 是唯一組裝所有核心模組的地方；`app.ts` 只依賴路由、版面與 contracts。`registry/` 依賴 `db/`、`triage/`、`dates.ts`；所有核心模組都依賴 `contracts/`（只含型別與少量純函式，自身不依賴其他內部模組）。`src/securityAgent/` 自成一群，不匯入任何核心模組，核心也不匯入它；唯一使用者是 `scripts/scan-once.ts`。

- 循環依賴：未發現。`securityAgent/types.ts` 只做型別匯入（`mapping`、`targetUrl`），檔頭註明避免循環。
- 測試依賴：`test/helpers/createTestApp.ts` 依賴 app、registry、seed、settings、sources、sync 與兩個 fakes。

## Issue #18 會新增的依賴（預期）

`web/routes/soc.tsx` → `layout`、`paths`、`contracts`、新的 SOC 解析與 `soc/inventory.ts`、`registry`（讀未關閉漏洞）；`db/schema/index.ts` → `db/schema/socReports.ts`；`contracts/app.ts` 的 `AppDeps` 新增 SOC store 欄位。不需新增外部套件（multipart 以 Hono 內建處理、驗證用 zod）。
