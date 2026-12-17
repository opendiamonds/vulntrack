# VulnTrack

VulnTrack 是一個只在本機執行的應用系統漏洞管理網頁：把 Dependabot、AWS Security Agent、人工發現等不同來源的漏洞集中在同一張清單，依固定規則排出優先級，並追蹤每一筆的修補期限。

> repo 中的漏洞、系統名稱與處理人全部是虛構資料。本專案只在本機執行，不上線、不部署到雲端，也不使用 Docker 或 CI/CD。

## 畫面截圖

以下截圖都是從本機執行中的服務（`npm run dev`）以無頭瀏覽器擷取的實際畫面，資料為啟動時自動載入的虛構種子資料，以及示範 client 匯入的一筆虛構漏洞。訊息畫面以網址查詢參數產生（例如 `/?notice=no_token`），和按下「同步 GitHub」後重導到的頁面相同。

### 漏洞列表

![漏洞列表：10 筆虛構漏洞依優先級與修補期限排序，每筆有彩色優先級標籤](docs/screenshots/list.png)

桌面寬度（1280px）的漏洞列表，依優先級與修補期限排序，P1～P4 以不同顏色的標籤區分。

### 同步成功

![漏洞列表上方顯示綠色的「同步完成：本次新增 1 筆、自動改成已修復 0 筆」訊息，列表最後多出一筆來源為 Dependabot 的「待分級」漏洞](docs/screenshots/sync-success.png)

按下「同步 GitHub」後的列表（`/?notice=sync&added=1&fixed=0&sa_unset=1`）：示範資料匯入一筆「待分級」的 Dependabot 漏洞，排在列表最後，沒有優先級與修補期限。訊息的第二行「尚未設定 AWS Security Agent 帳號名稱……」是因為示範環境沒有設定 AWS Security Agent 帳號，所以這次沒有匯入它的審查意見。

### 未設定 GitHub token

![漏洞列表上方顯示黃色的「尚未設定 GitHub token 或 repo」訊息](docs/screenshots/notice-no-token.png)

沒有 `.env`，或 `GITHUB_TOKEN`、`GITHUB_REPO` 任一個是空值時按「同步 GitHub」，會顯示這則「需要注意」訊息（`/?notice=no_token`）。

### 同步失敗

![漏洞列表上方顯示紅色的「GitHub 同步失敗：請確認 token」訊息](docs/screenshots/notice-sync-error.png)

GitHub 回傳錯誤（例如 401）時顯示的錯誤訊息（`/?notice=sync_error&reason=401`）。目前的示範 client 不會真的失敗，這張圖是失敗時會重導到的同一個頁面。

### 窄螢幕

![寬 375px 的漏洞列表，頁首與按鈕改為上下排列，表格只露出優先級與標題兩欄](docs/screenshots/mobile-list.png)

寬 375px（手機尺寸）的列表。頁首、標題與按鈕改成上下排列；表格放在可橫向捲動的區塊裡，其餘欄位往右捲動即可看到。

## 功能

### 目前可用

- **漏洞列表**：依優先級與修補期限排序，以彩色標籤顯示優先級。
- **種子資料**：第一次啟動、資料庫是空的時候，自動載入 10 筆虛構的人工發現漏洞（P1～P4 都有）。
- **同步 GitHub**：按下按鈕後，從不連網的示範資料匯入一筆「待分級」的 Dependabot 漏洞，以來源網址去重；目前還沒有連到真正的 GitHub。結果分成三種訊息：同步完成、尚未設定 token、同步失敗。
- **共同版面**：頁首、主要導覽、「跳到主要內容」連結，以及窄螢幕樣式。
- **SOC 通報上傳與立即盤點**：在「SOC 通報」頁上傳 SOC 通報 JSON（1 MB 以內），立即列出每則通報相關的未關閉漏洞與受影響系統，並標出需要人工確認的項目。
- **漏洞趨勢頁（`/trends`）**：從今天往回每 7 天一段（可選 4／12／26 週），列出各段新發現數、嚴重度與來源組成、至今仍未關閉數，並比較最近 4 週與前 4 週。
- **AWS Security Agent 掃描（實驗功能，尚無畫面）**：`src/securityAgent/` 已有依 GitHub URL 掃描、解析報告、對應並去重漏洞的模組。目前只能用開發指令手動跑一次：`npx tsx scripts/scan-once.ts https://github.com/<owner>/<repo>`，結果寫到 `data/scans/last-run.json`，不寫入資料庫。需要先設定下方的 `SECURITY_AGENT_*` 變數，而且會呼叫真正的 AWS 服務。
- **漏洞分析代理（實驗功能，預設關閉）**：在「漏洞分析代理」頁用一句中文提問，由本機的 Claude Code 依漏洞資料快照（不含處理人與連結）在背景回答；在 `.env` 設定 `ANALYSIS_AGENT_ENABLED=true` 並安裝 Claude Code CLI 才會啟用。

