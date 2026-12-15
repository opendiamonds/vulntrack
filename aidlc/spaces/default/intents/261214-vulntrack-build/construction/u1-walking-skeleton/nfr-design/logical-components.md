# U1 骨架：邏輯元件

> Unit：`u1-walking-skeleton`。依據：本階段的 `security-design.md`、`reliability-design.md`、`observability-design.md`、`performance-design.md`、`scalability-design.md`；`nfr-requirements/tech-stack-decisions.md`（NFR2.1～NFR2.3、NFR8.1～NFR8.2）；`functional-design/functional-spec.md`（第 2、3 節）；`contract-summary.md`（C1～C15）。

整個 VulnTrack 是一個 Node.js 程序、一個 Hono app、一個 SQLite 檔（ADR-007）。沒有基礎設施元件需要部署；下表列出程式內的邏輯元件，以及各項 NFR 設計落在哪裡。

## 元件清單

| 元件 | 檔案 | 職責 | 套用的 NFR 設計 |
|------|------|------|------------------|
| 啟動程式 | `src/server.ts` | 讀 `.env`、開資料庫、`ensureSchema`、種子資料、組裝依賴、只聽 127.0.0.1:3000、啟動失敗的中文說明 | NFR3.1、NFR6.1、NFR1.8 |
| 組裝處 | `src/app.ts`（`createApp(deps)`） | `secureHeaders`、`app.onError`、註冊路由、靜態檔 | NFR6.2 擴充點、Q2 安全標頭、NFR1.5 |
| 共用約定 | `src/contracts/*.ts` | C1～C14 型別、`notices.ts`、`logger.ts` | NFR2.3、NFR9.3 |
| 資料庫 | `src/db/open.ts`、`src/db/ensureSchema.ts`、`src/db/schema/` | 連線設定、依 Drizzle schema 建表補欄位 | NFR1.7、NFR7.3、NFR10.1 |
| 漏洞登錄 | `src/registry/vulnRegistry.ts` | 唯一讀寫資料表的元件 | NFR4.2 |
| 分級規則 | `src/triage/triageRules.ts` | 優先級與期限，不依來源 | NFR7.1 |
| 來源清單 | `src/sources/sourceCatalog.ts` | 來源代碼與中文名稱 | NFR7.2 |
| 設定 | `src/settings.ts`、`src/config.ts` | `AppSettings`（token 藏在閉包）、`Clock` | NFR3.2、NFR1.3 |
| GitHub | `src/contracts/github.ts`、`src/github/demoAlerts.ts` | 介面與開發用示範資料 | NFR1.1 |
| 骨架同步 | `src/sync/skeletonSync.ts` | 先讀後寫、只寫一次 | NFR1.6 |
| 紀錄 | `src/logger.ts` | 終端機 logger | NFR9.1、NFR9.2 |
| 網頁 | `src/web/routes/list.tsx`、`src/web/routes/sync.ts`、`src/web/listQuery.ts`、`public/style.css` | 列表、同步、查詢參數驗證；Hono JSX 跳脫輸出；繁體中文文字 | NFR4.1、NFR4.3、NFR4.4、NFR8.1 |
| 測試輔助 | `test/helpers/createTestApp.ts`、`test/fakes/` | 記憶體資料庫、固定今天、假 client、假 logger | NFR1.1～NFR1.4 |

## 依賴方向

```mermaid
flowchart TD
  server[server.ts] --> app[app.ts createApp]
  server --> db[db]
  app --> web[web routes]
  web --> sync[skeletonSync]
  web --> registry[VulnRegistry]
  sync --> registry
  sync --> gh[GitHubClient]
  sync --> settings[AppSettings]
  registry --> triage[TriageRules]
  registry --> db
  web --> catalog[SourceCatalog]
  all[所有元件] -.-> contracts[contracts]
```

文字說明：`server.ts` 建立資料庫與其他依賴後交給 `createApp`；路由呼叫骨架同步與漏洞登錄；骨架同步再呼叫 GitHubClient、AppSettings 與漏洞登錄；漏洞登錄使用分級規則並存取資料庫。所有元件都只從 `contracts` 匯入共用型別。

## 失敗範圍

| 失敗 | 影響範圍 | 隔離方式 |
|------|----------|----------|
| GitHub 錯誤（U9 起） | 只有這次同步 | 結果物件，不寫入，重導訊息 |
| 單一請求的程式錯誤 | 只有這個請求 | `app.onError` 回 500，程序繼續執行 |
| 資料庫無法開啟或補欄位失敗 | 整個程式 | 啟動時就結束，不提供半套服務 |

## 型別與語言（NFR2.1、NFR2.2、NFR8.1、NFR8.2）

`tsconfig.json` 開 `strict: true`；ESLint 開 `@typescript-eslint/no-explicit-any`。使用者看得到的文字只放在 JSX 與 `notices.ts`、`src/logger.ts`，全部繁體中文；識別字 camelCase／PascalCase，列舉值英文代碼。
