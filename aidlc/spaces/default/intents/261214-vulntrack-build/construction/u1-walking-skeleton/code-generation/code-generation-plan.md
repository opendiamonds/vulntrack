# U1 骨架：程式產生計畫

## Summary

- Builds: 走到底的最薄骨架：共用約定型別、漏洞資料表與自動補欄位、分級規則、漏洞登錄、10 筆種子資料、假 GitHub client 與骨架同步、繁體中文列表頁與「同步 GitHub」，只聽 127.0.0.1:3000
- Touches: 新分支 `unit/u1-walking-skeleton`（以 `unit/project-init` 為基礎）；`package.json`、`package-lock.json`、`.env.example`；新增 `src/`、`test/`、`public/style.css`
- Tests: 約 40 個 Vitest 測試，分 7 個測試檔（規則表格式測試、記憶體 SQLite 的資料表與登錄測試、種子資料、骨架同步、`app.request()` HTTP 測試、安全標頭與紀錄）

> Unit：`u1-walking-skeleton`。依據：`functional-design/`（functional-spec.md、rules.md、entities.md）、`nfr-requirements/`、`nfr-design/`、`contract-summary.md`（C1～C15）、`unit-of-work.md` U1、`requirements.md`。
> 測試方式依 Testing Contract：**test-after**，每完成一個可測試的層就寫並執行該層的測試，全部通過才進下一層。
> Infrastructure Design 在本 Unit 略過（不部署、不建 CI）；本計畫不產生 Dockerfile 或 IaC。

## 對應的 User Story

| Story | 內容 | 計畫步驟 |
|-------|------|----------|
| US1.1 | 按「同步 GitHub」匯入 Dependabot 警示（骨架只匯入第一則） | Step 9、10、11、12 |
| US2.1 | 依嚴重度、曝露、攻擊程式自動算優先級 | Step 4、5 |
| US2.2 | 依優先級自動算修補期限 | Step 4、5 |
| US5.1 | 列表依優先級與期限排序 | Step 6、7、11、12 |
| US6.4 | 第一次啟動自動建表並放入示範資料 | Step 3、6、7、8、13 |

## 步驟

### Step 1：工作分支與專案設定

- [x] 從 `unit/project-init`（`main` 加上專案初始化那一個提交）開新分支：`git switch -c unit/u1-walking-skeleton unit/project-init`。目前未提交的 `aidlc/` 紀錄檔會原樣帶到新分支，不會被覆蓋（`unit/project-init` 沒有動到它們）。
- [x] 安裝執行期依賴：`npm install hono @hono/node-server drizzle-orm better-sqlite3 zod`；開發依賴：`npm install -D @types/better-sqlite3`（固定技術棧，`project.md` Mandated）。U1 不安裝 `@octokit/rest`（U9 才用）。
- [x] `package.json` 的 `scripts` 加上 `"dev": "tsx src/server.ts"`（`team.md` Deployment：`npm run dev`）。
- [x] `.env.example` 改成 `functional-spec.md` 第 7 節的示範值：`GITHUB_TOKEN=dummy-token-for-skeleton`、`GITHUB_REPO=your-account/juice-shop`，保留原本的中文註解，並加一行：U9 合併後要換成只給示範 repo 的 fine-grained token，否則同步會得到 401（NFR3.3）。
- [x] 確認 `.gitignore` 已有 `.env`、`data/*.db`、`data/*.db-*`（來自 `unit/project-init`，涵蓋 WAL 的 `-wal`、`-shm` 檔；NFR3.1、reliability-design 第 2 節）。

### Step 2：共用約定型別 `src/contracts/`（C1、C2、C4、C5、C7、C8、C10、C14、logger）