### 規劃中（尚未實作）

- 漏洞詳細頁
- 篩選與分頁
- 逾期標示
- 狀態流程（新發現 → 處理中 → 已修復 → 已關閉）與接受風險
- 新增／編輯漏洞的表單
- 總覽頁
- 真正的 GitHub 串接（Dependabot 警示、AWS Security Agent 審查意見）
- AWS Security Agent 掃描與上傳報告的頁面
- 一鍵開 GitHub Issue
- PR 關閉 Issue 後自動回寫「已修復」

## 優先級規則

優先級由固定規則計算，不是由 AI 判斷；「對外曝露」與「已有公開攻擊程式」由人判斷後填寫。規則實作在 `src/triage/triageRules.ts`。

| 優先級 | 條件                                                       | 修補期限 |
| ------ | ---------------------------------------------------------- | -------- |
| P1     | Critical 或 High，且對外曝露，且已有公開攻擊程式           | 3 天     |
| P2     | 其他 Critical；或 High 且（對外曝露或已有公開攻擊程式）    | 14 天    |
| P3     | 其他 High；或 Medium 且對外曝露                            | 60 天    |
| P4     | 其餘                                                       | 180 天   |
| 待分級 | 嚴重度為空，或「對外曝露」「已有公開攻擊程式」任一為未判斷 | 無       |

- 修補期限從「發現日」起算（日曆日）。
- 「待分級」的漏洞沒有優先級，也沒有修補期限。

## 快速開始

需要 Node.js 24（版本寫在 `.nvmrc`）與 npm。

```bash
npm install
cp .env.example .env   # 選擇性；不建立時，同步會顯示「尚未設定 GitHub token 或 repo」
npm run dev
```

啟動後開啟 <http://127.0.0.1:3000>。主機與埠固定為 `127.0.0.1:3000`；埠被其他程式占用時，程式會提示後結束。

- 第一次啟動會自動建立 `data/app.db` 與資料表，並載入種子資料。
- 想重設資料：停止伺服器，刪除 `data/app.db`（以及同目錄的 `app.db-*` 檔），再重新啟動即可重建。
- 按 Ctrl+C 停止伺服器。

## 環境變數

複製 `.env.example` 為 `.env` 後填寫。

| 變數                            | 格式                                      | 用途                                                         |
| ------------------------------- | ----------------------------------------- | ------------------------------------------------------------ |
| `GITHUB_TOKEN`                  | GitHub fine-grained personal access token | 判斷 GitHub 是否已設定；之後串接真正的 GitHub 時使用         |
| `GITHUB_REPO`                   | `owner/repo`                              | 要同步的目標 repo                                            |
| `SECURITY_AGENT_ENABLED`        | `true`／`false`                           | 是否啟用「依 GitHub URL 自動掃描」（實驗功能，預設 `false`） |
| `SECURITY_AGENT_ALLOWED_OWNERS` | 以逗號分隔的 GitHub 帳號                  | 允許掃描的帳號白名單                                         |
| `SECURITY_AGENT_SPACE_ID`       | `as-...`                                  | AWS Security Agent 的 Agent Space 編號                       |
| `SECURITY_AGENT_REGION`         | AWS 區域，例如 `us-east-1`                | Agent Space 所在的區域                                       |
| `SECURITY_AGENT_PLUGIN_DIR`     | 目錄路徑                                  | AWS Security Agent plugin 的安裝目錄                         |

