# 程式產生摘要：SOC 通報上傳與立即漏洞盤點（Issue #18）

## 新增的檔案

| 檔案 | 內容 |
|---|---|
| `src/contracts/soc.ts` | `SocAdvisory`、`SocReport`、`StoredSocReport`、`SocReportSummary`、`SocReportSaveResult`、`SocReportStore` |
| `src/db/schema/socReports.ts` | `soc_reports` 表，共 6 個欄位，另加 `uniqueIndex("soc_reports_report_id_unique")` |
| `src/soc/socReport.ts` | zod schema、`SOC_REPORT_MAX_BYTES`、`readSocUpload`、`parseSocReport`，以及產生繁中錯誤說明的 `describeSocIssue` |
| `src/soc/socReportStore.ts` | `createSocReportStore({ db, now })`；`save` 在同一個 transaction 內先查再寫 |
| `src/soc/inventory.ts` | `inventorySocReport` 純函式、`compareVulnsForList`，以及在此檔內定義的 `openVulnStatuses` |
| `src/web/routes/soc.tsx` | `GET /soc`、`POST /soc`、`GET /soc/:id` |
| `test/soc/socReportStore.test.ts` | 5 個測試 |
| `test/soc/socReport.test.ts` | 9 個測試 |
| `test/soc/inventory.test.ts` | 7 個測試 |
| `test/web/soc.test.ts` | 21 個測試 |

## 修改的檔案

以下修改都只新增內容，不改變既有行為。

- `src/app.ts`：註冊 `/soc`，並加上 `app.notFound`。
- `src/web/layout.tsx`：
  - `NavItem` 加入 `"soc"`。
  - 導覽列加入「SOC 通報」（`data-testid="nav-soc"`）。
  - 新增 `renderNotFoundPage`。
- `src/db/schema/index.ts`：登記 `socReports`。
- `src/contracts/app.ts`：`AppDeps` 新增 `socReports`。
- `src/contracts/logger.ts`、`src/logger.ts`：新增 `soc_uploaded`、`soc_duplicate`、`soc_rejected` 三個事件。
- `src/server.ts`：建立 store。
- `test/helpers/createTestApp.ts`：新增 `socNow` 選項，預設值為固定的 `testUploadedAt`。
- `public/style.css`：只加 `soc-*` class 與卡片間距。
- `README.md`：在「目前可用」一節加一行。

## 主要實作決定

- **日期檢查**：`receivedOn` 沿用 `src/dates.ts` 的 `isIsoDate`，會檢查該月的天數。
- **沒選檔**：瀏覽器在沒選檔時會送出檔名空白、0 byte 的檔案，這種情況視為 `missing_file`。
- **multipart 格式壞掉**：`parseBody` 失敗時刻意忽略，當作沒選檔處理，回 400，不回 500。
- **1 MB 上限**：判斷發生在 Hono 解析 multipart 之後。超過上限時不呼叫 `text()`、不解析 JSON、不寫入資料庫，但請求本體已經讀進記憶體（見「已知限制」）。
- **錯誤說明**：依 zod 第一個問題的欄位路徑，對照固定的繁中文字，不回顯使用者的輸入值。
- **重導**：
  - 成功：`./soc/<id>`。
  - 重複上傳：`./soc/<既有 id>?notice=duplicate`，訊息區用 warning 樣式。
- **404**：`app.notFound` 放在 `serveStatic` 之後。`/soc/abc`、`/soc/0`、`/soc/99999` 和其他未知路徑都回同一個繁中 404 頁。
- **上傳時間**：以本機時區顯示到分鐘。

## 測試

- `npm run check` 全部通過：型別、ESLint、Prettier、Vitest。
- 共 20 個測試檔、300 個測試全綠，其中 42 個新增，既有的 258 個維持全綠。
- 沒有寫好卻沒執行的測試。

## 與計畫的差異

- **先寫 schema**：store（Step 5）讀出資料時要用 zod schema 重新解析，所以 `socReport.ts` 的 schema 提前到 Step 5 寫，解析函式照原計畫在 Step 7 補上。
- **測試比計畫多**：
  - store 多一個測試：上傳時間相同時，依 id 由大到小排序。
  - 路由測試由約 12 個增為 21 個：用 `it.each` 拆 AC9 與 AC12 的案例，另外加了 `/soc/<id>` 的導覽連結測試和 FR4.2 重新盤點的測試。
- **沒改 `test/layout.test.ts`**：它沒有檢查導覽只有一個項目，所以不必改。
- **`openVulnStatuses` 定義在本模組**：`main` 上還沒有這個常數（#15 尚未合併），所以先定義在 `src/soc/inventory.ts`。#15 合併後改成從那裡匯入。
- 資料模型沒有超出計畫，沒有新增未列出的元素。

## 已知限制

- 超過 1 MB 的請求會先被 Hono 整份讀進記憶體，之後才被擋下。若要在讀取前就擋下，需要另加限制 body 大小的 middleware，計畫沒有包含這一項。
- 漏洞詳細頁 `/vulns/<id>`（#11）還沒有做，連結目前會 404。
