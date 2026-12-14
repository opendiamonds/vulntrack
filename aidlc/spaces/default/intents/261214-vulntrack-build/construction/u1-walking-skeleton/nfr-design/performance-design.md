# U1 骨架：效能設計

> Unit：`u1-walking-skeleton`。依據：`nfr-requirements/performance-requirements.md`（NFR10.1～NFR10.2）、`functional-design/functional-spec.md` W2、`functional-design/rules.md` BR3.4、`contract-summary.md` C3。

U1 的資料量只有 10 筆種子加上同步的 1 筆，GitHub 呼叫在 U9 之前是假 client；不需要快取、連線池、非同步佇列或 CDN。

## 設計

| 項目 | 設計 | 需求 |
|------|------|------|
| 索引 | `vulnerabilities` 表在 Drizzle schema 宣告 `priority`、`due_date`、`status`、`source` 四個索引，由 `ensureSchema` 以 `CREATE INDEX IF NOT EXISTS` 建立 | NFR10.1 |
| 列表查詢 | `VulnRegistry.list` 一次查詢完成：`ORDER BY` 依 BR3.4（優先級、期限），待分級排最後；不在程式裡逐筆查詢 | NFR10.1 |
| 資料庫連線 | 同步的 better-sqlite3 單一連線，同一程序內直接呼叫，沒有網路往返 | — |
| 靜態檔 | `public/style.css` 以 `@hono/node-server` 的 `serveStatic` 提供 | — |
| 1,000 筆 1 秒內 | 不在 U1 驗證；U4 加分頁（每頁 50 筆）時以 1,000 筆測試驗收，U8 驗總覽 | NFR10.2 |

## 驗證

建表後以 `PRAGMA index_list(vulnerabilities)` 確認四個索引都存在。
