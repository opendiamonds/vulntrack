# 需求：SOC 通報上傳與立即漏洞盤點（GitHub Issue #18）

## Intent analysis

資安窗口每天收到 SOC 的威脅通報（例如「某元件的 CVE 正被大量利用」），目前只能在漏洞列表逐列比對。這項工作讓他們把通報 JSON 上傳到 VulnTrack，上傳完成就立即看到每則通報影響哪些未關閉漏洞與系統，以及哪些通報在平台上找不到對應、需要人工確認。這是「SOC × 漏洞盤點代理」需求的第一塊，只做確定性比對，不用 AI；之後的分析代理（#20）會用到這份資料。

- 類型：新功能（brownfield，新增路由、資料表與純函式模組）
- 範圍：單一服務內多個元件（資料表、比對模組、路由、版面導覽、全站 404）
- 複雜度：標準；Issue 已給定格式與 13 條驗收標準

## Functional requirements

### FR1 導覽（Issue AC1）
- **FR1.1** 系統應在每一頁的主要導覽加入「SOC 通報」連結，網址由 `rootPrefix(c.req.path)` 產生（`soc`，相對網址）。
- **FR1.2** 在 `/soc` 與 `/soc/<內部編號>` 頁，「SOC 通報」連結帶 `aria-current="page"`；其他頁不帶。

### FR2 SOC 通報頁 `GET /soc`（Issue AC2）
- **FR2.1** `GET /soc` 回 200，頁面標題為「SOC 通報」。
- **FR2.2** 頁面有 `method="post"`、`enctype="multipart/form-data"` 的上傳表單，檔案欄位名 `report`，送出按鈕文字「上傳並盤點」。
- **FR2.3** 頁面列出最近 20 份已上傳的通報，欄位為通報編號（`reportId`）、來源、收到日期、上傳時間；依上傳時間新的在前（同時間依內部編號大的在前）。每列的通報編號連到該份盤點結果頁。
- **FR2.4** 沒有任何通報時顯示「尚未上傳任何 SOC 通報」，不輸出列表表格。

### FR3 上傳與儲存 `POST /soc`（Issue AC3、AC8、AC9、AC10）
- **FR3.1** 通報格式以 zod 驗證，規則依 Issue #18「假設 1」：
  - `reportId` 必填，1～100 字元。
  - `receivedOn` 為有效的 `YYYY-MM-DD` 日期。
  - `source` 1～100 字元。
  - `advisories` 1～100 筆。每筆的欄位：
    - `title` 1～200 字元。
    - `severity` 選填，只能是 `Critical`／`High`／`Medium`／`Low`。
    - `cveIds` 選填，最多 20 個，每個符合 `CVE-\d{4}-\d{4,}`。
    - `keywords` 0～20 個，每個 2～100 字元。
    - `cveIds` 與 `keywords` 合計至少 1 個。
- **FR3.2** 合格的通報存入新資料表 `soc_reports`。這張表登記在 `registeredTables`，由 `ensureSchema` 建立。表中記錄內部編號、`reportId`（唯一）、來源、收到日期、上傳時間，以及驗證後的通報內容。存好後回 303，導向 `./soc/<內部編號>`。
- **FR3.3** 已上傳過相同 `reportId` 的通報時不新增紀錄。回 303 導向既有那份的盤點結果頁，結果頁顯示訊息「這份 SOC 通報已上傳過」。
- **FR3.4** 以下情況都回 400，不寫入資料庫、不回 500：檔案不是 JSON、欄位不符格式、沒有選檔案。頁面顯示「SOC 通報格式不正確」，並附上第一個錯誤欄位的繁中說明。
- **FR3.5** 檔案大於 1 MB（1,048,576 bytes）時回 413，顯示「檔案超過 1 MB」。不讀取內容、不解析、不寫入資料庫。

### FR4 盤點結果頁 `GET /soc/<內部編號>`（Issue AC3、AC4、AC5、AC6、AC7、AC12）
- **FR4.1** 存在的內部編號回 200，頁首顯示通報編號、來源、收到日期。
- **FR4.2** 每次開啟頁面時，都以當下的漏洞資料重新盤點，不存盤點結果。
- **FR4.3** 每則通報項目各自列出相關的未關閉漏洞：
  - 欄位：優先級、標題、受影響系統、狀態、修補期限。
  - 標題連到漏洞詳細頁 `/vulns/<id>`，網址由 `rootPrefix` 產生；在這一頁實際是 `../vulns/<id>`（Q2）。
  - 項目下顯示「相關未關閉漏洞 N 筆」與這則項目的受影響系統清單（Q1）。
- **FR4.4** 頁面頂端的摘要顯示整份通報的情況：不重複的相關未關閉漏洞筆數、不重複的受影響系統清單，以及「需人工確認 N 則」（N＝沒有任何相關漏洞的通報項目數）（Q1、Issue AC7）。
- **FR4.5** 沒有任何相關未關閉漏洞的通報項目，顯示「平台中沒有找到相關的未關閉漏洞，請人工確認是否受影響」。
- **FR4.6** 內部編號不是正整數（例如 `abc`）或不存在（例如 `99999`）時，回 404 繁中錯誤頁。

