# 程式品質評估（Code Quality Assessment）

## 測試

- 框架：Vitest（`vitest.config.ts`：node 環境，收 `src/**`、`test/**` 的 `*.test.ts(x)`，`passWithNoTests: true`）。
- 11 個測試檔：`test/db/`、`test/registry/`、`test/seed/`、`test/sync/`、`test/triage/`、`test/web/`（`app`、`layout`、`paths`、`security`）。
- 隔離：每個測試一個記憶體 SQLite（`test/helpers/createTestDb.ts`）；固定「今天」為 2026-12-14；GitHub 一律用假 client（`test/fakes/fakeGitHubClient.ts`），不連網路。
- 已涵蓋：四個優先級與期限（含跨月跨年）、列表排序、`(source, source_key)` 去重、種子資料組成、同步成功／重複／未設定／401 不寫入、查詢參數不合法時忽略、XSS 跳脫、安全標頭、token 不外流、500 錯誤頁、版面無障礙結構、相對網址前綴。
- 尚無對應功能因而沒有測試：逾期邊界、P1 不可接受風險、Issue 不重開、PR 關閉回寫、漏洞 404（`vision.md` §5 必測清單的其餘項目）。
- 覆蓋率：沒有 coverage 設定或腳本；團隊不設行覆蓋率門檻。
- 本次只讀程式碼，未執行測試，不確認目前是否全綠。

## Lint 與格式

- ESLint flat config `eslint.config.js`：`@eslint/js` recommended＋`typescript-eslint` recommended＋`eslint-config-prettier`；`@typescript-eslint/no-explicit-any: error`；未使用變數允許 `_` 前綴參數；忽略相依、資料、coverage、`docs/` 與工具目錄。
- Prettier `.prettierrc.json`（`printWidth: 100`）；`.prettierignore` 排除所有 `*.md` 與 `docs/`，所以 Markdown 文件不受格式檢查。
- 沒有 `eslint-disable`、`ts-ignore`、`ts-expect-error`。

## CI/CD

無管線檔；團隊刻意不建 CI，品質關卡在本機（`npm run check`）。

## 文件

- **沒有 `README.md`**。
- 原始碼註解品質佳：每個檔案開頭有繁中說明並標註需求與 Unit 編號。
- 產品說明分散在 `vision.md`、`vision-slice2.md`、`docs/architecture-overview.md`（含 Mermaid 與文字版）；`CLAUDE.md` 只寫團隊協作規則；`docs/` 其他檔案是工作坊分工與報告稿，含成員個資，不適合引用到 README。

## 品質速評

| 面向 | 評等 | 說明 |
|---|---|---|
| 命名清楚 | good | 英文識別字一致，中文標籤集中對照 |
| 函式大小 | good | 多數函式短小；`ensureSchema.ts` 270 行但拆成多個小函式 |
| 錯誤處理 | good | `Result` 回傳預期失敗；啟動每步皆有繁中錯誤與結束碼 |
| 測試存在 | good | 每個已實作層都有測試 |
| 重複 | fair | 標題截斷邏輯在 sync 與 list 各寫一次 |
| 死碼 | fair | `registry.list()` 的篩選參數與 `sync_busy` 分支尚未使用（為後續 Unit 預留） |

## 技術債

1. **真正的 GitHub client 未實作**：`src/server.ts:61-62` 固定使用示範 client，`@octokit/rest` 未安裝。
2. **TODO**：`src/config.ts:10`，AWS Security Agent 正式帳號名稱未填，同步成功訊息會固定多一行「尚未設定」提示。
3. **詳細頁連結無路由**：列表標題連到 `vulns/<id>`（`src/web/routes/list.tsx:63`），但沒有該路由，也沒有 `app.notFound`，會得到 Hono 預設英文純文字 404。
4. **重導網址非相對**：`buildNoticeUrl` 預設 `path = "/"`（`src/contracts/notices.ts:37`），與頁內一律相對網址的作法不一致；在編輯器轉址網址下按同步，重導可能跳出轉址前綴。
5. **按鈕停用規格未達成**：`vision.md` §5 要求沒設定 token 時 GitHub 按鈕停用；目前按鈕永遠可按，改以提示訊息處理。
6. **骨架同步只匯入第一則警示**（`src/sync/skeletonSync.ts:72-81`），`fixed` 固定為 0。
7. **工作目錄有未提交改動**（2026-12-16 時）：現行版面依賴 `unit/ui-style` 分支未提交的修改與新檔（`src/web/paths.ts`、`test/web/layout.test.ts`、`test/web/paths.test.ts`）。2026-12-17 focused scan：這些檔案已存在於從 `main` 開出的分支中。
8. **列表參數未使用**：`VulnRegistry.list()` 忽略 `filters`、`page`、`today`（`src/registry/vulnRegistry.ts:109`）；呼叫端目前一律拿到全部列。
9. **沒有狀態歷史**：`StatusChange` 只有型別、沒有資料表，也沒有關閉日欄位（`src/contracts/domain.ts:78-90`）；依時間點的狀態統計無法做。
10. **測試的「今天」無法覆寫**：`createTestApp` 固定 `2026-12-14`（`test/helpers/createTestApp.ts:15`、`:38`）；需要其他日期的路由測試必須擴充選項或自行組 deps。
