# U1 骨架：可靠性設計

> Unit：`u1-walking-skeleton`。依據：`nfr-requirements/reliability-requirements.md`（NFR1.1～NFR1.9）、`nfr-requirements/scalability-requirements.md`（NFR7.3）、`functional-design/functional-spec.md`（W1、W3、第 8、9 節）、`functional-design/rules.md`（BR4.1、BR5.1、BR6.3、BR7.3）、`contract-summary.md`（C2、C3、C4、C14）、`nfr-design-questions.md` Q1。

本專案只在本機執行，不需要重試、熔斷、備援或健康檢查端點。可靠性的設計重點是：建表不會弄壞資料、預期中的失敗不會變成 500、啟動失敗講清楚原因、測試可以重現。

## 1. 建表與補欄位（Q1、NFR1.7、NFR7.3）

**唯一來源**：Drizzle 的 schema 定義（`src/db/schema/*.ts`，在 `src/db/schema/index.ts` 註冊）。不另寫 SQL 清單，也不使用 `drizzle-kit push`。

`src/db/ensureSchema.ts` 的流程（啟動與每個測試都呼叫同一個函式）：

1. 對 `index.ts` 註冊的每張表，用 Drizzle 的 `getTableConfig` 取得表名、欄位（名稱、SQLite 型別、是否可為空、預設值）、索引與唯一限制。
2. 以 `PRAGMA table_info(<表名>)` 讀出資料庫現有欄位。
3. 表不存在 → 依定義組出 `CREATE TABLE`（含主鍵、`NOT NULL`、預設值）。
4. 表存在、缺欄位 → 每個缺的欄位一行 `ALTER TABLE … ADD COLUMN`。新欄位不可為空又沒有預設值時，**不執行**，直接丟出程式錯誤並說明是哪張表哪個欄位（C3 的限制）。
5. 索引與唯一限制一律 `CREATE INDEX IF NOT EXISTS` / `CREATE UNIQUE INDEX IF NOT EXISTS`。
6. 現有欄位多出來、型別不同或可否為空不同 → 不改，只在終端機印一行提醒（表名與欄位名，不含資料）。
7. 整個流程包在一個 transaction 裡；任何一步失敗就回復，不留下改了一半的表。

```ts
// 示意
for (const table of registeredTables) {
  const cfg = getTableConfig(table)
  const existing = columnNames(db, cfg.name)       // PRAGMA table_info
  if (existing.size === 0) createTable(db, cfg)
  else for (const col of cfg.columns) if (!existing.has(col.name)) addColumn(db, cfg.name, col)
  ensureIndexes(db, cfg)
}
```

識別字只來自程式內的 schema 定義（見 `security-design.md` 第 5 節）。破壞性變更（刪除、改名、改型別）照 C3：PR 說明寫明「合併後請刪除 `data/app.db`」。

## 2. 資料庫連線

- 一個程序只開一個 better-sqlite3 連線，在 `src/server.ts` 建立後放進 `AppDeps.db`。
- 開啟時設定 `PRAGMA foreign_keys = ON`（U6 的 `status_changes` 外鍵需要）與 `PRAGMA journal_mode = WAL`（寫入中途中斷時較不易損壞檔案）。`data/` 整個目錄列在 `.gitignore`，涵蓋 `app.db`、`app.db-wal`、`app.db-shm`。
- 測試用 `new Database(':memory:')`，經同一個 `openDatabase` 與 `ensureSchema`。

## 3. 預期中的失敗與程式錯誤（NFR1.5、NFR1.6）

| 類型 | 例子 | 處理 |
|------|------|------|
| 預期中的失敗 | GitHub 回 401、未設定 token、警示已存在 | 回傳 `{ ok: false, reason }`，路由重導 303 並帶 `notice` 代碼 |
| 程式錯誤 | 資料庫寫入失敗、未預期的例外 | throw → `app.onError` 回 500 與一般中文錯誤頁，經 `Logger` 印錯誤類別與路由路徑 |

骨架同步先完成所有讀取（`AppSettings.github()`、`listOpenDependabotAlerts()`），最後才做唯一一次寫入；讀取失敗時不會留下任何資料。

## 4. 啟動失敗（NFR1.8）

`src/server.ts` 依序執行 W1，每一步失敗都轉成中文原因後以 `process.exitCode = 1` 結束：

| 失敗 | 終端機訊息 |
|------|------------|
| 資料庫無法開啟 | 無法開啟資料庫 data/app.db：<錯誤代碼> |
| 建表或補欄位失敗 | 資料表更新失敗：<表名>.<欄位名>（請見 PR 說明，可能需要刪除 data/app.db） |
| port 被占用（`EADDRINUSE`） | 127.0.0.1:3000 已被其他程式使用，請先關閉它 |

監聽在最後一步才開始，所以失敗時不會留下半啟動的服務；資料庫連線在結束前關閉。

## 5. 可測試性（NFR1.1～NFR1.4）

- 測試輔助函式 `test/helpers/createTestApp.ts`：建立記憶體資料庫 → `ensureSchema` → 注入固定 `Clock`（預設 2026-12-14）、假 GitHubClient、假 logger、測試用 `AppSettings` → `createApp(fakeDeps)`。
- 假 GitHubClient 在 `test/fakes/fakeGitHubClient.ts`，每個測試設定回傳資料或錯誤；不連網路。
- 種子資料以注入的今天計算日期，結果可重現。

## 6. 回復（NFR1.9）

不做備份。回復方式：在 GitHub 上 revert PR 後拉回 `main`；或刪除 `data/` 後重新啟動，程式重建表格與種子資料。
