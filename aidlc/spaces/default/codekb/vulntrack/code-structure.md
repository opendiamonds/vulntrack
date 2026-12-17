# 程式結構（Code Structure）

## 目錄組織

```
.
├── src/
│   ├── server.ts            啟動程式（npm run dev）
│   ├── app.ts               createApp(deps)：安全標頭、錯誤頁、路由、靜態檔
│   ├── config.ts            非機密常數（AWS Security Agent 帳號名稱佔位值）
│   ├── settings.ts          AppSettings 與 Clock
│   ├── dates.ts             YYYY-MM-DD 日曆日計算
│   ├── logger.ts            繁中單行終端機 log
│   ├── contracts/           共用型別與介面（domain、github、registry、result、notices…）
│   ├── db/                  open.ts、ensureSchema.ts、schema/（vulnerabilities 資料表）
│   ├── triage/              優先級與期限規則
│   ├── registry/            漏洞資料表的唯一讀寫元件
│   ├── seed/                10 筆種子資料
│   ├── sources/             來源清單
│   ├── sync/                骨架同步
│   ├── github/              開發用示範 GitHub client
│   └── web/                 layout.tsx、paths.ts、listQuery.ts、routes/（list.tsx、sync.ts）
├── public/style.css         唯一樣式表
├── test/                    Vitest 測試，依 src 分資料夾；fakes/、helpers/
├── docs/                    架構總覽與工作坊文件
├── vision.md、vision-slice2.md   原始規格
└── package.json、tsconfig.json、vitest.config.ts、eslint.config.js、.prettierrc.json、.nvmrc、.env.example
```

沒有 `README.md`。

## 檔案分類

| 類別 | 檔案 |
|---|---|
| Model/Entity | `src/contracts/domain.ts`、`src/db/schema/vulnerabilities.ts` |
| Controller/Handler | `src/web/routes/list.tsx`、`src/web/routes/sync.ts` |
| Service/UseCase | `src/sync/skeletonSync.ts`、`src/triage/triageRules.ts`、`src/seed/seedData.ts` |
| Repository/DAO | `src/registry/vulnRegistry.ts` |
| Utility/Helper | `src/dates.ts`、`src/web/paths.ts`、`src/web/listQuery.ts`、`src/logger.ts` |
| Configuration | `src/server.ts`、`src/app.ts`、`src/config.ts`、`src/settings.ts`、`src/sources/sourceCatalog.ts`、`src/db/open.ts` |
| Middleware | `src/app.ts` 內的 `secureHeaders` 與 `onError` |
| Migration | `src/db/ensureSchema.ts`（啟動時建表／補欄位，非版本化 migration） |
| Static/Asset | `src/web/layout.tsx`（JSX 版面）、`public/style.css` |
| Contracts | `src/contracts/*.ts`（介面、結果型別、訊息代碼、log 事件） |
| Integration（示範） | `src/github/demoGitHubClient.ts` |
| Test | `test/**/*.test.ts`、`test/fakes/*`、`test/helpers/*` |

## 程式慣例

- 每個檔案開頭有繁中說明註解，並標註需求編號（BR／FR／NFR）與 Unit 編號。
- 工廠函式（`createXxx`）回傳實作介面的物件，不使用 class（`SchemaUpgradeError` 例外）。
- 列舉以 `as const` 陣列定義，型別由陣列推導；中文名稱另以對照表提供。
- 後續 Unit 擴充方式：在 `src/web/routes/` 新增 `register(app, deps)` 並在 `src/app.ts` 加一行（順序與導覽擴充見 `architecture.md`「擴充點」）；新資料表在 `src/db/schema/index.ts` 註冊。
- 查詢參數驗證：每頁一個 `xxxQuery.ts`，以 zod 物件定義，每個欄位 `.optional().catch(undefined)`，單一欄位不合法只忽略、不回錯誤；`parseXxxQuery()` 把結果轉成頁面用的型別（`src/web/listQuery.ts`）。
- 頁面元件：路由檔內以小型 JSX 函式元件輸出列（例如 `VulnRow`），空值以常數 `"—"` 顯示，文字一律 `{value}` 跳脫輸出（`src/web/routes/list.tsx`）。
- 路由測試：每個測試檔以 `setup()` 包 `createTestApp()`，`afterEach` 關閉 `db.$client`，以正規表示式或 `data-testid` 檢查 HTML（`test/web/*.test.ts`）。
- 識別字英文 camelCase、型別 PascalCase；使用者看得到的文字皆為繁體中文。

元件職責見 `component-inventory.md`；模組相依見 `dependencies.md`。
