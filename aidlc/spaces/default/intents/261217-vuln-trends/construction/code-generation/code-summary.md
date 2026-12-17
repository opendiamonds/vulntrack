# 程式摘要：漏洞趨勢分析頁（Issue #19）

## 做了什麼

- 新增「漏洞趨勢」頁 `GET /trends`，主要導覽加上「漏洞趨勢」連結（在 `/trends` 頁帶 `aria-current="page"`）。
- 依發現日從今天往回每 7 天切一段。段數預設 12，可切換 4／12／26，其他值一律用 12。
- 每段列出新發現數、嚴重度（Critical／High／Medium／Low／未定）、來源（手動／Dependabot／AWS Security Agent）與至今仍未關閉數，最新的一段在最上面。
- 摘要比較最近 4 週與前 4 週：增加、減少或持平。`weeks=4` 時只顯示合計，不比較。
- 範圍內沒有新發現時，只顯示「這段期間沒有新發現的漏洞」。
- 計算放在純函式 `computeVulnTrends(vulns, today, weeks)`，型別都已匯出，供 #20 分析代理重用。

## 新增的檔案

| 檔案 | 內容 |
|---|---|
| `src/analytics/trends.ts` | `computeVulnTrends`，以及 `TrendSegment`、`TrendComparison`、`VulnTrends`、`TrendVuln`、`TrendWeeks`、`trendWeekOptions`、`defaultTrendWeeks`、`openStatuses` |
| `src/web/trendsQuery.ts` | `parseTrendsQuery`：zod 驗證 `weeks`，不合法時用 12 |
| `src/web/routes/trends.tsx` | `GET /trends` 的渲染；`summaryText` 產生摘要句 |
| `test/analytics/trends.test.ts` | 純函式測試 15 個 |
| `test/web/trends.test.ts` | 查詢參數與 HTTP 測試 23 個 |

## 修改的既有檔案（只新增內容）

- `src/app.ts`：在 `serveStatic` 之前註冊 `registerTrends`。
- `src/web/layout.tsx`：`NavItem` 改為 `"list" | "trends"`，並加上導覽連結。
- `test/helpers/createTestApp.ts`：新增選用的 `today` 選項（Q2），不給時仍是 `2026-12-14`。
- `public/style.css`：新增 `.trends-weeks`、`.trends-summary`、`.trends-table`。
- `README.md`：在「目前可用」加一行。

## 檢查結果

`npm run check` 全部通過：

- 型別、ESLint、Prettier 都沒有錯誤。
- Vitest 18 個檔案、296 個測試全綠，其中 38 個是這次新增的。

## 偏離計畫

- 測試比計畫預估的約 25 個多，另外涵蓋了 `weeks=` 空字串、來源欄，以及 `weeks=26` 的減少情境。
- 表格用新的 `.trends-table` class，不重用 `.vuln-table`，因為後者有針對列表欄位的 nth-child 規則。

## 已知限制與後續

- 漏洞清單取自 `registry.list(...)`，目前的實作不篩選也不分頁，所以會回傳全部漏洞。之後 U4 加上分頁時，趨勢頁要改成用不分頁的取法，否則會少算。
- 新檔案的相對匯入不帶 `.js`，與現有程式碼一致；`team.md` 寫「帶 `.js`」，這個落差要另外提給團隊（Q3）。
- `PR #24`（#18）與本分支都改了 `layout.tsx` 的 `NavItem` 與導覽，先合併的一方之後，另一方需要解衝突。
