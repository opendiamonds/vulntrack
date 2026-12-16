# 跨 Unit 追溯：專案 README 與系統畫面截圖

來源：`aidlc engine sensor-traceability --stage build-and-test`（2026-12-16）。

**判定：通過**。18 個需求子項全部有對應的產出，沒有未涵蓋或轉交的項目。scope 是 express，沒有拆 Unit，「負責」都是本工作的 Code Generation。

| 編號 | 涵蓋 | 負責 | 產出檔案 | 檢查 |
|---|---|---|---|---|
| FR1.1～FR1.9 | 是 | code-generation | `README.md` | 對照程式知識庫與實際檔案；Prettier；連結檢查 |
| FR2.1 | 是 | code-generation | `docs/screenshots/*.png` | 從執行中的服務以無頭 Chromium 擷取 |
| FR2.2 | 是 | code-generation | `docs/screenshots/` 5 張 | 5 張全部存在 |
| FR2.3 | 是 | code-generation | `README.md` | 5 張圖以相對路徑嵌入，各有 alt 與說明 |
| FR2.4 | 是 | code-generation | `notice-no-token.png`、`notice-sync-error.png`、`sync-success.png` | 以重導網址擷取 |
| NFR1 | 是 | code-generation | `README.md`、截圖 | 搜尋 0 筆；親自檢視截圖 |
| NFR2 | 是 | code-generation | `README.md` | Prettier 通過；`npm run check` 通過 |
| NFR3 | 是 | code-generation | `README.md` | 8/8 連結存在 |
| NFR4 | 是 | code-generation | `docs/screenshots/` | 全部小於 500KB |
| NFR5 | 是 | code-generation | — | `git status` 只多出文件與圖片 |

## 未涵蓋項目

無。
