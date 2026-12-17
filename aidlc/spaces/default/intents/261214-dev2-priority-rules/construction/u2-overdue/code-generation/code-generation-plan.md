# U2 u2-overdue 的程式產生計畫（Issue #7）

## Summary

- Builds: 逾期判斷純函式 `isOverdue({ dueDate, status, today }): boolean`，簽名照主線契約 C5
- Touches: `src/contracts/triage.ts`、`src/triage/triageRules.ts`，新測試檔 `test/triage/isOverdue.test.ts`
- Tests: 約 20 個 Vitest 單元測試（AC2.4.1～AC2.4.4、各狀態、日期邊界、不合法日期、來源中立、與 U1 串接）

> 依據：`functional-design/`（W6、W7、BR5.1～BR5.6）、`nfr-requirements/security-requirements.md`（NFR1.1～NFR8.1）、`nfr-design/security-design.md`（§2～§5）。
> 方法：test-after（團隊 Testing Contract）：先實作規則層，再寫並執行該層測試，全綠才完成。
> 這份工作不新增任何資料表、欄位或套件，也不改畫面（逾期標籤與篩選屬主線 U4、U5）。
> 分支：`unit-of-work.md` 為 U2 規劃 `unit/overdue`。U1 的變更目前還沒提交在 `unit/priority-rules` 上；本計畫的程式寫在目前的工作目錄，提交與分支由人決定，計畫本身不提交、不切換分支。

## Step 1：確認測試指令可執行

- [x] 執行 `npx vitest run test/triage/triageRules.test.ts`，確認既有的 U1 測試全綠，作為基準。
- 對應：NFR1.1、NFR1.3。

## Step 2：契約型別（只新增）

- [x] `src/contracts/triage.ts`：
  - 匯入 `VulnStatus`；新增 `export interface OverdueInput { dueDate: IsoDate | null; status: VulnStatus; today: IsoDate }`（不含 `source`）。
  - `TriageRules` 介面加 `isOverdue(input: OverdueInput): boolean`，註解標 FR2.3、BR5.1～BR5.6。
  - 檔頭「isOverdue 由 U5 新增」改為標明由 261214-dev2-priority-rules U2 實作（FR2.3）。
- 對應：US2.4；NFR2.1、NFR7.1、NFR8.1。

## Step 3：規則層實作（`src/triage/triageRules.ts`）

- [x] 新增 `notOverdueStatuses: ReadonlySet<VulnStatus> = new Set(["closed", "risk_accepted"])`。
- [x] 新增 `isOverdue({ dueDate, status, today })`，依序：
  1. `!isIsoDate(today)` → `throw new RangeError("invalid today")`（BR5.6）。
  2. `dueDate === null` → `false`（BR5.1）。
  3. `!isIsoDate(dueDate)` → `throw new RangeError("invalid dueDate")`（BR5.6）。
  4. `notOverdueStatuses.has(status)` → `false`（BR5.2）。
  5. 回傳 `compareDates(today, dueDate) > 0`（BR5.3、BR5.4）。
- [x] `triageRules` 物件加入 `isOverdue`。
- [x] 不寫 log、不引入 logger；錯誤訊息只有英文欄位名稱（NFR2.2、NFR2.3）。
- 對應：US2.4；AC2.4.1～AC2.4.4。

## Step 4：規則層測試（test-after，新檔 `test/triage/isOverdue.test.ts`）

- [x] AC2.4.1：P1 發現日 `2026-12-01` 經 `computeDueDate` 得期限 `2026-12-04`；今天 `2026-12-04` → `false`，`2026-12-05` → `true`（同時驗證與 U1 串接，AC2.5.1）。
- [x] AC2.4.2、AC2.4.3：已過期限，狀態 `closed`、`risk_accepted` → `false`。
- [x] AC2.4.4：`dueDate` 為 `null` → `false`（五種狀態以 `it.each`）。
- [x] 已過期限，狀態 `new`、`in_progress`、`fixed` → `true`（`it.each`）；今天早於期限 → `false`。
- [x] 跨月（期限 `2026-01-31`、今天 `2026-02-01` → `true`）、跨年（`2026-12-31` → `2027-01-01` → `true`）、閏年（`2028-02-29` → `2028-03-01` → `true`；今天 `2028-02-29` → `false`）。
- [x] 不合法日期：`today` 為 `2026-02-30`、`2026/12/01` 丟出 `RangeError` 且訊息為 `invalid today`、不含輸入字串；`dueDate` 不合法丟出 `invalid dueDate`；`dueDate` 為 `null` 加不合法 `today` 仍丟出；狀態 `closed`／`risk_accepted` 加不合法 `dueDate` 也丟出（NFR2.2、NFR2.3）。
- [x] 來源中立與一致性：`manual`、`dependabot`、`aws_security_agent` 三筆漏洞取 `dueDate`、`status` 呼叫結果相同；同一組輸入呼叫兩次結果相同（NFR7.1、AC2.5.1、AC2.5.3）。
- [x] 執行 `npx vitest run test/triage`，全綠。

