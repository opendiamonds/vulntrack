# 程式品質評估（Code Quality Assessment）

## 測試

- 框架：Vitest（`vitest.config.ts` 收 `src/**` 與 `test/**` 的 `*.test.ts(x)`，`passWithNoTests`）。
- 規模：16 個測試檔、約 192 個 `it` 案例（`securityAgent/` 126、`web/` 31、`registry/` 14、`sync/` 7、`db/` 5、`triage/` 5、`seed/` 4）。
- 隔離：每個測試獨立的記憶體 SQLite（經與啟動相同的 `ensureSchema`）、固定今天、假 GitHub client、假 logger；掃描測試以假 cloner／runner／workspace 與暫存目錄，不呼叫真 git、Claude Code 或 AWS。
- HTTP：`app.request()` 覆蓋列表、同步、404、500 錯誤頁、安全標頭、token 不外流、跳脫 `<script>`、相對網址。
- 覆蓋率：未設定工具與門檻（team.md 以必測清單為準）。
- 本次未執行測試，以上依檔案內容判讀。

## Lint、格式與型別

- ESLint flat config：recommended + typescript-eslint + prettier；`no-explicit-any: error`、`no-unused-vars`（`_` 開頭參數例外）；忽略 `node_modules/`、`data/`、`coverage/`、`aidlc/`、`.claude/`、`docs/`。
- Prettier：`printWidth: 100`；`.prettierignore` 排除 `*.md`（README 除外）。
- `tsc --noEmit` 涵蓋 `src`、`test`、`scripts`、`*.config.ts`。
- 程式中沒有 `eslint-disable`、`@ts-ignore`／`@ts-expect-error`。

## CI/CD

無（刻意不建，`npm run check` 在本機串起 typecheck → lint → format:check → test）。

## 文件

README 完整；每個原始檔有繁中檔頭並標需求編號；`docs/architecture-overview.md` 給使用者；`docs/spikes/` 記錄技術驗證決定。

## 快速評分

| 面向 | 評分 | 說明 |
|---|---|---|
| 命名 | good | 英文 camelCase／PascalCase，語意清楚 |
| 函式大小 | good | 多數函式短小；`ScanService.execute` 約 90 行偏長 |
| 錯誤處理 | good | 結果型別、整合邊界轉成失敗類別、刻意忽略處有註解 |
| 測試存在 | good | 每個模組都有對應測試檔 |
| 重複 | fair | `truncate` 類函式在 `list.tsx`、`skeletonSync.ts`、`mapping.ts` 各一份；`Severity` 型別在 `mapping.ts` 與 `contracts/domain.ts` 重複 |
| 死碼 | good | 未見註解掉的程式；`AppSettings.securityAgentReview` 預留未用 |

## 技術債

- `src/config.ts:10` TODO(Issue #23)：AWS Security Agent 帳號名稱佔位。
- GitHub 仍用示範 client（`src/server.ts:62`）；`@octokit/rest` 未安裝。
- `SkeletonSync` 只匯入第一則警示（U10 待取代）。
- `VulnRegistry.list()` 忽略 filters 與 page（U4 待做）。
- `/vulns/<id>` 詳細頁不存在，但列表已連過去。
- 沒有自訂 `notFound`：未知路徑回 Hono 預設英文 404。
- `src/securityAgent/` 未接 Drizzle、HTTP、`AppDeps`；log 直接 `console.info(JSON)`，未經 `LogEvent`。
- 相對匯入副檔名不一致（`securityAgent/`、`scripts/` 帶 `.js`，其他不帶）。
- `buildNoticeUrl` 產生根目錄開頭的重導網址，與 FR9.1 相對網址不一致。

## 與 Issue #18 相關的風險

1. **路由順序**：`/soc` 的 `register` 必須在 `app.get("*", serveStatic)` 之前（`src/app.ts:49-52`）。
2. **建表限制**：`soc_reports` 若用 CHECK、帶 WHERE 的索引、運算式索引或 generated 欄位，`ensureSchema` 會丟 `SchemaUpgradeError`；`reportId` 唯一性用 `uniqueIndex` 即可。新表一定走 CREATE TABLE，不受 ADD COLUMN 限制。
3. **導覽**：`NavItem` 只有 `"list"`，`Layout` 只有一個 `<li>`；現有 `test/web/layout.test.ts` 會檢查導覽，新增項目要一併更新／補測。
4. **上傳**：repo 內沒有 multipart 路由先例；`readReportUpload`（Blob size 先判 1 MB）與 `parseReport`（位元組 → JSON → zod）是可沿用的形狀。413／400 需路由自行回傳；Hono 的 `bodyLimit` 未使用。
5. **404 頁**：AC12 需要繁中 404；新增 `app.notFound` 會改變所有未知路徑（含 `GET /sync`、`/vulns/<id>`）的回應內容，既有 `GET /sync 為 404` 測試只檢查狀態碼。
6. **未關閉的定義**：`VulnStatus` 有 `new`、`in_progress`、`fixed`、`closed`、`risk_accepted`；AC4／AC5 的未關閉 = 前三者，`registry.list()` 不篩選，需在純函式中過濾。
7. **紀錄**：AC13 的 SOC 事件要加進 `LogEvent` 聯集並在 `formatLogEvent` 的窮舉 switch 補分支，只放內部編號與筆數。
8. **相對網址**：`/soc/<id>` 頁 `rootPrefix` 為 `../`，漏洞連結應為 `../vulns/<id>`；從 `/soc` 送出的 303 `./soc/<id>` 會解析為 `/soc/<id>`。
