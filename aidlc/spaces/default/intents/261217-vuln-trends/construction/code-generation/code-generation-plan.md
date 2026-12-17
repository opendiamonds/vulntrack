# 程式產生計畫：漏洞趨勢分析頁（Issue #19）

## Summary

- Builds：`/trends`「漏洞趨勢」頁。從今天往回每 7 天切一段，列出各段新發現數、嚴重度與來源組成、至今仍未關閉數，並附「最近 4 週 vs 前 4 週」摘要。計算由純函式 `computeVulnTrends` 負責。
- Touches：
  - 新增 `src/analytics/trends.ts`、`src/web/trendsQuery.ts`、`src/web/routes/trends.tsx`、`test/analytics/trends.test.ts`、`test/web/trends.test.ts`。
  - 修改 `src/app.ts`、`src/web/layout.tsx`、`test/helpers/createTestApp.ts`、`public/style.css`、`README.md`（一行）。
- Tests：約 25 個 Vitest 測試：純函式約 12 個、查詢參數 3 個、HTTP 路由與導覽約 10 個。HTTP 一律走 `app.request()` 與記憶體 SQLite。

## 依據

- 需求：`inception/requirements-analysis/requirements.md`（FR1～FR6、NFR1～NFR4；Q1～Q3 皆 A）。
- 程式知識庫：`aidlc/spaces/default/codekb/vulntrack/`，涵蓋路由擴充點、`rootPrefix`、CSP、`registry.list()` 的欄位、`dates.ts`、`createTestApp`。
- Testing Contract：
  - test-after：每完成一層就寫並執行該層的測試，通過後才進下一層。
  - Minimal 策略：每條需求至少一個測試，每個元件至少一個正常路徑測試。
  - 既有測試保持全綠。

## 會改到的既有檔案（他人工作的檔案）

以下檔案屬於主線工作（vulntrack-build）。本工作只在既有的擴充點「新增」內容，不改動既有行為：

| 檔案 | 改動 |
|---|---|
| `src/app.ts` | 註冊 `/trends` 路由，放在 `serveStatic` 之前 |
| `src/web/layout.tsx` | `NavItem` 加入 `"trends"`，導覽加上「漏洞趨勢」 |
| `test/helpers/createTestApp.ts` | 新增選用的 `today` 選項，同時決定 Clock 與種子資料的基準日；不給時仍是 `2026-12-14`（Q2） |
| `public/style.css` | 新增趨勢表格與摘要的 class，只新增、不改既有規則 |
| `README.md` | 在「目前可用」加一行 |

## Steps

- [x] **Step 1：專案結構**（FR6.1）
  - 建立 `src/analytics/` 與 `test/analytics/` 兩個資料夾。
  - 每個新檔的檔頭註解標上對應的 FR／NFR 編號。
  - 相對匯入不帶 `.js`，沿用現有寫法（NFR4）。
- [x] **Step 2：確認測試執行器**
  - 沿用既有的 Vitest 設定。
  - 先執行 `npx vitest run test/web/app.test.ts`，確認可以單獨跑某個測試檔。
- [x] **Step 3：業務邏輯實作**（FR2.1、FR2.3、FR3.1～FR3.4、FR4.1、FR4.2、FR6.1、FR6.2）
  - 新增 `src/analytics/trends.ts`，匯出：
    - `trendWeekOptions = [4, 12, 26] as const` 與 `TrendWeeks` 型別。
    - `defaultTrendWeeks = 12`。
    - `TrendSegment`：`index`、`startOn`、`endOn`、`total`、`bySeverity`（`Record<Severity | "unknown", number>`）、`bySource`（`Record<SourceCode, number>`）、`stillOpen`。
    - `TrendComparison`：`recentTotal`、`previousTotal`（`weeks=4` 時為 `null`）、`difference`、`direction`（`"up" | "down" | "flat"`，`weeks=4` 時為 `null`）。
    - `VulnTrends`：`today`、`weeks`、`segments`（第 0 段最新，排在最前面）、`totalInRange`、`comparison`。
    - `computeVulnTrends(vulns, today, weeks)`。
  - 型別參數只取 `Pick<Vulnerability, "discoveredOn" | "severity" | "source" | "status">`，方便分析代理重用。
  - 分段方式：第 k 段為 `addDays(today, -(7k+6))`～`addDays(today, -7k)`，兩端都含。以 `compareDates` 判斷落點。晚於今天或早於最舊一段起日的漏洞不計入（FR2.3）。
  - 未關閉判斷：`new`、`in_progress`、`fixed` 三種狀態，常數定義在本模組（FR3.4）。
  - 摘要：`recentTotal` 為第 0～3 段合計。`weeks` 為 12 或 26 時，`previousTotal` 為第 4～7 段合計，並算出差值與方向。
  - 不讀資料庫，也不讀系統時間。
