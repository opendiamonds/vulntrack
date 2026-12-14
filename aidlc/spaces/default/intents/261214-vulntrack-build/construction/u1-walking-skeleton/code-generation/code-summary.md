# U1 骨架：程式摘要

> Unit：`u1-walking-skeleton`。分支：`unit/u1-walking-skeleton`（以 `unit/project-init` 為基礎）。未提交、未 push、未開 PR。
> 依據：`code-generation-plan.md`（Step 1～14 全部完成）、`unit-test-instructions.md`。

## 建立與修改的檔案

| 類型 | 檔案 |
|------|------|
| 修改 | `package.json`（`dev` script 與依賴：hono、@hono/node-server、drizzle-orm、better-sqlite3、zod、@types/better-sqlite3）、`package-lock.json`、`.env.example`（示範值與 U9 換 token 說明） |
| 共用約定 | `src/contracts/`：`domain.ts`、`result.ts`、`github.ts`、`triage.ts`、`registry.ts`、`sources.ts`、`sync.ts`、`settings.ts`、`logger.ts`、`notices.ts`、`app.ts` |
| 資料庫 | `src/db/schema/vulnerabilities.ts`、`src/db/schema/index.ts`、`src/db/open.ts`、`src/db/ensureSchema.ts` |
| 規則與登錄 | `src/dates.ts`、`src/triage/triageRules.ts`、`src/sources/sourceCatalog.ts`、`src/registry/vulnRegistry.ts`、`src/settings.ts`、`src/config.ts`、`src/seed/seedData.ts` |
| GitHub 與同步 | `src/github/demoGitHubClient.ts`、`src/sync/skeletonSync.ts` |
| 紀錄、網頁、啟動 | `src/logger.ts`、`src/app.ts`、`src/web/listQuery.ts`、`src/web/layout.tsx`、`src/web/routes/list.tsx`、`src/web/routes/sync.ts`、`src/server.ts`、`public/style.css` |
| 測試 | `test/helpers/createTestDb.ts`、`test/helpers/createTestApp.ts`、`test/fakes/fakeGitHubClient.ts`、`test/fakes/fakeLogger.ts` 與 7 個測試檔 |

## 重要的實作決定

1. **種子才可指定「處理中」**：`VulnRegistry.create` 多一個 `origin`（`user`／`sync`／`seed`，預設 `user`）與選填的 `initialStatus`；只有 `seed` 可指定 `in_progress`，其他情況回 `invalid_format`（借用既有 Validation 代碼，未新增代碼）。
2. **AppSettings 完全不保存 token**：建立時只算出「是否已設定」；`server.ts` 把同一份 `{ token, repo }` 分別交給 `createSettings` 與示範 client（比計畫的「存在閉包」更嚴格）。
3. **`ensureSchema`**：以 Drizzle `getTableConfig` 組 DDL，識別字加雙引號，查詢現況以參數傳值；計畫列出的五種不能補的欄位、CHECK 限制、部分索引、運算式索引、generated 欄位都丟出寫明「表名.欄位名（原因）」的 `SchemaUpgradeError`；整個流程在 transaction 內。
4. **`app_error` 的路徑**：Hono 的 `c.req` 沒有 `routePath`，改用 `hono/route` 的 `routePath(c)`；只記錯誤類別與路由樣式。
5. **骨架同步寫入被拒時**視為程式錯誤 throw（訊息只帶原因代碼），回 500 一般錯誤頁。
6. **其他**：`sync_busy` 在 U1 不會出現，路由收到時重導 `/` 不帶訊息；頁面以 `hono/html` 加 `<!DOCTYPE html>`（不用 `raw()`）；只有檔案資料庫開 WAL；SIGINT／SIGTERM 時關閉監聽與資料庫。

## 測試結果

| 測試檔 | 測試數 | 結果 |
|--------|--------|------|
| `test/triage/triageRules.test.ts` | 21 | 通過 |
| `test/db/ensureSchema.test.ts` | 5 | 通過 |
| `test/registry/vulnRegistry.test.ts` | 14 | 通過 |
| `test/seed/seedData.test.ts` | 4 | 通過 |
| `test/sync/skeletonSync.test.ts` | 7 | 通過 |
| `test/web/app.test.ts` | 14 | 通過 |
| `test/web/security.test.ts` | 4 | 通過 |

合計 69 個全部通過；`npx tsc --noEmit`、`npx eslint .`、`npx prettier --check .` 無錯誤。不設行覆蓋率門檻（`team.md`）。

## 沒有自動執行的測試

- `src/server.ts`：依計畫 Step 13 不寫自動測試（會實際開 port），留給骨架檢查點以 `npm run dev` 由人確認。開發者手動試跑過一次：啟動訊息、`GET /` 200、`POST /sync` 303 後列表 11 筆、port 被占用時中文訊息與結束碼 1、重新啟動不重複載入種子、無 token 時重導 `no_token`；試跑產生的 `data/` 已刪除。

## 與計畫的差異

1. `computePriority`／`computeDueDate` 改用 C5 約定的物件參數（`src/contracts/` 必須與約定一致）。
2. `NewVulnerabilityInput` 多兩個選填欄位 `sourceKey`（`Vulnerability` 既有欄位）與 `initialStatus`（BR3.2）；資料表沒有計畫以外的欄位或表。
3. `ensureSchema` 對多出或型別不同的既有欄位不動也不印提醒（照計畫拿掉 `schema_warning`；與 `reliability-design.md` 第 1 節第 6 點不同）。
4. 測試 69 個，多於計畫估計的約 40 個（表格式測試逐列計算，另補邊界測試）。
5. `domain.ts` 加 `IsoDate` 型別別名與嚴重度、三態、狀態的中文名稱對照表；`sync_failed` 以 `logger.error` 印到 stderr。

## 環境注意

- 本機 Node 為 v22.23.4，不是 `.nvmrc` 的 24；目前用到的 API 在 22 都可用，建議在 Node 24 再跑一次。
- `npm install` 時 esbuild 的 postinstall 被 npm 擋下（只有警告），tsx 與 vitest 仍正常。