- `GITHUB_TOKEN`、`GITHUB_REPO` 兩個都要有非空值，才算「已設定」。
- `SECURITY_AGENT_*` 只有手動掃描（`scripts/scan-once.ts`）會用到；沒有設定時，列表與同步照常運作。
- 目前同步使用不連網的示範資料，`.env.example` 裡的範本值就能示範同步。
- 之後串接真正的 GitHub 時，token 只授權示範 repo 的 Issues 讀寫、Pull requests 唯讀、Dependabot alerts 唯讀。
- `.env` 已列入 `.gitignore`，**不可提交**；也不要把任何 token 貼進 repo、Issue 或 PR。

## 常用指令

| 指令                   | 內容                                            |
| ---------------------- | ----------------------------------------------- |
| `npm run dev`          | 以 `tsx` 啟動伺服器                             |
| `npm test`             | 執行 Vitest 測試（`vitest run`）                |
| `npm run test:watch`   | 以監看模式執行 Vitest                           |
| `npm run typecheck`    | 型別檢查（`tsc --noEmit`）                      |
| `npm run lint`         | ESLint 檢查                                     |
| `npm run lint:fix`     | ESLint 檢查並自動修正                           |
| `npm run format`       | 以 Prettier 格式化                              |
| `npm run format:check` | 檢查 Prettier 格式                              |
| `npm run check`        | 依序執行 typecheck → lint → format:check → test |

開 PR 前請先跑 `npm run check`，全部通過才開 PR。本專案沒有 CI，品質關卡在本機把守。

## 技術棧

- **語言**：TypeScript（`strict: true`），以 `tsx` 直接執行；Node.js 24 LTS；只用 npm。
- **Web**：Hono＋`@hono/node-server`，以 Hono JSX 在伺服器端渲染頁面。
- **前端**：沒有前端框架、沒有前端 JavaScript、沒有前端 build；樣式只有手寫的 `public/style.css`。
- **資料**：Drizzle ORM＋better-sqlite3，資料存在 `data/app.db`。
- **驗證**：zod。
- **測試**：Vitest；HTTP 以 Hono 的 `app.request()` 測試，測試使用假的 GitHub client 與獨立的記憶體 SQLite。
- **品質**：ESLint（typescript-eslint，禁止 `any`）、Prettier。

## 目錄結構

```
.
├── src/
│   ├── server.ts        啟動程式（npm run dev）
│   ├── app.ts           建立 Hono app：安全標頭、錯誤頁、路由、靜態檔
│   ├── contracts/       共用型別與介面
│   ├── db/              資料庫連線、建表與資料表定義
│   ├── triage/          優先級與修補期限規則
│   ├── registry/        漏洞資料表的讀寫
│   ├── seed/            種子資料
│   ├── sources/         漏洞來源清單
│   ├── sync/            同步 GitHub
│   ├── github/          開發用的示範 GitHub client
│   ├── securityAgent/   AWS Security Agent 掃描、報告解析與漏洞對應（實驗功能）
│   └── web/             共同版面與頁面路由
├── scripts/             開發用指令（scan-once.ts：手動跑一次掃描）
├── public/style.css     唯一的樣式表
├── test/                Vitest 測試（依 src 分資料夾，另有 fakes/、helpers/）
├── docs/                架構總覽、截圖等專案文件
├── data/                本機資料庫（自動建立，不提交）
├── vision.md            產品規格
└── vision-slice2.md     第二片規格
```

## 參考文件

- [`vision.md`](vision.md)：產品規格
- [`vision-slice2.md`](vision-slice2.md)：第二片規格（AI 修補建議）
- [`docs/architecture-overview.md`](docs/architecture-overview.md)：架構總覽