- [x] **Step 4：業務邏輯單元測試**（NFR1）
  - 新增 `test/analytics/trends.test.ts`，涵蓋：
    - Issue AC3 情境（today `2026-12-17`，三筆漏洞），包括第 0 段起日 `2026-12-11` 與第 1 段迄日 `2026-12-10` 的邊界。
    - Critical、High、Medium、Low、未定每一欄，以及手動、Dependabot、AWS Security Agent 每一欄。
    - 至今仍未關閉：`new`、`in_progress`、`fixed` 計入，`closed`、`risk_accepted` 不計入。
    - 未來日期與早於範圍的漏洞不計入（AC6）。
    - 4、12、26 段的段數與最舊一段的起日。
    - 摘要的增加、減少、持平三種方向（AC5：5 vs 2 為增加 3），以及 `weeks=4` 時不比較。
    - 空陣列時 `totalInRange` 為 0（AC7）。
  - 執行測試，確認通過。
- [x] **Step 5：查詢參數實作與測試**（FR2.2）
  - 新增 `src/web/trendsQuery.ts`：`parseTrendsQuery(query)`，以 zod `z.enum(["4", "12", "26"]).optional().catch(undefined)` 驗證，不合法或缺少時用 12。
  - 測試寫在 `test/web/trends.test.ts`：`4`、`26`、缺少、`0`、`-1`、`abc`、`999` 都要有。
- [x] **Step 6：API／路由層實作**（FR1.1、FR1.2、FR4.1～FR4.3、FR5.1～FR5.4、NFR2、NFR3）
  - `src/web/layout.tsx`：`NavItem = "list" | "trends"`，導覽加上 `<li><a href={`${prefix}trends`} aria-current=...>漏洞趨勢</a></li>`。
  - 新增 `src/web/routes/trends.tsx`，匯出 `register(app, deps)`。`GET /trends` 的處理流程：
    1. 讀 `parseTrendsQuery(c.req.query())`、`deps.clock.today()`、`deps.registry.list(...)`。
    2. 呼叫 `computeVulnTrends`。
    3. 以 `Layout`（`current="trends"`）渲染。
  - 頁面內容：
    - 標題「漏洞趨勢」。
    - 一行說明，含範圍與「依發現日、每 7 天一段」。
    - 段數切換連結 4／12／26 週，用相對網址 `?weeks=N`，目前選的那個帶 `aria-current="page"`。
    - 摘要句。
    - 表格：`<th scope="col">`，期間格式 `YYYY-MM-DD～YYYY-MM-DD`，0 顯示 `0`。來源欄名取自 `deps.sources.getSource(code)?.label`。
  - 範圍內沒有新發現時，只顯示「這段期間沒有新發現的漏洞」，不顯示表格與比較句（Q1）。
  - `src/app.ts`：在 `registerSync` 之後、`serveStatic` 之前加上 `registerTrends(app, deps)`。
  - `public/style.css`：新增 `.trends-*` class，例如數字欄靠右、摘要樣式、段數切換。不用 inline style。
