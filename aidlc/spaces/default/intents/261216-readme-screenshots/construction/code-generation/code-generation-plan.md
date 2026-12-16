# 程式計畫：專案 README 與系統畫面截圖

## Summary

- Builds: 根目錄繁體中文 `README.md`，以及 5 張從執行中服務擷取的實際畫面截圖
- Touches: 新增 `README.md`、`docs/screenshots/*.png`；不改 `src/`、`test/`、`public/` 與設定檔
- Tests: 不新增程式測試（不改程式）；以 Prettier、連結與圖片存在檢查、檔案大小與個資檢查驗證，既有 82 個測試維持全綠

## 依據

- 需求：`inception/requirements-analysis/requirements.md`（FR1.1～FR1.9、FR2.1～FR2.4、NFR1～NFR5）
- 程式知識庫：`aidlc/spaces/default/codekb/vulntrack/`（2026-12-16 全專案重建）
- 截圖對象：工作目錄（`unit/ui-style` 分支，含尚未提交的版面改版），由 `npm run dev` 在 `http://127.0.0.1:3000` 提供

## 步驟

- [x] **Step 1 確認驗證指令**
  - 確認 `npm run check` 在改動前全綠（82 個測試），記錄在 `unit-test-instructions.md`。
  - 確認 Prettier 會檢查根目錄的 Markdown（`.prettierignore` 不排除 `README.md`）。
- [x] **Step 2 確認截圖工具**（FR2.1、NFR5）
  - 使用本機 npx 快取中已有的 Playwright CLI 與它下載好的無頭 Chromium，不安裝到專案、不改 `package.json`。
  - 先截一張測試圖確認瀏覽器可以啟動；測試圖不保留。
- [x] **Step 3 擷取截圖：`docs/screenshots/`**（FR2.1、FR2.2、FR2.4、NFR1、NFR4）
  - 確認服務正在執行，且頁面是新版樣式。
  - 依序擷取（寬 1280px，除非另註；整頁截圖）：
    1. `list.png`：`/`，種子資料的漏洞列表。
    2. `sync-success.png`：先以 `POST /sync` 匯入一筆示範漏洞，再擷取 `/?notice=sync&added=1&fixed=0`。
    3. `notice-no-token.png`：`/?notice=no_token`。
    4. `notice-sync-error.png`：`/?notice=sync_error&reason=401`。
    5. `mobile-list.png`：寬 375px 的 `/`（行動裝置比例），顯示表格可橫向捲動。
  - 每張確認小於 500KB、畫面中只有虛構資料。
- [x] **Step 4 撰寫 `README.md`**（FR1.1～FR1.9、FR2.3、NFR1、NFR3）
  - 段落順序：
    - 標題與一兩句簡介（FR1.2），並註明資料全部虛構、只在本機執行。
    - 畫面截圖（FR2.3）：用相對路徑嵌入 5 張圖，每張附 alt 文字與一句說明；註明截圖使用種子資料、訊息畫面以網址參數產生。
    - 功能：目前可用／規劃中（FR1.3）。
    - 優先級規則表（FR1.4），內容對照 `src/triage/triageRules.ts`。
    - 快速開始（FR1.5）。
    - 環境變數（FR1.6），對照 `.env.example`；不寫任何真實 token。
    - 常用指令（FR1.7），對照 `package.json` scripts。
    - 技術棧、目錄結構（FR1.8），對照程式知識庫。
    - 參考文件（FR1.9）：`vision.md`、`vision-slice2.md`、`docs/architecture-overview.md`。
  - 不提及成員姓名、email、公司名稱；不連結 `docs/po-report.md`、`docs/team-roles.md`。
- [x] **Step 5 驗證**（NFR2、NFR3、NFR4、NFR5）
  - `npx prettier --write README.md`，再跑 `npm run check`，全部通過。
  - 檢查 README 中每個相對連結與圖片路徑都指向存在的檔案。
  - 檢查 `git status` 只多出 `README.md` 與 `docs/screenshots/`，沒有改到 `src/`、`test/`、`public/`、設定檔。
- [x] **Step 6 文件與追溯**
  - 寫 `code-summary.md` 與 `traceability.json`。

## 需求對應

| 需求 | 步驟 |
|---|---|
| FR1.1～FR1.9 | Step 4 |
| FR2.1 | Step 2、Step 3 |
| FR2.2、FR2.4 | Step 3 |
| FR2.3 | Step 4 |
| NFR1 | Step 3、Step 4 |
| NFR2、NFR3 | Step 5 |
| NFR4 | Step 3、Step 5 |
| NFR5 | Step 2、Step 5 |

本工作只新增文件與圖片，Testing Contract 中的程式層（資料、存取、邏輯、端點、前端）都不適用；依 test-after，每份產出（截圖、README）完成後立即執行對應檢查（Step 3、Step 5），既有測試維持全綠。

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "每完成一個可測試的程式層（例如優先級與逾期規則、狀態流程、同步服務、HTTP 路由），就立即為該層撰寫並執行測試，全部通過後才進到下一層。",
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
      "text": "- **Methodology**: test-after\n- **Methodology evidence**: 實務訪談 Q7 人選擇 A（後寫，test-after：每完成一層程式就寫並執行該層的測試）；`vision.md` 只規定測試工具與必測案例，未指定先寫或後寫，與此選擇不衝突。\n- **Ordering**: 每完成一個可測試的程式層（例如優先級與逾期規則、狀態流程、同步服務、HTTP 路由），就立即為該層撰寫並執行測試，全部通過後才進到下一層。\n- 覆蓋率：不設行覆蓋率門檻；以 `vision.md` §5 的必測案例清單為最低要求（四個優先級各至少一例、逾期邊界、P1 不可接受風險、同步去重、Issue 不重開、PR 關閉回寫、無 token 與 API 錯誤處理、404），既有測試一律保持全綠（Q8）。\n- 測試框架：Vitest，以 `npm test` 執行；HTTP 以 Hono 的 `app.request()` 測試（`vision.md` §7）。\n- 測試隔離：測試一律使用假的 GitHub client（以介面注入），不呼叫真正的 GitHub；每個測試使用獨立的記憶體 SQLite；測試可以注入「今天」的日期，讓逾期與期限計算可重現（`vision.md` §5、§7）。\n- 品質關卡：開 PR 前在本機執行 `npm test`（全綠）與 `npx tsc --noEmit`（無錯誤）；本專案不建 CI，關卡在本機把守（Q3、Q5、`vision.md` §5）。\n- 範圍與策略：scope 為 `workshop`、Test Strategy 為 Minimal；兩者都不降低上述必測案例清單的要求。"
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
  "input_sha256": "sha256:603a8708bcfa373bd18c2fda46aa24856f747326fa84bbf5717840decb4d3637",
  "contract_sha256": "sha256:f47c39a76f23d642a5cca2b8dd8def72cb3f325c889dc29cc8a004c41a762eb7"
}
```