### FR5 比對規則（Issue 假設 3、AC4、AC5、AC6、AC13）
- **FR5.1** 比對邏輯是純函式 `inventorySocReport(report, vulns)`，放在 `src/soc/inventory.ts`，不碰資料庫或 HTTP，有獨立的單元測試。
- **FR5.2** 一則通報項目的比對詞是它的 `keywords` 加上 `cveIds`。只要漏洞的標題或受影響系統包含任一比對詞，就視為相關；比對不分大小寫。
- **FR5.3** 只比對未關閉的漏洞，也就是狀態為「新發現」「處理中」「已修復」的漏洞（`openVulnStatuses`，與 #15 一致）。狀態為「已關閉」「接受風險」的漏洞，即使符合比對詞也不列出。

### FR6 全站繁中 404 頁（Issue AC12、Q3）
- **FR6.1** 新增全站 `app.notFound`，所有未知路徑都回 404 與同一個繁中錯誤頁，套用共同版面。`/soc/<不存在的編號>` 也用這一頁。

## Non-functional requirements

- **NFR1 安全：跳脫**。通報的 `title`、`source`、`reportId`、比對詞若含 `<script>alert(1)</script>`，在 `/soc` 與盤點結果頁的 HTML 中只出現跳脫後的 `&lt;script&gt;`；一律用 JSX 自動跳脫，不用 `raw()`（Issue AC11）。
- **NFR2 安全：SQL**。所有 SQL 經 Drizzle ORM 或參數化查詢。比對在程式中進行，不用字串拼接 SQL（Issue AC11、`project.md` Forbidden）。
- **NFR3 紀錄**。log 只記事件、內部編號與筆數，不記通報內容或檔案原文；新增的事件要放進封閉的 `LogEvent` 聯集與 `formatLogEvent`（Issue AC13、NFR9.2 慣例）。
- **NFR4 可測試性**。
  - 每條 Issue AC 至少一個測試。
  - HTTP 用 `app.request()` 測試，每個測試用獨立的記憶體 SQLite。
  - 上傳時間的「今天」或時鐘可注入，結果可重現。
  - `npm run check` 全過：型別、ESLint、Prettier、Vitest。
- **NFR5 相容性**。
  - `AppDeps` 只新增欄位，不改既有欄位。
  - 新路由在 `src/app.ts` 的 `serveStatic` 之前註冊。
  - 既有測試保持全綠。
- **NFR6 介面文字**。使用者看得到的文字一律繁體中文。

## Constraints

- 技術棧固定，依 `project.md` Mandated／Forbidden：
  - Hono 與 Hono JSX，沒有前端 JavaScript。
  - Drizzle ORM 與 better-sqlite3、zod。
  - 不用 `any`、不做 migration。
  - `ensureSchema` 不支援 CHECK、帶 WHERE 的索引與運算式索引；`reportId` 的唯一性用 `uniqueIndex` 處理。
- CSP 為 `form-action 'self'`、`script-src 'none'`，表單送到同站。
- 不修改 `src/securityAgent/`，也不新增 `SourceCode`（Issue「與組員任務的關係」）。

## Assumptions

- **[assumption]** 上傳時間由伺服器時鐘產生，以 ISO 時間字串儲存，畫面顯示到分鐘。理由：Issue 只要求顯示上傳時間，沒有指定格式。
- **[assumption]** 「第一個錯誤欄位的繁中說明」依 zod 第一個 issue 的欄位路徑對應成固定的繁中訊息，例如「`advisories` 至少要有 1 筆」「`receivedOn` 必須是 YYYY-MM-DD 日期」，不直接顯示使用者輸入的值。理由：避免把輸入內容回顯到錯誤頁，並維持錯誤代碼與畫面訊息分開的慣例。
- **[assumption]** 重複上傳時，以 303 導向既有結果頁並帶一個通知參數，結果頁依通知代碼顯示固定訊息「這份 SOC 通報已上傳過」。理由：沿用 `contracts/notices.ts` 以代碼查固定訊息的模式。
- **[assumption]** 待分級漏洞的優先級與修補期限沿用列表頁的顯示方式。理由：與既有畫面一致。

## Out of scope

- 從 SIEM、email、webhook 或排程自動接收 SOC 資訊；CSV 等其他格式。
- 用 AI 解讀通報或撰寫盤點摘要（#20 與後續工作）。
- 由通報自動建立漏洞、自動調整「已有公開攻擊程式」或優先級。
- 刪除或編輯已上傳的通報。
- 漏洞詳細頁本身（#11 負責）；本工作只產生連結，詳細頁完成前點下去會 404（Q2）。

## Open questions

None.

## Sources

- Initial description: GitHub Issue #18 驗收標準 AC1～AC13 [desc]
- Workflow-selected scope: express [scope]
- `requirements-analysis-questions.md` Q1～Q3（全部選 A） [Q1] [Q2] [Q3]
- `aidlc/spaces/default/codekb/vulntrack/architecture.md`、`code-structure.md`、`business-overview.md`（路由擴充點、`ensureSchema` 限制、`rootPrefix`、沒有 `notFound`）
