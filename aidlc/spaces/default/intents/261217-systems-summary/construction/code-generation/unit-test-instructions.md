# 單元測試說明：受影響系統彙總（Issue #15）

## 測試框架

- Vitest（既有 `vitest.config.ts`，不改設定）；HTTP 一律經 Hono `app.request()`。
- 測試輔助：`test/helpers/createTestApp.ts`（記憶體 SQLite、固定今天 2026-12-14、假 GitHub client、假 logger）、`test/helpers/createTestDb.ts`。

## 執行本工作的測試

從 workspace 根目錄執行：

```bash
npx vitest run test/registry/systemSummary.test.ts test/web/systems.test.ts test/web/layout.test.ts
```

## 預期覆蓋

- 不設行覆蓋率門檻（`team.md`）；每條需求（FR1～FR6、NFR1）至少一個測試，涵蓋 Issue #15 AC1～AC8。
- 預計約 11 個測試：排序純函式 3 個、登錄彙總 3 個、路由與版面 5 個以上。

## Mock／Stub

- 一律使用 `createTestApp()` 的假 GitHub client 與假 logger，不呼叫真正的 GitHub。
- 需要自訂資料時用 `createTestApp({ seed: false })`，再以 `deps.registry.create(..., testToday, "user")` 建資料。

## 測試資料

- 每個測試一個獨立的記憶體 SQLite，`afterEach` 關閉連線。
- 已關閉與接受風險的資料：建立後在測試中以 Drizzle `db.update(vulnerabilities).set({ status }).where(eq(vulnerabilities.id, id))` 直接改狀態，因為 `VulnRegistry` 尚無改狀態的方法。
- 優先級由 TriageRules 計算：測試以 severity、exposure、exploitAvailable 組合造出 P1～P4，severity 為 null 時是待分級；組合依 `src/triage/triageRules.ts` 選定。
