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
│   ├── contracts/           共用型別與介面（app、domain、github、logger、notices、registry、result、settings、sources、sync、triage）
│   ├── db/                  open.ts、ensureSchema.ts、schema/（index.ts、vulnerabilities.ts）
│   ├── triage/              優先級與期限規則
│   ├── registry/            漏洞資料表的唯一讀寫元件
│   ├── seed/                10 筆種子資料
│   ├── sources/             來源清單
│   ├── sync/                骨架同步
│   ├── github/              開發用示範 GitHub client
│   ├── securityAgent/       AWS Security Agent 掃描領域模組（尚未接線）
│   └── web/                 layout.tsx、paths.ts、listQuery.ts、routes/（list.tsx、sync.ts）
├── public/style.css         唯一樣式表
├── test/                    Vitest 測試（16 個檔），依 src 分資料夾；fakes/、helpers/、fixtures/security-agent/
├── scripts/                 開發用手動檢查腳本（不在 npm test 內，納入型別檢查）
├── docs/                    架構總覽與工作坊文件
├── README.md、vision.md、vision-slice2.md
└── package.json、tsconfig.json、vitest.config.ts、eslint.config.js、.prettierrc.json、.nvmrc、.env.example
```

## 檔案分類

| 類別 | 檔案 |
|---|---|
| Model/Entity | `src/contracts/domain.ts`、`src/db/schema/vulnerabilities.ts` |
| Controller/Handler | `src/web/routes/list.tsx`、`src/web/routes/sync.ts` |
| Service/UseCase | `src/sync/skeletonSync.ts`、`src/triage/triageRules.ts`、`src/seed/seedData.ts`、`src/securityAgent/scanService.ts`、`src/securityAgent/importer.ts` |
| Repository/DAO | `src/registry/vulnRegistry.ts` |
| Utility/Helper | `src/dates.ts`、`src/web/paths.ts`、`src/web/listQuery.ts`、`src/logger.ts` |
| Configuration | `src/server.ts`、`src/app.ts`、`src/config.ts`、`src/settings.ts`、`src/sources/sourceCatalog.ts`、`src/db/open.ts` |
| Middleware | `src/app.ts` 內的 `secureHeaders` 與 `onError` |
| Migration | `src/db/ensureSchema.ts`（啟動時建表／補欄位，非版本化 migration） |
| Static/Asset | `src/web/layout.tsx`（JSX 版面）、`public/style.css` |
| Contracts | `src/contracts/*.ts`、`src/securityAgent/ports.ts`、`src/securityAgent/types.ts` |
| Integration | `src/github/demoGitHubClient.ts`（示範）、`src/securityAgent/adapters.ts`（git／Claude Code 子程序） |
| Test | `test/**/*.test.ts(x)`、`test/fakes/*`、`test/helpers/*`、`test/fixtures/*` |

## 程式慣例

- 每個檔案開頭有繁中說明註解，並標註需求編號（BR／FR／NFR／AC／ADR）與元件／Unit 編號。
- 工廠函式（`createXxx`）回傳實作介面的物件，不使用 class（`SchemaUpgradeError` 例外）。
- 列舉以 `as const` 陣列定義，型別由陣列推導；中文名稱另以對照表提供（例如 `vulnStatusLabels`）。
- 後續 Unit 擴充方式：在 `src/web/routes/` 新增 `register(app, deps)` 並在 `src/app.ts` 加一行；新資料表在 `src/db/schema/index.ts` 註冊。
- 畫面慣例（`src/web/routes/list.tsx:56-60、95-121`）：`Layout`＋`renderDocument`；`card table-scroll` 包 `<table>`、`<th scope="col">`；`data-testid`；空狀態 `<p class="empty-state">`；優先級 class `priority priority-p1`…`priority-untriaged`；文字一律以 `{value}` 跳脫，不用 `raw()`、inline style 或 script（CSP）。
- 相對匯入副檔名不一致：核心程式（`src/app.ts`、`src/web/*`、`src/contracts/*`、`src/registry/*`）不帶副檔名，`src/securityAgent/*` 帶 `.js`（見 `code-quality-assessment.md`）。
- 識別字英文 camelCase、型別 PascalCase；使用者看得到的文字皆為繁體中文。

元件職責見 `component-inventory.md`；模組相依見 `dependencies.md`。