- [x] **Step 7：API／路由層測試**（NFR1）
  - `test/helpers/createTestApp.ts` 加上 `today?: IsoDate` 選項（Q2）。
  - 在 `test/web/trends.test.ts` 加上以下測試：
    - AC1：`/trends`、`/` 上的導覽連結 `href="./trends"`，`aria-current` 只在 `/trends`。
    - AC2：today `2026-12-17` 加種子資料，回 200、標題、12 列、欄標題順序與 `scope="col"`、0 顯示 `0`。
    - AC4：`weeks=4` 為 4 列，`weeks=26` 為 26 列，`weeks=0`、`-1`、`abc`、`999` 為 200 且 12 列。
    - AC5：用 `registry.create` 準備最近 4 段 5 筆、前 4 段 2 筆，摘要為「最近 4 週新發現 5 筆，比前 4 週增加 3 筆」；另測持平與減少。
    - AC6：只有未來日期的漏洞時回 200 且不計入。
    - AC7：`seed: false`，回 200、顯示「這段期間沒有新發現的漏洞」、沒有 `<table`、沒有「比前 4 週」。
    - AC9：回應的 CSP 標頭仍含 `script-src 'none'`，HTML 不含 `<script`。
  - 執行測試，確認通過。
- [x] **Step 8：文件**
  - `README.md`「目前可用」加一行「漏洞趨勢頁（`/trends`）」。
  - 不改其他文件。
- [x] **Step 9：全部檢查**
  - 執行 `npm run check`（型別、ESLint、Prettier、Vitest）並全部通過。
  - 有格式問題時只以 `npx prettier --write` 修正本工作的檔案。

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "每完成一個可測試的程式層（例如網址驗證、報告解析、finding 對應與去重、掃描流程、匯入、adapter、HTTP 路由），就立即為該層撰寫並執行測試，全部通過後才進到下一層。",
  "scope": "express",
  "test_strategy": "minimal",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: test-after\n- **Methodology evidence**: `team.md` 已確認 test-after（主線實務訪談 Q7）；本分支的提交中測試與實作同一個提交加入（例如 `43f4c23`），`test/securityAgent/` 一檔對一模組，與「每完成一層就寫並執行該層測試」一致，未見先寫測試的跡象；本次訪談未改變方法，人確認其餘做法沿用 `team.md`。\n- **Ordering**: 每完成一個可測試的程式層（例如網址驗證、報告解析、finding 對應與去重、掃描流程、匯入、adapter、HTTP 路由），就立即為該層撰寫並執行測試，全部通過後才進到下一層。\n- 覆蓋率：不設行覆蓋率門檻（專案也未安裝覆蓋率工具）；以 `vision.md` §5 必測清單為最低要求，本功能另需涵蓋白名單、去重、掃描失敗只留紀錄、逾時，以及每一種失敗分類；既有測試一律保持全綠。\n- 測試框架：Vitest，以 `npm test` 執行；HTTP 以 Hono 的 `app.request()` 測試。\n- 測試隔離：一律使用假的 GitHub client 與假的 cloner／runner／workspace，不呼叫真正的 GitHub、git、Claude Code 或 AWS；每個測試使用獨立的記憶體 SQLite（或記憶體 store）；「今天」、ID、逾時可注入，讓結果可重現；需要檔案系統時用暫存目錄。\n- 需要真實外部程式的驗證（`scripts/scan-once.ts`）只作開發時的手動檢查，不放進 `npm test`；但 `scripts/` 納入型別檢查：把 `scripts` 加進 `tsconfig.json` 的 `include`，讓 `npx tsc --noEmit` 也檢查它（Q5）。\n- 品質關卡：開 PR 前在本機執行 `npm test`（全綠）與 `npx tsc --noEmit`（無錯誤）；本專案不建 CI，關卡在本機把守。\n- 範圍與策略：scope 為 `workshop`、Test Strategy 為 Minimal；兩者都不降低上述必測清單的要求。"
    }
  ],
  "obligations": {
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:67456a4051d2ee37b9b19155a88ffda43ebd897335e864578c9ec9d75343e2a2",
  "contract_sha256": "sha256:fc5802ecd6ac44e073b282e5cd47860e34e6580703f760211828299acad93f3d"
}
```
