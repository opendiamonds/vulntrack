# 需求：漏洞趨勢分析頁（GitHub Issue #19）

## Intent analysis

資安窗口要在週會上說明「最近漏洞是變多還是變少、哪種嚴重度在增加、哪個來源送來最多」。目前 VulnTrack 只有依優先級排序的列表，`GET /trends` 回 404，只能自己數發現日期。這項工作新增一頁「漏洞趨勢」，把最近幾週新發現的漏洞依週分段，列出數量與組成。計算放在確定性、可測試的純函式中，之後的漏洞分析代理（#20）可以直接重用同一份結果，避免 AI 自己數錯。

- 類型：新功能（brownfield，新增純函式模組與一個路由，修改版面導覽）
- 範圍：單一服務內的少數元件（分析模組、日期工具、路由、版面導覽、測試工具）
- 複雜度：簡單到標準；Issue 已給定時間切法、指標與 9 條驗收標準

## Functional requirements

### FR1 導覽（Issue AC1）
- **FR1.1** 系統應在每一頁的主要導覽加入「漏洞趨勢」連結，網址由 `rootPrefix(c.req.path)` 產生（`trends`，相對網址）。
- **FR1.2** 在 `/trends` 頁，「漏洞趨勢」連結帶 `aria-current="page"`；其他頁不帶。

### FR2 時間分段（Issue 假設 1、AC3、AC4、AC6）
- **FR2.1** 以注入的「今天」往回每 7 天切成一段，今天含在最近一段：第 k 段為 `today-(7k+6)`～`today-7k`（兩端都含）。第 0 段是 `today-6`～`today`。
- **FR2.2** 段數由查詢參數 `weeks` 決定，只接受 `4`、`12`、`26`；缺少、非數字或其他值（例如 `0`、`-1`、`abc`、`999`）一律用 12，回 200，不回 400 或 500。
- **FR2.3** 發現日晚於今天，或早於最舊一段起日的漏洞，不計入任何一段。

### FR3 指標（Issue 假設 2、AC2、AC3）
- **FR3.1** 每段的「新發現」是發現日（`discoveredOn`）落在該段的漏洞數。
- **FR3.2** 每段依嚴重度拆分：Critical、High、Medium、Low、未定（`severity` 為 null）。五欄合計等於該段的新發現數。
- **FR3.3** 每段依來源拆分：手動、Dependabot、AWS Security Agent，名稱取自 `SourceCatalog`。三欄合計等於該段的新發現數。
- **FR3.4** 每段的「至今仍未關閉」是該段新發現的漏洞中，目前狀態為「新發現」「處理中」「已修復」者的數量。「已關閉」「接受風險」不算。

### FR4 摘要（Issue 假設 2、AC5、AC7）
- **FR4.1** 段數為 12 或 26 時，比較最近 4 段（第 0～3 段）的新發現合計與再往前 4 段（第 4～7 段）的合計，並依差值顯示：
  - 多時：「最近 4 週新發現 N 筆，比前 4 週增加 D 筆」
  - 少時：「最近 4 週新發現 N 筆，比前 4 週減少 D 筆」
  - 相同時：「最近 4 週新發現 N 筆，與前 4 週持平」
- **FR4.2** 段數為 4 時，摘要只顯示「最近 4 週新發現 N 筆」，不做比較。
- **FR4.3** 範圍內沒有任何新發現時，不顯示摘要的比較句（見 FR5.3）。

### FR5 趨勢頁 `GET /trends`（Issue AC2、AC4、AC7、AC9）
- **FR5.1** `GET /trends` 回 200，頁面標題為「漏洞趨勢」。
- **FR5.2** 表格每段一列，最新的在最上面，欄位依序為：期間（`YYYY-MM-DD～YYYY-MM-DD`）、新發現、Critical、High、Medium、Low、未定、手動、Dependabot、AWS Security Agent、至今仍未關閉。欄標題使用 `<th scope="col">`，數字為 0 時顯示 `0`。
- **FR5.3** 範圍內沒有任何新發現時，只顯示「這段期間沒有新發現的漏洞」，不顯示表格與比較句（Q1）。
- **FR5.4** 不使用圖表套件或前端 JavaScript，CSP `script-src 'none'` 維持不變；畫面文字全部為繁體中文。

### FR6 純函式（Issue AC8）
- **FR6.1** 計算由純函式 `computeVulnTrends(vulns, today, weeks)` 負責，放在 `src/analytics/trends.ts`。它不讀資料庫、不讀系統時間，今天由參數傳入。
- **FR6.2** 回傳結構（每段的起訖日與各項計數、摘要所需的合計）有型別定義並匯出，供之後的分析代理重用。

## Non-functional requirements

- **NFR1 可測試性**。
  - 每條 Issue AC 至少一個測試。
  - 純函式的單元測試涵蓋段落邊界，以及每一個嚴重度欄、每一個來源欄。
  - HTTP 用 `app.request()` 測試，每個測試用獨立的記憶體 SQLite。
  - `createTestApp` 新增選用的 `today` 選項，同時決定 Clock 與種子資料的基準日；不給時仍是 `2026-12-14`，既有測試不受影響（Q2）。
  - `npm run check` 全過：型別、ESLint、Prettier、Vitest。
- **NFR2 安全：跳脫**。漏洞資料不直接輸出到這一頁，只輸出數字、日期與固定文字；一律用 JSX 自動跳脫，不用 `raw()`。
- **NFR3 相容性**。
  - `AppDeps` 不變；新路由沿用既有的 `deps.registry`、`deps.clock`、`deps.sources`。
  - 新路由在 `src/app.ts` 的 `serveStatic` 之前註冊。
  - 既有測試保持全綠。
- **NFR4 程式風格**。新檔案的相對匯入沿用現有寫法，不帶 `.js`，與周圍程式碼一致；`team.md` 與程式碼的落差另外提給團隊（Q3）。

## Constraints

- 技術棧固定，依 `project.md` Mandated／Forbidden：
  - Hono 與 Hono JSX，沒有前端 JavaScript。
  - zod 驗證查詢參數，照 `src/web/listQuery.ts` 的寫法，不合法就退回預設值。
  - 不用 `any`。
- CSP 為 `script-src 'none'`、`style-src 'self'`，也不能用 inline `style` 屬性。
- 不修改 `src/securityAgent/`，也不新增狀態變更紀錄的資料表（任務 #8）。

## Assumptions

- **[assumption]** 日期運算沿用 `src/dates.ts` 的 `addDays`、`compareDates`（UTC 日曆日），不需要另外取星期幾。理由：Issue 的分段是從今天往回每 7 天，不是日曆週。
- **[assumption]** 期間欄的分隔符號是全形「～」，與 Issue AC2 的寫法一致。

## Out of scope

- 每週關閉數、平均修補天數走勢、逾期數走勢（需要任務 #8 的狀態變更紀錄）。
- 圖表（SVG／Canvas）、匯出、依系統或處理人切分。
- 總覽頁的快照數字（任務 #10）。
- AI 文字解讀（#20「漏洞分析代理」）。

## Open questions

None.

## Sources

- Initial description: GitHub Issue #19 假設 1～3 與驗收標準 AC1～AC9 [desc]
- Workflow-selected scope: express [scope]
- `requirements-analysis-questions.md` Q1～Q3（全部選 A） [Q1] [Q2] [Q3]
- `aidlc/spaces/default/codekb/vulntrack/architecture.md`、`code-structure.md`、`business-overview.md`：路由擴充點、`rootPrefix`、CSP、`createTestApp` 的固定今天、`dates.ts` 現有函式
