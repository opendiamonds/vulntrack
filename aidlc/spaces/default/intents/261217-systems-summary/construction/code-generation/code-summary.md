# Code Summary：受影響系統彙總（Issue #15）

## 建立／修改的檔案

| 檔案 | 動作 | 內容 |
|---|---|---|
| `src/contracts/domain.ts` | 修改 | 新增 `openVulnStatuses`（`new`、`in_progress`、`fixed`），以 `satisfies readonly VulnStatus[]` 檢查；不改既有列舉（FR2.1） |
| `src/contracts/registry.ts` | 修改 | 新增 `SystemSummary` 介面與 `VulnRegistry.summarizeOpenBySystem()`（FR6） |
| `src/registry/systemSummary.ts` | 新增 | 純函式 `sortSystemSummaries()`、`compareCodePoints()`（FR3） |
| `src/registry/vulnRegistry.ts` | 修改 | 實作 `summarizeOpenBySystem()`：Drizzle `inArray` + `groupBy` + 條件計數（FR2.2～FR2.5、FR6） |
| `src/web/routes/systems.tsx` | 新增 | `GET /systems` 頁面、空狀態（FR1、FR4、NFR1、NFR4） |
| `src/web/layout.tsx` | 修改 | `NavItem` 加 `"systems"`，導覽加「受影響系統」相對連結與 `aria-current`（FR5） |
| `src/app.ts` | 修改 | 註冊 `/systems` 路由 |
| `test/registry/systemSummary.test.ts` | 新增 | 6 個測試：排序 3 個、登錄彙總 3 個 |
| `test/web/systems.test.ts` | 新增 | 7 個 `app.request()` 測試，涵蓋 AC1～AC8 |

## 主要決定

- 彙總放在 VulnRegistry，符合 ADR-002；路由不直接查資料庫。條件計數用 `sql` 樣板包住 Drizzle 的 `eq`／`isNull`，值以參數傳入，不拼字串。
- 名稱排序逐一比較 Unicode 碼位（`compareCodePoints()`），不用 JS `<`，因為 `<` 比的是 UTF-16 code unit，遇到 BMP 以外的字元時順序會不同。也不用 `localeCompare`，結果才不會隨語系改變。
- 合計在程式中由五欄相加，保證「未關閉合計」等於 P1～P4 加上待分級。
- 不改資料庫結構；`AppDeps` 不變。

## 測試

- `npm run check` 全過：型別、ESLint、Prettier 無錯誤；Vitest 18 個檔、271 個測試全綠，原有 258 個加上新增的 13 個。
- 單元範圍指令：`npx vitest run test/registry/systemSummary.test.ts test/web/systems.test.ts test/web/layout.test.ts`。
- 沒有寫了卻未執行的測試。

## 偏離計畫

- 計畫寫的是「依名稱碼位」；實作改為逐一比較碼位，避免 UTF-16 code unit 的差異，意圖不變。
- 已關閉與接受風險的測試資料，依單元測試說明在測試中以 Drizzle 直接更新 `status` 造出。