- [x] `domain.ts`：`Severity`、`TriState`、`Priority`、`VulnStatus`、`SourceCode`、`ChangedBy` 列舉；`Vulnerability`（C1 全部 17 個欄位）；`StatusChange`（只有型別，資料表由 U6 建立）。
- [x] `result.ts`：`Result<T, R>` 與 C2 全部原因代碼（含 `GitHubErrorKind`）。
- [x] `github.ts`：`GitHubClient` 介面（C4 的四個操作）、`DependabotAlert`、`ReviewComment` 型別。
- [x] `triage.ts`、`registry.ts`（`VulnRegistry`：`create`、`list`、`isEmpty`、`existsBySourceKey`，以及 `NewVulnerabilityInput`）、`sources.ts`、`sync.ts`（`GitHubSync`、`SyncSummary` 含 `securityAgentAccountUnset`）、`settings.ts`（`Clock`、`AppSettings`，`github()` 的型別照 C14 為 `Result<{ repo: string }, 'github_not_configured'>`）。
- [x] `logger.ts`：`LogEvent`（`started`、`seeded`、`synced`、`sync_failed`、`app_error`）與 `Logger` 介面（observability-design 第 1 節）。不加入 `schema_warning`：多出的欄位改成丟出程式錯誤的訊息裡說明（見 Step 3），讓事件清單和 NFR9.1 一致。
- [x] `notices.ts`：代碼 `sync`、`no_token`、`sync_error` 與中文訊息、`GitHubErrorKind` → 網址 `reason` 對照（C2）、以 `URLSearchParams` 組重導網址的函式（NFR4.4）。
- [x] `app.ts`（型別）：`AppDeps { db, clock, settings, githubClient, sync, registry, sources, logger }`（C14 加上 `logger`）。

### Step 3：資料庫層 `src/db/`（C3、BR4.1、NFR7.3、NFR10.1）

- [x] `schema/vulnerabilities.ts`：Drizzle 的 `vulnerabilities` 表，欄位依 C1 `Vulnerability`：`id`（integer 主鍵、自動遞增）、`title`、`affected_system`、`severity`（可空）、`exposure`、`exploit_available`、`discovered_on`、`assignee`（可空）、`source`、`source_url`（可空）、`source_key`（可空）、`status`、`priority`（可空）、`due_date`（可空）、`issue_number`（可空）、`issue_url`（可空）、`created_at`。唯一索引 `(source, source_key)`（C3、BR3.3）；索引 `priority`、`due_date`、`status`、`source`（C3、NFR10.1）。日期存 `YYYY-MM-DD` 文字（BR2.3）。
- [x] `schema/index.ts`：註冊表清單（之後的 Unit 在這裡加自己的表；父表排在子表前面）。
- [x] `open.ts`：`openDatabase(path | ':memory:')`，`data/` 目錄不存在就建立；設定 `foreign_keys = ON`；檔案資料庫才設 `journal_mode = WAL`。
- [x] `ensureSchema.ts`：以 Drizzle `getTableConfig` 為唯一來源，比對 `PRAGMA table_info`，缺表就 `CREATE TABLE`（含主鍵、`NOT NULL`、常數預設值、外鍵 `REFERENCES`），缺欄位就 `ALTER TABLE … ADD COLUMN`，索引用 `CREATE [UNIQUE] INDEX IF NOT EXISTS`；全部在一個 transaction 裡。下列新欄位**不補**，直接丟出寫明「表名.欄位名」與原因的中文錯誤：不可為空又沒有常數預設值、主鍵或 UNIQUE 欄位、非常數預設值（例如 `CURRENT_TIMESTAMP`）、只有 `$defaultFn` 的欄位、有外鍵且預設值不是 NULL（審查意見：SQLite `ADD COLUMN` 的限制）。既有欄位多出或型別不同時不動。識別字以雙引號包起，只來自 schema 定義（NFR4.2）。

### Step 4：分級規則 `src/triage/triageRules.ts`（C5、BR1.1～BR2.2）

- [x] `computePriority(severity, exposure, exploitAvailable)`：依 BR1.1～BR1.5。
- [x] `computeDueDate(discoveredOn, priority)`：P1 +3、P2 +14、P3 +60、P4 +180 個日曆日，待分級為 `null`；不讀系統時間，參數沒有來源（NFR7.1）。
- [x] `src/dates.ts`：`YYYY-MM-DD` 的加減天數與比較（不受時區影響的純日曆日計算）。

### Step 5：測試分級規則（test-after）

- [x] `test/triage/triageRules.test.ts`：表格式測試 AC2.1.1～AC2.1.7 各一例（含 High＋曝露＋無攻擊程式 → P2）、AC2.1.6 待分級三種缺值；期限 P1～P4 各一例、待分級無期限、跨月與跨年的日期加法。執行並全部通過。