## Step 5：品質關卡與文件

- [x] `npm run check`（`npm test` 全綠、`npx tsc --noEmit`、Prettier、ESLint）全部通過（NFR1.3、NFR2.1）。
- [x] 檢查 `src/triage/` 沒有 `console.`、沒有 `any`（security-design.md §5）。
- [x] 寫 `code-summary.md`（含 PR 說明草稿：`Closes #7`、§5 審查檢查清單、提醒之後的呼叫端不要吞掉 `RangeError`）與 `traceability.json`。
- 不提交、不 push，等人要求。

## 故事對應

| Step | 使用者故事 |
|------|-----------|
| 2、3、4 | US2.4 逾期判斷 |
| 4 | US2.5（AC2.5.1 一致性、AC2.5.3 來源中立） |
| 1、5 | NFR1、NFR2 品質關卡 |

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "每完成一個可測試的程式層（例如優先級與逾期規則、狀態流程、同步服務、網址驗證、報告解析、finding 對應與去重、掃描流程、匯入、adapter、HTTP 路由），就立即為該層撰寫並執行測試，全部通過後才進到下一層。",
  "scope": "workshop",
  "test_strategy": "minimal",
  "project_type": "greenfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: test-after\n- **Methodology evidence**: `team.md` 已確認 test-after（主線實務訪談 Q7）；本分支的提交中測試與實作同一個提交加入（例如 `43f4c23`），`test/securityAgent/` 一檔對一模組，與「每完成一層就寫並執行該層測試」一致，未見先寫測試的跡象；本次訪談未改變方法，人確認其餘做法沿用 `team.md`。Dev 2（分級與狀態規則）第二輪 Q6 人再次選 A，維持 test-after；Issue #6 要求的表格式測試同樣在規則實作完成後撰寫。\n- **Ordering**: 每完成一個可測試的程式層（例如優先級與逾期規則、狀態流程、同步服務、網址驗證、報告解析、finding 對應與去重、掃描流程、匯入、adapter、HTTP 路由），就立即為該層撰寫並執行測試，全部通過後才進到下一層。\n- 覆蓋率：不設行覆蓋率門檻（專案也未安裝覆蓋率工具）；以 `vision.md` §5 必測清單為最低要求（四個優先級各至少一例、逾期邊界、P1 不可接受風險、同步去重、Issue 不重開、PR 關閉回寫、無 token 與 API 錯誤處理、404）；掃描功能另需涵蓋白名單、去重、掃描失敗只留紀錄、逾時，以及每一種失敗分類；既有測試一律保持全綠。\n- 測試框架：Vitest，以 `npm test` 執行；HTTP 以 Hono 的 `app.request()` 測試。\n- 測試隔離：一律使用假的 GitHub client 與假的 cloner／runner／workspace，不呼叫真正的 GitHub、git、Claude Code 或 AWS；每個測試使用獨立的記憶體 SQLite（或記憶體 store）；「今天」、ID、逾時可注入，讓結果可重現；需要檔案系統時用暫存目錄。\n- 需要真實外部程式的驗證（`scripts/scan-once.ts`）只作開發時的手動檢查，不放進 `npm test`；但 `scripts/` 納入型別檢查：把 `scripts` 加進 `tsconfig.json` 的 `include`，讓 `npx tsc --noEmit` 也檢查它（Q5）。\n- 品質關卡：開 PR 前在本機執行 `npm test`（全綠）與 `npx tsc --noEmit`（無錯誤）；本專案不建 CI，關卡在本機把守。\n- 範圍與策略：scope 為 `workshop`、Test Strategy 為 Minimal；兩者都不降低上述必測清單的要求。"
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
    "runner_step": "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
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
      "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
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
  "input_sha256": "sha256:6136043f4cdf706990ef2bfdd77f086a176c39bf3ef5e32866e2ae5f62c6d4bb",
  "contract_sha256": "sha256:5d49576bd5bcd1502ff76de679e296a1d5260ed38d2186a87f1cc5e174db8535"
}
```
