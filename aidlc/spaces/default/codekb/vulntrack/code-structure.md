# Code Structure — VulnTrack

## 目錄配置

```
./
├── src/
│   ├── server.ts              啟動程式（組裝根）
│   ├── app.ts                 createApp(deps)：安全標頭、錯誤處理、路由註冊順序
│   ├── config.ts              非機密的程式內設定（AWS Security Agent 帳號佔位值）
│   ├── settings.ts            AppSettings、systemClock、fixedClock
│   ├── logger.ts              LogEvent → 一行繁中訊息
│   ├── dates.ts               YYYY-MM-DD 日曆日運算
│   ├── contracts/             所有元件的介面與共用型別（C1～C15）
│   ├── db/                    連線、ensureSchema、Drizzle schema
│   ├── registry/              VulnRegistry（唯一讀寫漏洞表）
│   ├── triage/                優先級、期限、逾期規則與訊息
│   ├── status/                狀態流程規則與訊息
│   ├── sources/               來源清單
│   ├── seed/                  種子資料
│   ├── sync/                  骨架同步
│   ├── github/                示範 GitHub client
│   ├── web/                   共同版面、工具與主線路由
│   │   └── routes/            list、detail、sync、vulnNotFound
│   └── securityAgent/         AWS Security Agent 掃描與上傳報告（自成一區）
│       ├── drizzle/           scans、scan_vulnerabilities 表與 store
│       └── web/               掃描頁路由與依賴組裝
├── public/style.css           手寫樣式表（serveStatic 提供）
├── scripts/scan-once.ts       手動跑一次真實掃描（不在 npm test）
├── test/                      Vitest 測試，鏡像 src/ 結構
│   ├── helpers/、fakes/       createTestApp、createTestDb、假 GitHub client、假 logger
│   └── fixtures/security-agent/  報告 JSON 範例
├── docs/                      PO 文件、團隊分工、spike、截圖
└── vision.md、vision-slice2.md、README.md、CLAUDE.md
```

## 檔案分類

| 類別 | 檔案 |
|---|---|
| Model/Entity | `src/contracts/domain.ts`、`src/db/schema/vulnerabilities.ts`、`src/securityAgent/drizzle/schema.ts`、`src/securityAgent/types.ts`、`src/securityAgent/importer.ts`（`ScanRecord`、`NewVulnFromScan`） |
| Contracts（介面） | `src/contracts/*.ts`（app、domain、github、logger、notices、registry、result、settings、sources、statusWorkflow、sync、triage）、`src/securityAgent/ports.ts`、`src/securityAgent/web/deps.ts` |
| Controller/Handler | `src/web/routes/list.tsx`、`detail.tsx`、`sync.ts`、`vulnNotFound.tsx`、`src/securityAgent/web/routes.tsx` |
| Service/UseCase | `src/sync/skeletonSync.ts`、`src/securityAgent/scanService.ts`、`src/securityAgent/importer.ts` |
| 純規則 | `src/triage/triageRules.ts`、`src/status/statusWorkflow.ts`、`src/securityAgent/mapping.ts`、`src/securityAgent/targetUrl.ts`、`src/securityAgent/report.ts` |
| Repository/DAO | `src/registry/vulnRegistry.ts`、`src/securityAgent/drizzle/scanStore.ts`、`src/securityAgent/codeReviewRegistry.ts`（記憶體版） |
| Adapter（外部程序） | `src/securityAgent/adapters.ts`、`src/github/demoGitHubClient.ts` |
| Utility/Helper | `src/dates.ts`、`src/web/paths.ts`、`src/web/vulnId.ts`、`src/web/listQuery.ts`、`src/web/externalLink.tsx`、`src/triage/triageMessages.ts`、`src/status/statusWorkflowMessages.ts` |
| View | `src/web/layout.tsx`、`src/web/notFoundPage.tsx`，以及各路由檔中的 JSX 元件 |
| Configuration | `src/server.ts`、`src/app.ts`、`src/config.ts`、`src/settings.ts`、`src/logger.ts`、`src/sources/sourceCatalog.ts`、`src/securityAgent/web/createScanWebDeps.ts` |
| Migration | `src/db/ensureSchema.ts`（依 schema 自動建表與補欄位，沒有遷移檔） |
| Seed | `src/seed/seedData.ts` |
| Test | `test/**/*.test.ts`（25 檔）、`test/helpers/`、`test/fakes/`、`test/fixtures/` |
| Static/Asset | `public/style.css` |
| Script | `scripts/scan-once.ts` |

## 程式慣例

- **路由模組**：每個畫面檔匯出 `register(app: Hono, deps: AppDeps)`，在 `src/app.ts` 加一行呼叫；路由不自己建立服務。
- **畫面**：Hono JSX，元件為一般函式；整頁以 `renderDocument(<Layout …>…</Layout>)` 包起（加 DOCTYPE）；`Layout` 需要 `requestPath` 以算相對前綴；文字一律 `{value}` 插值，不用 `raw()`。
- **測試掛點**：重要元素有 `data-testid`（例如 `vuln-row`、`detail-priority`、`notice`、`sync-button`）。
- **結果型別**：`ok(value)`、`fail(reason, fields?)`、`failAll([reasons], fields?)`；欄位錯誤放在 `fields`（鍵為欄位名）。
- **訊息分離**：英文代碼在 `contracts/result.ts`，繁中訊息在 `*Messages.ts` 或 `contracts/notices.ts`，以 `satisfies Record<Reason, string>` 保證完整。
- **查詢參數**：zod schema 每個欄位 `.optional().catch(undefined)`，單一欄位不合法只忽略該欄位。
- **重導網址**：只由 `buildNoticeUrl` 組出，只帶代碼與非負整數。
- **id 解析**：`parseVulnId` 只接受 `^[1-9][0-9]{0,15}$` 且為安全整數；失敗一律 404。
- **檔頭註解**：每個檔案開頭以繁中說明用途並標註需求編號（FR／BR／NFR／AC／U 編號）。
- **匯入副檔名**：`src/securityAgent/`、`scripts/` 的相對匯入帶 `.js`；其他 `src/` 檔案不帶（`moduleResolution: Bundler` 兩者都接受）。
- **註解掛點**：未來 Unit 要放的元件以 JSX 註解標出位置，例如 `detail.tsx` 的「U7：編輯／補齊分級按鈕放在這裡」。

## 依賴方向（內部）

`web/routes/*` → `contracts/*`、`web/*`、`triage/*` → （經 `AppDeps`）`registry` → `db/schema`、`triage`、`dates`。
`securityAgent/web` → `securityAgent/*` → `contracts/*`、`db/schema`。主線程式不 import `securityAgent/`，唯二例外是 `src/app.ts`（註冊掃描路由）、`src/server.ts`（組裝）、`src/contracts/app.ts`（`ScanWebDeps` 型別）與 `src/db/schema/index.ts`（註冊掃描表）。未發現循環匯入。