### Step 6：漏洞登錄、來源清單與設定 `src/registry/`、`src/sources/`、`src/settings.ts`、`src/config.ts`

- [x] `sources/sourceCatalog.ts`：`manual` 手動、`dependabot` Dependabot、`aws_security_agent` AWS Security Agent（C8）。
- [x] `registry/vulnRegistry.ts`：`create`（BR3.1 檢查、BR2.2 一律重算優先級與期限、BR3.2 狀態：一般為 `new`，只有種子資料可指定 `in_progress`；`createdAt` 為寫入當下）、`list`（BR3.4：priority P1→P4、null 最後，再依 due_date、id，一次查詢）、`isEmpty`、`existsBySourceKey`（BR3.3）。只用 Drizzle 查詢產生器（BR3.5）。
- [x] `settings.ts`：`createSettings({ token, repo })` 回傳 `AppSettings`，token 只存在閉包裡；`github()` 兩個值都有才回 `{ ok: true, value: { repo } }`；`securityAgentAccount()` 讀 `config.ts` 的佔位值；`securityAgentReview()` 預設關閉。`systemClock` 回傳本機今天。token 交給 GitHubClient 的方式：`src/server.ts` 讀出 `{ token, repo }` 後，同一份值分別交給 `createSettings` 與 GitHubClient 的建立函式，`AppSettings` 本身不提供取 token 的方法（NFR3.2）。
- [x] `config.ts`：AWS Security Agent 帳號名稱佔位值（Issue #23 填正式值）。

### Step 7：測試資料表與登錄（test-after）

- [x] `test/helpers/createTestDb.ts`：記憶體資料庫 → `ensureSchema`。
- [x] `test/db/ensureSchema.test.ts`：建表後四個索引與唯一索引存在；先建缺欄位的舊表並放一筆資料，再跑 `ensureSchema`，欄位補上且資料不變；跑兩次結果相同；不可為空又無預設值的新欄位會丟出寫明表名欄位的錯誤。
- [x] `test/registry/vulnRegistry.test.ts`：`create` 算出優先級與期限、呼叫端給的優先級被忽略；發現日晚於今天被拒；標題空白被拒；非種子呼叫端不能指定 `in_progress`；`list` 的順序（P1、P3、待分級，同優先級依期限再依 id）；`existsBySourceKey`；同一 `(source, sourceKey)` 第二次寫入被唯一限制擋下。執行並全部通過。

### Step 8：種子資料 `src/seed/seedData.ts`（BR5.1、BR5.2）與測試

- [x] 依 `functional-spec.md` W4 的 10 筆表格，以「今天 − 往前天數」為發現日，經 `VulnRegistry.create` 寫入，來源手動；#1、#4、#7 為處理中並填虛構處理人；只在 `isEmpty()` 時執行。
- [x] `test/seed/seedData.test.ts`：注入 2026-12-14，載入 10 筆、P1 2／P2 3／P3 2／P4 3、處理中 3 筆、#1 期限 2026-12-10；已有資料時再執行數量不變。執行並全部通過。

### Step 9：GitHub 介面的假 client 與骨架同步 `src/github/`、`src/sync/`（C4、C10、BR6.2～BR6.6）

- [x] `test/fakes/fakeGitHubClient.ts`：每個操作的回傳值由測試設定。
- [x] `src/github/demoGitHubClient.ts`：開發用示範資料（`functional-spec.md` 第 6 節的三則虛構警示：jsonwebtoken Critical、lodash High、sanitize-html Medium，網址指向設定的 repo），`getIssueClosure`、`createIssue`、`listPullRequestReviewComments` 回空結果或固定成功值。
- [x] `src/sync/skeletonSync.ts`：先查 `settings.github()`、再呼叫 `listOpenDependabotAlerts()`，全部讀完才寫入；只取第一則，依 BR6.5 對應（`sourceKey` = 警示網址、`affectedSystem` = 「套件名稱（manifest 路徑）」、標題截到 200 字、嚴重度不在四種之內時為空、曝露與攻擊程式為 `unknown`）；`existsBySourceKey` 已存在就略過；回傳 `{ added, fixed: 0, securityAgentAccountUnset }`；經 `logger` 記 `synced`／`sync_failed`。
- [x] `test/sync/skeletonSync.test.ts`：回 1 則 → 新增 1 筆待分級；再同步 → 0 筆；client 回 `unauthorized` → 不寫入且回該錯誤；未設定 → `github_not_configured`；帳號為佔位值時 `securityAgentAccountUnset` 為 true；假 logger 收到對應事件。執行並全部通過。

