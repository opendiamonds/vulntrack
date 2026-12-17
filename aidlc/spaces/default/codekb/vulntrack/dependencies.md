# 相依關係（Dependencies）

## 外部相依（`package.json`）

版本為 `package.json` 宣告的範圍；鎖定檔未開啟核對。

### 執行期

| 套件 | 版本 | 用途 | 使用處 |
|---|---|---|---|
| `hono` | ^5.0.3 | Web 框架、JSX、`secureHeaders`、`routePath`、`html` | `src/app.ts`、`src/web/` |
| `@hono/node-server` | ^2.1.12 | Node HTTP 伺服器、`serveStatic` | `src/server.ts`、`src/app.ts` |
| `drizzle-orm` | ^0.45.4 | ORM／查詢產生器、schema 定義 | `src/db/`、`src/registry/` |
| `better-sqlite3` | ^13.2.0 | SQLite 驅動 | `src/db/open.ts` |
| `zod` | ^4.6.7 | 查詢參數驗證 | `src/web/listQuery.ts` |

### 開發

| 套件 | 版本 | 用途 |
|---|---|---|
| `typescript` | ^6.0.3 | 型別檢查 |
| `tsx` | ^4.23.16 | 直接執行 TypeScript |
| `vitest` | ^5.1.2 | 測試 |
| `eslint` | ^10.17.0 | lint |
| `@eslint/js` | ^10.0.1 | ESLint recommended 規則 |
| `typescript-eslint` | ^8.75.0 | TypeScript lint 規則 |
| `eslint-config-prettier` | ^10.2.0 | 關閉與 Prettier 衝突的規則 |
| `globals` | ^17.15.0 | Node 全域變數宣告 |
| `prettier` | ^3.10.3 | 格式化 |
| `@types/node` | ^26.6.12 | Node 型別 |
| `@types/better-sqlite3` | ^9.6.0 | better-sqlite3 型別 |

### 外部服務

- GitHub REST API：介面已定義（`src/contracts/github.ts`），但目前沒有實作會呼叫它；示範 client 不連網。
- 沒有其他網路服務、雲端服務或網路字型。

## 內部模組相依

```
server.ts      → app, db/open, db/ensureSchema, github/demoGitHubClient, logger,
                 registry/vulnRegistry, seed/seedData, settings, sources/sourceCatalog, sync/skeletonSync
app.ts         → contracts/app, web/layout, web/routes/list, web/routes/sync
web/routes/list.tsx → contracts/{app,domain,notices,sources}, web/layout, web/listQuery, web/paths
web/routes/sync.ts  → contracts/{app,notices,result,sync}
web/layout.tsx → web/paths
web/listQuery.ts → contracts/notices
sync/skeletonSync.ts → contracts/{domain,github,logger,registry,result,settings,sync}, dates
registry/vulnRegistry.ts → contracts/{app,domain,registry,result,sources}, dates, db/schema, triage/triageRules
seed/seedData.ts → contracts/{domain,registry}, dates
triage/triageRules.ts → contracts/{domain,triage}, dates
settings.ts    → contracts/{settings,result}, config, dates
db/ensureSchema.ts → contracts/app, db/schema
db/open.ts     → contracts/app
github/demoGitHubClient.ts → contracts/{github,result}
logger.ts      → contracts/logger
dates.ts       → contracts/domain（只用 IsoDate 型別）
test/helpers/createTestApp.ts → app, contracts/{app,registry,settings}, registry/vulnRegistry,
                 seed/seedData, settings, sources/sourceCatalog, sync/skeletonSync,
                 test/fakes/{fakeGitHubClient,fakeLogger}, test/helpers/createTestDb
test/helpers/createTestDb.ts  → contracts/app, db/ensureSchema, db/open
```

`src/` 的相對匯入沒有 `.js` 副檔名（例如 `src/app.ts:10-13`），與 `team.md` Code Style「相對匯入帶 `.js`」的寫法不同；新檔宜沿用既有寫法，與周圍程式一致（2026-12-17 focused scan 觀察，未執行型別檢查）。

沒有循環 import。`src/contracts/` 只被依賴、不依賴實作模組。
