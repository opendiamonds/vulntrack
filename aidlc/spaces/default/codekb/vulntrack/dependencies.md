# Dependencies — VulnTrack

外部套件與版本見 `technology-stack.md`；這裡記錄誰用了什麼，以及內部模組之間的相依。

## 外部套件的使用位置

| 套件 | 使用的檔案 |
|---|---|
| hono | `src/app.ts`、`src/web/**`、`src/securityAgent/web/routes.tsx` |
| @hono/node-server | `src/server.ts`（`serve`）、`src/app.ts`（`serveStatic`） |
| drizzle-orm | `src/db/**`、`src/registry/vulnRegistry.ts`、`src/securityAgent/drizzle/**`、`src/contracts/app.ts`（型別） |
| better-sqlite3 | `src/db/open.ts`、`src/contracts/app.ts`（型別） |
| zod | `src/web/listQuery.ts`、`src/securityAgent/report.ts` |
| Node 內建 | `node:url`（app）、`node:fs`／`node:path`（db/open）、`node:crypto`（scanService）、`node:child_process`／`node:fs/promises`（adapters） |

## 外部系統

| 系統 | 介面 | 目前狀態 |
|---|---|---|
| GitHub API | `GitHubClient`（C4） | 只有示範 client（不連網）與測試假 client |
| git | `RepoCloner` → `GitCloner` | 網頁停用，只在 `scripts/scan-once.ts` 使用 |
| Claude Code + AWS Security Agent plugin | `ScanRunner` → `ClaudeCodeRunner` | 同上 |
| 檔案系統 | `ScanWorkspace` → `FsScanWorkspace`（`data/scans/`）、`data/app.db` | 使用中 |

## 內部模組相依（adjacency list）

```
server.ts            -> app, contracts/app, db/ensureSchema, db/open, github/demoGitHubClient, logger,
                        registry/vulnRegistry, securityAgent/web/createScanWebDeps, seed/seedData,
                        settings, sources/sourceCatalog, sync/skeletonSync
app.ts               -> contracts/app, securityAgent/web/routes, web/layout, web/routes/{detail,list,sync,vulnNotFound}
settings.ts          -> contracts/{settings,result}, config, dates
logger.ts            -> contracts/logger
dates.ts             -> contracts/domain
contracts/app        -> contracts/{github,logger,registry,settings,sources,sync}, securityAgent/web/deps (型別)
contracts/registry   -> contracts/{domain,result}
contracts/statusWorkflow -> contracts/{domain,result,triage}
db/schema/index      -> db/schema/vulnerabilities, securityAgent/drizzle/schema
db/schema/vulnerabilities -> contracts/domain
db/ensureSchema      -> contracts/app, db/schema/index
registry/vulnRegistry -> contracts/*, dates, db/schema/index, triage/triageRules
triage/triageRules   -> contracts/{domain,result,triage}, dates
triage/triageMessages -> contracts/{result,triage}
status/statusWorkflow -> contracts/{domain,result,statusWorkflow}, triage/triageRules
seed/seedData        -> contracts/{domain,registry}, dates
sync/skeletonSync    -> contracts/{domain,github,logger,registry,result,settings,sync}, dates
web/layout           -> web/paths
web/notFoundPage     -> web/layout, web/paths
web/listQuery        -> contracts/notices
web/routes/list      -> contracts/{app,domain,notices,sources}, triage/{triageMessages,triageRules}, web/{layout,listQuery,paths}
web/routes/detail    -> contracts/{app,domain,sources}, triage/triageRules, web/{externalLink,layout,notFoundPage,paths,vulnId}
web/routes/sync      -> contracts/{app,notices,result,sync}
web/routes/vulnNotFound -> web/notFoundPage
securityAgent/types  -> securityAgent/{mapping,targetUrl} (型別)
securityAgent/importer -> securityAgent/{mapping,targetUrl,types}
securityAgent/scanService -> securityAgent/{codeReviewRegistry,importer,mapping,ports,report,targetUrl,types}
securityAgent/adapters -> securityAgent/{codeReviewRegistry,ports,report,targetUrl}
securityAgent/drizzle/schema -> db/schema/vulnerabilities, securityAgent/types
securityAgent/drizzle/scanStore -> contracts/{app,settings,domain,registry}, dates, securityAgent/{importer,mapping}, drizzle/schema
securityAgent/web/createScanWebDeps -> contracts/*, securityAgent/{adapters,codeReviewRegistry,drizzle/scanStore,scanService,targetUrl}
securityAgent/web/routes -> contracts/{app,domain}, web/{layout,paths}, securityAgent/{drizzle/scanStore,importer,report,scanService,types}
scripts/scan-once    -> securityAgent/{adapters,codeReviewRegistry,importer,scanService,targetUrl}
```

## 觀察

- 未發現循環匯入。`contracts/app.ts` 反向參照 `securityAgent/web/deps.ts` 的型別，`db/schema/index.ts` 參照掃描表，這兩處是主線對掃描模組僅有的相依（另加組裝處 `server.ts`、`app.ts`）。
- `VulnRegistry` 的使用者：List Route、Detail Route、SkeletonSync、SeedData、Scan Store、`listSystems`。修改其介面會影響這些位置與 `test/registry/`、`test/helpers/createTestApp.ts`（`wrapRegistry`）。
- 表單工作預計新增的相依：表單路由 → `contracts/{app,domain,registry,sources}`、`web/{layout,paths,vulnId,notFoundPage}`、zod；若加更新操作，`registry/vulnRegistry` → `triage/triageRules`（重算）與可能的 `status/statusWorkflow`（`checkEdit`）。
