# U1 骨架：資安需求

> Unit：`u1-walking-skeleton`。依據：`requirements.md`（NFR3、NFR4、NFR6、§4 限制）、`contract-summary.md`（C2、C4、C14、C15）、本 Unit 的 `functional-spec.md`（W1～W3、第 7、8 節）與 `rules.md`（BR3.5、BR4.2、BR6.2、BR7.1～BR7.4）、`nfr-requirements-questions.md` Q1。
> 每條需求沿用 inception 的 NFR 編號再加子編號。

## 威脅情境

VulnTrack 是單人在自己電腦上使用的網頁，沒有登入、不對外開放。骨架會碰到的風險只有四種：token 外流、匯入的文字被當成網頁程式執行、SQL 注入，以及別的網站經由瀏覽器對本機送出請求。

| 威脅 | 骨架的處理 | 需求 |
|------|------------|------|
| token 出現在頁面、錯誤或 log | token 只交給 GitHubClient 建構 | NFR3.1、NFR3.2 |
| `.env.example` 被誤當成真設定 | 只放明顯的假值並加註解 | NFR3.3 |
| 匯入的文字含 HTML 或 script | 一律跳脫輸出 | NFR4.1 |
| SQL 注入 | 只用 Drizzle 參數化查詢 | NFR4.2 |
| 網址參數被拿來塞文字 | 只接受固定代碼與數字，不合法就忽略 | NFR4.3、NFR4.4 |
| 從網路其他機器連線 | 只聽 127.0.0.1 | NFR6.1 |
| 別的網站讓瀏覽器送表單到本機（CSRF） | 不處理，已接受的風險 | NFR6.2 |

## 需求

| ID | 需求 | 驗證方式 |
|----|------|----------|
| NFR3.1 | `GITHUB_TOKEN`、`GITHUB_REPO` 只從 `.env` 讀取；`.env` 列在 `.gitignore`；repo 內不得有真實 token | 檢查 `.gitignore`；PR 審查 |
| NFR3.2 | `AppSettings.github()` 只回傳 repo 名稱，不回傳 token；token 只在建立 GitHubClient 時傳入。頁面、錯誤訊息、log 都不出現 token | 測試：以含 token 的設定建立 app，`GET /`、`POST /sync` 的回應內容都不含該 token 字串 |
| NFR3.3 | `.env.example` 只放明顯的假值（例如 `dummy-token-for-skeleton`），並以註解說明：U9 合併後要換成只給示範 repo 的 fine-grained token（Issues 讀寫、Pull requests 唯讀、Dependabot alerts 唯讀），否則同步會得到 401 | PR 審查 |
| NFR4.1 | 所有頁面以 Hono JSX 預設跳脫輸出，不使用原始 HTML 輸出 | 測試：漏洞標題含 `<script>` 時，`GET /` 回應中出現的是跳脫後的文字；ESLint／PR 審查 |
| NFR4.2 | 資料存取一律經 `VulnRegistry`，以 Drizzle 參數化查詢，不用字串拼接 SQL（BR3.5） | PR 審查 |
| NFR4.3 | `GET /` 的查詢參數以 zod 驗證；不合法的值直接忽略，不回錯誤也不回 500（BR7.1） | 測試：`/?notice=unknown&added=-1` 回 200 且不顯示訊息 |
| NFR4.4 | 重導網址只帶固定的 `notice` 代碼與非負整數，不帶任何使用者或 GitHub 的文字（C15） | 測試：`POST /sync` 的 `Location` 只含已知代碼與數字 |
| NFR6.1 | 伺服器只綁定 `127.0.0.1:3000`（BR4.2） | 啟動程式碼審查；人在示範時確認網址 |
| NFR6.2 | 跨站請求偽造（CSRF）：不加 `Origin`／`Host` 檢查，**已接受的風險**（Q1，2026-12-14）。理由：單人本機使用；骨架唯一的 POST 是同步，被偽造時最多多匯入示範 repo 的警示。後續 Unit 加入改狀態、編輯等 POST 時若要重新評估，在共用入口 `createApp` 加一處檢查即可全部套用 | 記錄於本文件；不測試 |

## 不適用於 U1

- 登入、角色權限：本專案不做（`requirements.md` §6）。
- GitHub 呼叫的權限與逾時：U9 實作真實 client 時處理（NFR5）。
