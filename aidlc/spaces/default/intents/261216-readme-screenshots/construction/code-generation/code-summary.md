# 程式摘要：專案 README 與系統畫面截圖（`261216-readme-screenshots`）

## 新增了哪些檔案

| 檔案 | 內容 |
|---|---|
| `README.md` | 繁體中文 README：簡介與「資料全部虛構、只在本機執行」聲明、畫面截圖（5 張）、功能（目前可用／規劃中）、優先級規則表、快速開始、環境變數、常用指令、技術棧、目錄結構、參考文件。 |
| `docs/screenshots/list.png` | `/`，寬 1280px 整頁，10 筆種子資料。157,438 bytes。 |
| `docs/screenshots/sync-success.png` | `/?notice=sync&added=1&fixed=0&sa_unset=1`，寬 1280px 整頁；兩行成功訊息，列表最後多一筆「待分級」的 Dependabot 示範漏洞。203,128 bytes。 |
| `docs/screenshots/notice-no-token.png` | `/?notice=no_token`，寬 1280px 整頁。163,369 bytes。 |
| `docs/screenshots/notice-sync-error.png` | `/?notice=sync_error&reason=401`，寬 1280px 整頁。163,603 bytes。 |
| `docs/screenshots/mobile-list.png` | `/`，寬 375px 整頁。71,206 bytes。 |

沒有修改 `src/`、`test/`、`public/` 或任何設定檔。

## 內容依據

- 優先級規則表對照 `src/triage/triageRules.ts`（`dueDays` 與 `computePriority` 的 BR1.1～BR1.5）。
- 環境變數對照 `.env.example`；只寫變數名稱、格式與用途，不寫 token 值。
- 常用指令對照 `package.json` 的 `scripts`，共 9 個。
- 技術棧、目錄結構、功能現況對照程式知識庫 `technology-stack.md`、`code-structure.md`、`business-overview.md`，並以實際檔案確認（`src/` 子目錄、`src/web/layout.tsx` 的「跳到主要內容」、`.gitignore` 的 `data/*.db`）。
- 參考文件只連 `vision.md`、`vision-slice2.md`、`docs/architecture-overview.md`。

## 截圖方式

- 使用本機 npx 快取中的 Playwright CLI 1.65.0-alpha（`playwright screenshot --viewport-size ... --full-page --lang zh-TW`），瀏覽器是 `~/.cache/ms-playwright/` 裡已有的 Chromium；沒有安裝套件，也沒有改 `package.json`。
- 先擷取一張測試圖確認瀏覽器可以啟動，確認後已刪除。
- 擷取 `list.png`、`notice-no-token.png`、`notice-sync-error.png`、`mobile-list.png` 時，服務以 `npm run dev` 啟動，沒有 `.env`。當時 `POST /sync` 重導到 `/?notice=no_token`，所以 `notice-no-token.png` 就是按下按鈕後實際重導到的頁面。
- 擷取 `sync-success.png` 時，服務改用佔位環境變數重新啟動，沒有建立 `.env`。示範 client 不連網，所以沒有用到真的 token。服務由人重啟，並由人執行一次 `POST /sync`：回應 303，`Location` 為 `/?notice=sync&added=1&fixed=0&sa_unset=1`，示範漏洞已匯入。截圖時直接擷取這個重導網址，沒有再 POST 一次。
- 第二行訊息「尚未設定 AWS Security Agent 帳號名稱……」出現，是因為示範環境沒有設定 AWS Security Agent 帳號；README 的說明也寫了這一點。
- 每張圖存檔前都看過：只有虛構資料（處理人「陳開發」「林工程」「王維運」是 `src/seed/seedData.ts` 中的虛構名稱；匯入的示範漏洞是「jsonwebtoken 簽章驗證可被繞過」），沒有成員姓名、email、token 或公司名稱。

## 驗證結果

- 改動前：`npm run check` 全綠，82 個測試通過。
- 改動後：`npm run check` 全綠（typecheck、lint、format:check、9 個測試檔 82 個測試）。
- README 的 8 個相對連結與圖片路徑（5 張圖與 3 份文件）全部存在。
- 每張截圖都小於 500KB（最大 203,128 bytes）。
- `git status` 相對於改動前只多出 `README.md` 與 `docs/screenshots/`。

## 注意：Prettier 不會檢查 README

- `.prettierignore` 含 `*.md` 與 `docs/`，所以 `npx prettier --write README.md` 與 `npm run check` 的 `format:check` 都會略過 `README.md`（`npx prettier --file-info README.md` 回 `"ignored": true`）。計畫 Step 1 預期「`.prettierignore` 不排除 `README.md`」，與實際不符。
- 為了讓 README 確實符合 Prettier 格式，另外以 `npx prettier --write --ignore-path .gitignore README.md` 格式化，並以 `--check` 確認通過；沒有修改 `.prettierignore`。
- 要讓 `npm run check` 未來也檢查 README，需要由人決定是否調整 `.prettierignore`（例如加入 `!README.md`）。
