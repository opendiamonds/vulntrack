# Code Generation 計畫：受影響系統彙總（Issue #15）

## Summary

- Builds: `GET /systems` 受影響系統彙總頁、`VulnRegistry.summarizeOpenBySystem()`、導覽「受影響系統」連結
- Touches: `src/contracts/domain.ts`、`src/contracts/registry.ts`、`src/registry/vulnRegistry.ts`、`src/registry/systemSummary.ts`（新）、`src/web/layout.tsx`、`src/web/routes/systems.tsx`（新）、`src/app.ts`、`test/registry/systemSummary.test.ts`（新）、`test/web/systems.test.ts`（新）
- Tests: 約 11 個 Vitest 測試（排序純函式與登錄彙總的單元測試、`app.request()` 路由測試）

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

## 步驟

- [x] Step 1：確認測試執行器。指令為 `npx vitest run test/registry/systemSummary.test.ts test/web/systems.test.ts test/web/layout.test.ts`，見 `unit-test-instructions.md`；沿用既有 `vitest.config.ts`，不改設定。
- [x] Step 2（Business logic）實作：在 `src/contracts/domain.ts` 新增 `openVulnStatuses = ["new", "in_progress", "fixed"] as const`（FR2.1，只新增、不改既有列舉）；在 `src/contracts/registry.ts` 新增 `SystemSummary` 介面（`affectedSystem`、`p1`、`p2`、`p3`、`p4`、`untriaged`、`total`），以及 `VulnRegistry.summarizeOpenBySystem(): SystemSummary[]`（FR6）；新增 `src/registry/systemSummary.ts` 的純函式 `sortSystemSummaries()`（FR3：P1→P2→P3→P4→待分級由多到少，再依名稱碼位）。這些是型別與回傳值，不是資料表或欄位；不改資料庫結構。
- [x] Step 3（Business logic）測試：`test/registry/systemSummary.test.ts` 測排序規則，包含 AC3 的 A、B、C 順序、同數時依名稱排序，以及待分級數決勝負。
- [x] Step 4（Repository）實作：在 `src/registry/vulnRegistry.ts` 實作 `summarizeOpenBySystem()`。以 Drizzle `select` 搭配 `inArray(status, openVulnStatuses)`、`groupBy(affectedSystem)`，並用 `sql` 樣板加條件計數（值經參數或欄位參照，不拼字串）。合計為五欄之和（FR2.4），最後交給 `sortSystemSummaries()` 排序。
- [x] Step 5（Repository）測試：在 `test/registry/systemSummary.test.ts` 用記憶體 SQLite 測試。已關閉與接受風險不計入，該系統不出現（FR2.2）；priority null 計入待分級與合計（FR2.3）；空資料庫回空陣列。已關閉的資料由測試以 Drizzle 直接更新 `status` 造出。
- [x] Step 6（API／Frontend）實作：
  - 新增 `src/web/routes/systems.tsx` 的 `register(app, deps)`：`GET /systems` 用表格列出系統（`<th scope="col">`、0 顯示 `0`，見 FR1）；沒有資料時顯示「目前沒有未關閉的漏洞」卡片、不輸出表格（FR4）；文字一律跳脫（NFR1），網址一律相對網址。
  - `src/web/layout.tsx` 的 `NavItem` 加入 `"systems"`，導覽在「漏洞列表」之後加上「受影響系統」連結，網址為 `${prefix}systems`，帶 `aria-current`（FR5）。
  - `src/app.ts` 加一行 `registerSystems(app, deps)`，放在 `serveStatic` 之前。
- [x] Step 7（API／Frontend）測試：`test/web/systems.test.ts` 經 `app.request()` 驗證 AC1～AC8，包括標題、欄位順序、`th scope="col"`、0 值、排序、排除已關閉與接受風險、待分級計數、空狀態、`<script>` 跳脫、導覽 `aria-current`（`/systems` 與 `/`）、相對網址。先確認 `test/web/layout.test.ts` 既有的導覽 regex 仍然通過，必要時補一個 `/` 頁「受影響系統」連結不帶 `aria-current` 的檢查。
- [x] Step 8：`npm run check` 全過（型別、ESLint、Prettier、Vitest 全套）。
- [x] Step 9：文件與追蹤：在檔頭註解標註 FR／AC 編號；`code-summary.md` 與 `traceability.json` 由 conductor 撰寫。

## 需求對應

| 步驟 | 需求 |
|---|---|
| Step 2、3 | FR2.1、FR3、FR6 |
| Step 4、5 | FR2.2～FR2.5、FR6 |
| Step 6、7 | FR1.1～FR1.3、FR4、FR5.1、FR5.2、NFR1、NFR4 |
| Step 8 | NFR2、NFR3 |
