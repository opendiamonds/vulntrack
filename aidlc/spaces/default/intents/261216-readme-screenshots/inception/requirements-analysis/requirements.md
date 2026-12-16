# 需求：專案 README 與系統畫面截圖（`261216-readme-screenshots`）

## 意圖分析

- **要達成什麼**：repo 目前沒有 README。新增一份繁體中文的 `README.md`，讓第一次打開 repo 的人（組員、講師、審查 PR 的人）知道 VulnTrack 是什麼、現在能做什麼、怎麼在本機跑起來，並附上系統實際畫面的截圖。
- **類型**：文件（documentation），不改應用程式行為。
- **負責人**：PO D.C。
- **來源**：PO 在對話中提出：「你可以寫個README，說明專案內容並把系統實際畫面截圖放上去嗎」。
- **依據**：程式知識庫 `aidlc/spaces/default/codekb/vulntrack/`（2026-12-16 全專案重建）、`vision.md`、`docs/architecture-overview.md`。

## 功能需求

### FR1 README 內容

- **FR1.1**：在 repo 根目錄新增 `README.md`，全文繁體中文；指令、檔名、識別字維持原文。
- **FR1.2**：開頭用一兩句話說明 VulnTrack 是什麼：只在本機執行的應用系統漏洞管理網頁，統一管理 Dependabot、AWS Security Agent、人工發現等來源的漏洞，依固定規則排優先級並追蹤修補期限；資料全部虛構。
- **FR1.3**：「功能」一節分成「目前可用」與「規劃中」兩份清單，以工作目錄現況為準，不把規劃中的功能寫成現有功能。
  - 目前可用：漏洞列表（依優先級與期限排序、彩色優先級標籤）、種子資料、「同步 GitHub」（目前接示範資料，不連網）與三種結果訊息、共同版面（頁首、導覽、窄螢幕樣式）。
  - 規劃中：至少列出詳細頁、篩選與分頁、逾期標示、狀態流程與接受風險、新增／編輯表單、總覽、真正的 GitHub 串接、開 Issue、PR 關閉回寫。
- **FR1.4**：「優先級規則」一節列出 P1～P4 的條件與修補期限，以及「待分級」的條件，內容與 `src/triage/triageRules.ts` 一致。
- **FR1.5**：「快速開始」一節列出：需要 Node.js 24（`.nvmrc`）與 npm；`npm install`；複製 `.env.example` 為 `.env`；`npm run dev`；開 `http://127.0.0.1:3000`。另說明 `data/app.db` 會自動建立，刪掉它再啟動即可重建種子資料。
- **FR1.6**：「環境變數」一節列出 `.env.example` 中的變數與用途，提醒 `.env` 不可提交、token 不可貼進 repo。不寫任何真實 token 值。
- **FR1.7**：「常用指令」一節列出 `package.json` 的 scripts（`dev`、`test`、`typecheck`、`lint`、`format`、`check` 等），並說明開 PR 前要跑 `npm run check`。
- **FR1.8**：「技術棧」與「目錄結構」兩節，內容與程式知識庫一致（Hono＋Hono JSX、Drizzle＋better-sqlite3、zod、Vitest、TypeScript strict；`src/`、`test/`、`public/`、`docs/` 等）。
- **FR1.9**：「參考文件」一節連到 `vision.md`、`vision-slice2.md`、`docs/architecture-overview.md`。不連結、不引用含成員姓名或 email 的文件（`docs/po-report.md`、`docs/team-roles.md`）。

### FR2 系統畫面截圖

- **FR2.1**：截圖從實際執行中的服務（`npm run dev`，工作目錄的版本）以無頭瀏覽器擷取，存成 PNG，放在 `docs/screenshots/`。不用手繪、合成或修圖。
- **FR2.2**：至少包含以下畫面：
  1. 漏洞列表（桌面寬度 1280px）。
  2. 同步成功後的列表，帶成功訊息。
  3. 未設定 token 時的「需要注意」訊息。
  4. 同步失敗時的錯誤訊息。
  5. 窄螢幕（375px）的列表，顯示表格可橫向捲動。
- **FR2.3**：README 的「畫面截圖」一節用相對路徑嵌入每張圖（`docs/screenshots/<名稱>.png`），每張附繁體中文的說明文字與 alt 文字。
- **FR2.4**：訊息畫面以網址查詢參數產生（例如 `/?notice=no_token`），與按下按鈕後重導到的頁面相同。README 註明截圖使用虛構的種子資料。

## 非功能需求

- **NFR1 不放個資與秘密**：README 與截圖中沒有成員姓名、email、token 或公司名稱；截圖只顯示虛構資料。
- **NFR2 格式**：`README.md` 通過 Prettier；`npm run check` 全部通過。
- **NFR3 連結有效**：README 內所有相對連結與圖片路徑指向 repo 中存在的檔案。
- **NFR4 檔案大小**：每張截圖小於 500KB。
- **NFR5 不改程式**：不修改 `src/`、`test/`、`public/` 與設定檔；截圖工具不加進 `package.json`。

## 限制

- 使用者看得到的文字一律繁體中文（`project.md`）。
- repo 只放本專案的虛構資料與程式碼（`project.md` Forbidden）。
- 截圖反映 `unit/ui-style` 分支尚未提交的版面改版；README 與截圖隨同一條分支或之後的 PR 合併。

## 假設

- README 放在 repo 根目錄，截圖放在 `docs/screenshots/`。原因：GitHub 首頁會顯示根目錄 README，`docs/` 已是專案文件的位置。
- 截圖用本機已有的 Playwright 無頭 Chromium 擷取，不安裝到專案。
- 錯誤訊息畫面用 `/?notice=sync_error&reason=401`；示範 client 不會真的失敗，但頁面與真正失敗時重導到的頁面相同。
- 不放 500 錯誤頁與 404 的截圖：404 目前是 Hono 預設的英文頁，不代表產品畫面。

## 不在範圍內

- 修改應用程式或測試。
- 英文版 README。
- 截圖自動化腳本進 repo。

## 待決問題

- 無。
