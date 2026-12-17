# U3 詳細頁與 404：效能設計

> Unit：`u3-detail-and-404`（kind `ui`）。依據：`nfr-requirements/performance-requirements.md`（NFR10.4～NFR10.6）、`functional-design/functional-spec.md`（W1、W3、W4）、`contract-summary.md`（C3、C5、C7）。

## 設計

| 需求 | 設計 |
|------|------|
| NFR10.4 | `getById` 以 `db.select().from(vulnerabilities).where(eq(vulnerabilities.id, id)).get()` 查一筆；`id` 是主鍵，SQLite 直接走主鍵 B-tree，不需另建索引。U3 版本回 `{ vuln, changes: [] }`，不查 `status_changes`（U6 才建表）。 |
| NFR10.5 | `registerDetail` 每次請求依序：`parseVulnId` → `getById` 一次 → `sources.getSource(vuln.source)` 一次 → 渲染。期限天數取自 `TriageRules` 的常數對照，不呼叫 `isOverdue`、不呼叫 GitHub。 |
| NFR10.6 | `parseVulnId` 回 `null` 時直接回 S6，不呼叫 `getById`；`registerVulnNotFound` 完全不使用 `deps.registry`。 |

## 測試

在 `test/web/detail.test.ts` 用包一層會計數的 registry（包住記憶體 SQLite 的真 registry，只計 `getById` 次數）：

- `GET /vulns/1` → `getById` 被呼叫 1 次。
- `GET /vulns/abc`、`GET /vulns/1/x`、`POST /vulns/1` → 0 次。

不設回應時間門檻：只查一筆，資料量不影響回應時間（`performance-requirements.md`）。
