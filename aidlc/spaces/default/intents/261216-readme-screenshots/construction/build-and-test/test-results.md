# 測試結果：專案 README 與系統畫面截圖

執行日期：2026-12-16，分支 `unit/ui-style`（含尚未提交的版面改版與這次的 README）。執行環境：Node；截圖用無頭 Chromium（Playwright CLI 1.65.0-alpha）。

## 建置

| 指令 | 結束碼 | 結果 |
|---|---|---|
| `npm run check` | 0 | 型別、ESLint 無錯誤；Prettier「All matched files use Prettier code style!」；9 個測試檔、82 個測試全部通過 |

## 測試

這次沒有新增程式測試（不改程式）。`unit-test-instructions.md` 的指令只有 `npm run check`，已在上表執行一次，沒有重複計算。

## 文件檢查

| 檢查 | 方法 | 結果 |
|---|---|---|
| README 格式（NFR2） | `npx prettier --check --ignore-path .gitignore README.md` | 通過 |
| 連結與圖片存在（NFR3） | 擷取 README 中所有相對連結逐一確認 | 8 個全部存在：5 張截圖、`vision.md`、`vision-slice2.md`、`docs/architecture-overview.md` |
| 截圖大小（NFR4） | `ls -l docs/screenshots` | 71,206～203,128 bytes，全部小於 500KB |
| 個資與秘密（NFR1） | 搜尋 email 樣式、GitHub token 前綴、公司名稱；並親自檢視 5 張截圖 | 0 筆；截圖只有種子資料的虛構漏洞與處理人，以及示範 client 匯入的一筆虛構漏洞 |
| 不改程式（NFR5） | `git status` | 這次只新增 `README.md` 與 `docs/screenshots/`；`src/`、`public/`、`test/` 的未提交改動來自先前的版面改版，不是這次 |

## 失敗明細

無。

## 覆蓋率

不設行覆蓋率門檻（`team.md`）；這次的計畫不跑 CI Pipeline。

## 畫面觀察（不影響這次的驗收）

- `sync-success.png`：多一筆長標題的示範漏洞後，「狀態」與「修補期限」欄換成兩行。這是目前畫面的實際排版，可以之後在樣式表調整。
- `mobile-list.png`：無頭瀏覽器截圖不畫捲軸，圖上只看得到兩欄；README 的說明文字已寫明可以往右捲動。