### Step 10：紀錄 `src/logger.ts`

- [x] 終端機 logger：事件轉成一行繁體中文，`error` 印到 stderr；不印每個請求（NFR9.1）。
- [x] `test/fakes/fakeLogger.ts`：把事件收進陣列。

### Step 11：網頁與組裝處 `src/app.ts`、`src/web/`、`public/style.css`（C15、NFR4、Q2）

- [x] `src/web/listQuery.ts`：zod schema，`notice`、`added`、`fixed`、`reason`、`sa_unset` 各自 `.catch(undefined)`（NFR4.3）；篩選欄位在 U1 忽略。
- [x] `src/web/layout.tsx`、`src/web/routes/list.tsx`：S1-a 列表 8 欄（優先級、標題連到 `/vulns/:id`、受影響系統、嚴重度、狀態、修補期限、來源、處理人），待分級顯示「待分級」、空值顯示「—」、標題超過 80 字截斷、來源名稱取自 `SourceCatalog`；空狀態「目前沒有漏洞」；最小訊息區依 `notices.ts` 顯示；「同步 GitHub」為 POST 表單。所有互動元素加 `data-testid`（`sync-button`、`vuln-row`、`notice`）。只用 `{value}` 輸出，不用 `raw()`（NFR4.1）。
- [x] `src/web/routes/sync.ts`：`POST /sync` → `deps.sync.run(clock.today())` → 依結果以 `notices.ts` 組出網址並回 303（BR6.6、C15）。沒有 `GET /sync`。
- [x] `src/app.ts`：`createApp(deps)`：最前面 `secureHeaders`（CSP `default-src 'self'; script-src 'none'; style-src 'self'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'`，`xFrameOptions: 'DENY'`、`referrerPolicy: 'no-referrer'`、`strictTransportSecurity: false`）；`app.onError` 回 500 與一般中文錯誤頁並記 `app_error`（只有錯誤類別與 `routePath`）；以 `serveStatic` 提供 `public/`；註冊路由。
- [x] `public/style.css`：最小的手寫樣式（表格、訊息區、按鈕）。

### Step 12：HTTP 測試（test-after，`app.request()`）

- [x] `test/helpers/createTestApp.ts`：記憶體資料庫、固定 `Clock`（2026-12-14）、假 client、假 logger、測試用設定 → `createApp(fakeDeps)`。
- [x] `test/web/app.test.ts`：`GET /` 200、含種子資料標題且順序正確；`POST /sync` 303 到 `/?notice=sync&added=1&fixed=0`（帳號佔位時加 `&sa_unset=1`），之後 `GET /` 看得到新的一筆「待分級」；未設定 → 303 `/?notice=no_token`；client 錯誤 → 303 `/?notice=sync_error&reason=401` 而不是 500；`/?notice=unknown&added=-1` 200 且無訊息；`/?notice=sync&added=1&fixed=0&sa_unset=1` 顯示兩行訊息；標題含 `<script>` 時輸出為跳脫文字；`GET /sync` 為 404；登錄丟錯時 `POST /sync` 回 500 一般錯誤頁且假 logger 收到 `app_error`。
- [x] `test/web/security.test.ts`：回應含 CSP 與 `X-Frame-Options: DENY`；以含 token 的設定跑 `GET /` 與 `POST /sync`，回應內容與假 logger 收集到的事件（`JSON.stringify`）都不含 token 字串（NFR3.2、NFR9.2）。執行並全部通過。

### Step 13：啟動程式 `src/server.ts`（W1、BR4.2、NFR1.8）

- [x] 依序：`process.loadEnvFile('.env')`（檔案不存在時捕捉並繼續）→ 讀 `GITHUB_TOKEN`、`GITHUB_REPO` → `createSettings` 與示範 GitHub client → `openDatabase('data/app.db')` → `ensureSchema` → 空資料庫時載入種子並記 `seeded` → 組裝 `AppDeps` → `createApp` → `serve({ fetch, hostname: '127.0.0.1', port: 3000 })`，監聽成功後記 `started`。
- [x] 失敗處理：資料庫開啟失敗、`ensureSchema` 失敗各印中文原因並以結束碼 1 結束；port 被占用以 `server.on('error')` 接 `EADDRINUSE`（非同步事件，步驟順序的 try／catch 接不到），印「127.0.0.1:3000 已被其他程式使用，請先關閉它」後關閉資料庫並以結束碼 1 結束（審查意見）。
- [x] 這一層不寫自動測試（會實際開 port）；由人在骨架檢查點以 `npm run dev` 確認。

