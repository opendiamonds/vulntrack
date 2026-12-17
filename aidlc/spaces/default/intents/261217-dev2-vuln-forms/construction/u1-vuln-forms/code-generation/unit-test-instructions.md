# 單元測試說明：u1-vuln-forms

## 測試框架

- Vitest（既有 `vitest.config.ts`，不需新增設定）；HTTP 以 Hono 的 `app.request()` 測試。
- 測試輔助：`test/helpers/createTestApp.ts`（記憶體 SQLite、固定今天 `2026-12-14`、假 GitHub client、假 logger）、`test/helpers/createTestDb.ts`。

## 本 Unit 的測試指令

從專案根目錄執行：

```bash
npx vitest run test/status/checkEdit.test.ts test/status/statusWorkflowMessages.test.ts test/registry/vulnRegistryUpdate.test.ts test/web/vulnForm.test.ts
```

各層完成時可只跑該層：

```bash
npx vitest run test/status/checkEdit.test.ts test/status/statusWorkflowMessages.test.ts
npx vitest run test/registry/vulnRegistryUpdate.test.ts
npx vitest run test/web/vulnForm.test.ts
```

## 預期覆蓋

- 不設行覆蓋率門檻（團隊 Testing Posture；專案未安裝覆蓋率工具）。
- 最低要求：US6.1、US6.2、US2.3 的每個驗收條件至少一個測試；`checkEdit` 每條規則與組合；`vision.md` §5 必測清單中的「P1 不可接受風險」與「404」保持通過。
- 既有測試全部保持通過（由 Build and Test 以 `npm run check` 跑完整套件）。

## 替身與隔離

- 不呼叫真正的 GitHub：沿用假 GitHub client。
- 每個測試使用獨立的記憶體 SQLite；「今天」固定為 `testToday`。
- `checkEdit` 是純函式，不需要替身。

## 測試資料

- 路由測試可用 `createTestApp({ seed: false })` 再以 `deps.registry.create(...)` 建立需要的漏洞；不同狀態以直接更新資料表或既有種子資料取得（只在測試中）。
- 不使用真實個資；標題、處理人用虛構文字。
