# U3 `u3-detail-and-404` 單元測試說明

## 測試框架與設定

- Vitest（專案既有設定，不新增設定檔）。HTTP 以 Hono 的 `app.request()` 測試。
- 測試輔助：`test/helpers/createTestApp.ts`（記憶體 SQLite、固定今天 2026-12-14、假 GitHub client、假 logger、種子資料；`wrapRegistry` 可包住登錄計數）。

## 執行本 Unit 的測試

在專案根目錄執行：

```bash
npx vitest run test/web/vulnId.test.ts test/web/detail.test.ts test/registry/vulnRegistry.test.ts
```

這個指令在第一個測試步驟（Step 3）之前就能執行；檔案尚未建立時 Vitest 只跑存在的檔案。

## 本 Unit 的測試

| 檔案 | 內容 | 數量 |
|------|------|------|
| `test/registry/vulnRegistry.test.ts`（新增 2 個） | `getById` 找得到／找不到 | 2 |
| `test/web/vulnId.test.ts` | `parseVulnId` 表格式（W3 全部列＋邊界） | 1 組 |
| `test/web/detail.test.ts` | 詳細頁、待分級、Issue、跳脫、外部連結、404、不回顯、路由順序、呼叫次數、token 與 log | 10 |

## 覆蓋率目標

不設行覆蓋率門檻（`team.md` Testing Posture；專案未安裝覆蓋率工具）。最低要求是 vision §5 必測項「不存在的漏洞回 404」，以及 `nfr-design/security-design.md` 第 7 節列的每一項。

## Mock／Stub 原則

- 不呼叫 GitHub；使用 `createTestApp` 內建的假 client。
- 呼叫次數用 `wrapRegistry` 包住真的記憶體登錄計數，不另寫假登錄。
- log 檢查用 `test/fakes/fakeLogger.ts`。

## 測試資料

- 預設種子資料（`seedData`）提供一般與待分級的漏洞；需要特定欄位（`<script>` 標題、`javascript:` 來源連結、有 Issue）時，在測試內用 `deps.registry.create(...)` 新增，再以回傳的 id 開頁。有 Issue 的資料若 `create` 不支援 Issue 欄位，則直接以 Drizzle 更新該列的 `issue_number`、`issue_url`（只在測試中）。
- 每個測試呼叫一次 `createTestApp()`，資料互不影響。