### Step 14：全部檢查

- [x] `npx vitest run`（本 Unit 的測試檔，見 `unit-test-instructions.md`）全綠；`npx tsc --noEmit` 無錯誤；`npx eslint .` 無錯誤；`npx prettier --check .` 通過（`team.md` Way of Working）。
- [x] 本計畫不提交、不 push、不開 PR；提交與 PR 等人在骨架檢查點確認後另外要求。

## 不在本 Unit

詳細頁與 404 頁（U3）、篩選與分頁（U4）、逾期（U5）、狀態流程（U6）、表單（U7）、總覽（U8）、Octokit client（U9）、正式同步與同步鎖（U10）、按鈕停用與錯誤原因分類（U14）、加一個假來源的擴充性驗證（U15）。

## 已知的設計審查意見（已在上面的步驟處理）

- WAL：保留 WAL，回復方式是刪除 `data/app.db*`（`.gitignore` 已涵蓋；`reliability-design.md` 第 6 節寫的是刪除 `data/`）。
- `ensureSchema` 的外鍵與 `ADD COLUMN` 限制：Step 3。
- `X-Frame-Options: DENY` 要明確設定：Step 11。
- token 怎麼交給 GitHubClient、`github()` 型別照 C14：Step 2、Step 6。
- `EADDRINUSE` 以 `server.on('error')` 處理：Step 13。
- `schema_warning` 不加入事件清單：Step 2。
- DNS rebinding：本機單人使用，與 CSRF 一起列為已接受的風險，不在 U1 處理；要防護時在 `createApp` 檢查 `Host` 是否為 `127.0.0.1:3000`。

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "每完成一個可測試的程式層（例如優先級與逾期規則、狀態流程、同步服務、HTTP 路由），就立即為該層撰寫並執行測試，全部通過後才進到下一層。",
  "scope": "workshop",
  "test_strategy": "minimal",
  "project_type": "greenfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: test-after\n- **Methodology evidence**: 實務訪談 Q7 人選擇 A（後寫，test-after：每完成一層程式就寫並執行該層的測試）；`vision.md` 只規定測試工具與必測案例，未指定先寫或後寫，與此選擇不衝突。\n- **Ordering**: 每完成一個可測試的程式層（例如優先級與逾期規則、狀態流程、同步服務、HTTP 路由），就立即為該層撰寫並執行測試，全部通過後才進到下一層。\n- 覆蓋率：不設行覆蓋率門檻；以 `vision.md` §5 的必測案例清單為最低要求（四個優先級各至少一例、逾期邊界、P1 不可接受風險、同步去重、Issue 不重開、PR 關閉回寫、無 token 與 API 錯誤處理、404），既有測試一律保持全綠（Q8）。\n- 測試框架：Vitest，以 `npm test` 執行；HTTP 以 Hono 的 `app.request()` 測試（`vision.md` §7）。\n- 測試隔離：測試一律使用假的 GitHub client（以介面注入），不呼叫真正的 GitHub；每個測試使用獨立的記憶體 SQLite；測試可以注入「今天」的日期，讓逾期與期限計算可重現（`vision.md` §5、§7）。\n- 品質關卡：開 PR 前在本機執行 `npm test`（全綠）與 `npx tsc --noEmit`（無錯誤）；本專案不建 CI，關卡在本機把守（Q3、Q5、`vision.md` §5）。\n- 範圍與策略：scope 為 `workshop`、Test Strategy 為 Minimal；兩者都不降低上述必測案例清單的要求。"
    }
  ],
  "obligations": {
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:ede916c11136e2ece8abdcc092f2633102df306b4b01ae159b7777ca6a5d3da6",
  "contract_sha256": "sha256:01a18a531dcd78a69c0bfb3696342f9a7bb010521499295a5e27431e745d1ca3"
}
```
