# 程式品質評估（Code Quality Assessment）

## 測試

- 框架：Vitest（`vitest.config.ts`：node 環境，收 `src/**`、`test/**` 的 `*.test.ts(x)`，`passWithNoTests: true`）。
- 16 個測試檔：`test/db/`、`test/registry/`、`test/seed/`、`test/sync/`、`test/triage/`、`test/web/`（`app`、`layout`、`paths`、`security`）、`test/securityAgent/`（7 檔，一檔對一模組）。
- 隔離：每個測試一個記憶體 SQLite（`test/helpers/createTestDb.ts`）；固定「今天」為 2026-12-14；GitHub 一律用假 client（`test/fakes/fakeGitHubClient.ts`），不連網路；Security Agent 以假 cloner／runner／workspace 測試。
- 路由測試模式（新頁面應沿用）：
  - 每個測試檔以模組變數保存 `testApp`，`afterEach` 關閉 `db.$client`（`test/web/app.test.ts:6-16`）。
  - HTML 以字串／正規表示式斷言；以 `data-testid`（`vuln-row`、`notice`、`sync-button`）計數。
  - 跳脫：以 `<script>`、`<b>` 標題／受影響系統確認輸出為 `&lt;…&gt;`（`test/web/app.test.ts:80-100`）。
  - 版面：以 regex 抽出 `<nav aria-label="主要導覽">`，檢查 `href="./"`＋`aria-current="page"`（`test/web/layout.test.ts:248-253`）；斷言頁面不含 `href="/`、`action="/`、`src="/`（相對網址 FR9.1，`layout.test.ts:304-311`）。
  - 預設種子下每個受影響系統各 1 筆、狀態只有 `new`／`in_progress`；要測「同系統多筆」或「已關閉不計入」需以 `seed: false` 自建資料（`registry.create` 只能建 `new`）。
- 已涵蓋：四個優先級與期限（含跨月跨年）、列表排序、`(source, source_key)` 去重、種子資料組成、同步成功／重複／未設定／401 不寫入、查詢參數不合法時忽略、XSS 跳脫、安全標頭、token 不外流、500 錯誤頁、版面無障礙結構、相對網址前綴、Security Agent 網址白名單／報告解析／對應去重／掃描流程。
- 尚無對應功能因而沒有測試：依系統彙總、逾期邊界、P1 不可接受風險、Issue 不重開、PR 關閉回寫、漏洞 404。
- 覆蓋率：沒有 coverage 設定或腳本；團隊不設行覆蓋率門檻。
- 本次只讀程式碼，未執行測試，不確認目前是否全綠。

## Lint 與格式

- ESLint flat config `eslint.config.js`：`@eslint/js` recommended＋`typescript-eslint` recommended＋`eslint-config-prettier`；`@typescript-eslint/no-explicit-any: error`；未使用變數允許 `_` 前綴參數；忽略相依、資料、coverage、`docs/` 與工具目錄。
- Prettier `.prettierrc.json`（`printWidth: 100`）；`.prettierignore` 排除所有 `*.md` 與 `docs/`。
- `src/`、`test/` 沒有 `eslint-disable`、`ts-ignore`、`ts-expect-error`。

## CI/CD

無管線檔；團隊刻意不建 CI，品質關卡在本機（`npm run check`）。

## 文件

- 根目錄已有 `README.md`（本次範圍外，未重新評估）。
- 原始碼註解品質佳：每個檔案開頭有繁中說明並標註需求與元件／Unit 編號；`contracts/` 型別有逐欄說明。
- 產品說明另見 `vision.md`、`vision-slice2.md`、`docs/architecture-overview.md`；`docs/` 其他檔案是工作坊分工與報告稿，含成員個資，不適合引用到 README。

## 品質速評

| 面向 | 評等 | 說明 |
|---|---|---|
| 命名清楚 | good | 英文識別字一致，中文標籤集中對照 |
| 函式大小 | good | 多數函式短小；`ensureSchema.ts` 較長但拆成多個小函式 |
| 錯誤處理 | good | `Result` 回傳預期失敗；程式錯誤才 throw，由 `app.onError` 接住 |
| 測試存在 | good | 每個已實作層都有測試 |
| 重複 | fair | 標題截斷邏輯在 sync 與 list 各寫一次 |
| 死碼 | fair | `registry.list()` 的篩選參數、`sync_busy` 分支、未接線的 `src/securityAgent/`（為後續 Unit 預留） |

## 技術債

1. **`list()` 不篩選、無彙總**：`src/registry/vulnRegistry.ts:109-122` 忽略 `filters`、`page`、`today`，一律回全部資料；沒有任何 GROUP BY／彙總查詢，`affected_system` 無索引。
2. **「未關閉」無單一定義**：沒有 open／closed 狀態集合常數；`src/contracts/domain.ts:4` 註明改 `VulnStatus` 相關列舉需經 Dev 2 同意。
3. **真正的 GitHub client 未實作**：`src/server.ts:61-62` 固定使用示範 client，`@octokit/rest` 未安裝。
4. **TODO**：`src/config.ts:10`（Issue #23），AWS Security Agent 正式帳號名稱未填，同步成功訊息會固定多一行「尚未設定」提示；為 `src/`、`test/` 唯一 TODO。
5. **詳細頁連結無路由**：列表標題連到 `vulns/<id>`（`src/web/routes/list.tsx:63`），但沒有該路由，也沒有 `app.notFound`，會落到 `serveStatic` 後得到 Hono 預設英文純文字 404。
6. **重導網址非相對**：`src/web/routes/sync.ts:10-28` 與 `buildNoticeUrl` 預設 `path = "/"`（`src/contracts/notices.ts:37`），與頁內一律相對網址的作法不一致。
7. **相對匯入副檔名不一致**：核心程式不帶副檔名、`src/securityAgent/*` 帶 `.js`；`team.md` Code Style 寫「相對匯入帶 `.js`」。`moduleResolution: Bundler` 兩者都接受，型別檢查不會擋。
8. **Security Agent 模組未接線**：完整領域模組與測試已在，但未註冊進 `createApp`／`AppDeps`（依團隊規則，等骨架合併後才接 HTTP）。
9. **按鈕停用規格未達成**：`vision.md` §5 要求沒設定 token 時 GitHub 按鈕停用；目前按鈕永遠可按，改以提示訊息處理（沿用前次掃描）。
10. **骨架同步只匯入第一則警示**（`src/sync/skeletonSync.ts:72-81`），`fixed` 固定為 0。
