# U3 u3-status-rules 的程式產生計畫（Issue #8）

## Summary

- Builds: 狀態流程規則純函式 `checkTransition`、`listAllowedTargets`、同步固定理由 `syncFixedReason` 與繁中訊息對照，照主線契約 C6
- Touches: 新增 `src/contracts/statusWorkflow.ts`、`src/status/statusWorkflow.ts`、`src/status/statusWorkflowMessages.ts`；只新增地修改 `src/contracts/result.ts`；新測試檔 `test/status/statusWorkflow.test.ts`、`test/status/statusWorkflowMessages.test.ts`
- Tests: 約 40 個 Vitest 單元測試（7 組人的轉換、2 組同步、單一原因拒絕、表內多重違反、空白判斷、允許清單與一致性組合、訊息對照）

> 依據：`functional-design/`（functional-spec W8～W10、rules BR6.1～BR9.3、entities、questions Q1～Q8）、`nfr-requirements/security-requirements.md`（NFR1.1～NFR8.2）、`nfr-design/security-design.md`（§1～§6）、`nfr-design/logical-components.md`。
> 方法：test-after（團隊 Testing Contract）：先實作規則層，再寫並執行該層測試，全綠才完成。
> 這份工作不新增資料表、欄位或套件，也不改畫面；狀態寫入與 `StatusChange` 紀錄屬主線 U6 與金泓的同步回寫（W10）。
> `src/contracts/result.ts` 是彥志的共用檔：只新增，不改既有簽名；開 PR 前先告知彥志。這條分支上還沒有主線的 `src/contracts/statusWorkflow.ts`，由本 Unit 依主線 C6 的形狀新增。
> 分支：U1、U2 的變更在 `unit/overdue` 上；本計畫的程式寫在目前的工作目錄，提交與分支由人決定，計畫本身不提交、不切換分支。

## Step 1：確認測試指令可執行

- [x] 執行 `npx vitest run test/triage`，確認既有的 U1、U2 測試全綠，作為基準。
- 對應：NFR1.4。

## Step 2：共用結果型別（`src/contracts/result.ts`，只新增）

- [x] `StatusWorkflowReason` 新增 `"status_unchanged"`（Q3、BR7.1）；註解改為標明由 261214-dev2-priority-rules U3 實作。
- [x] `Result` 失敗分支新增可選欄位 `reasons?: R[]`：`{ ok: false; reason: R; reasons?: R[]; fields?: Record<string, R> }`（Q2 B、NFR2.2）。
- [x] 新增 `failAll<R>(reasons: [R, ...R[]], fields?: Record<string, R>): { ok: false; reason: R; reasons: R[]; fields?: Record<string, R> }`，明確寫出回傳型別；`reason` 取 `reasons[0]`，`fields` 為 `undefined` 時不放這個鍵（BR7.4、NFR2.2）。
- [x] `ok()`、`fail()` 不改，既有呼叫端不需修改（NFR1.4）。
- 對應：US4.4（AC4.4.6）、US4.7。

## Step 3：StatusWorkflow 契約（新檔 `src/contracts/statusWorkflow.ts`）

- [x] `TransitionInput { current: VulnStatus; target: VulnStatus; priority: Priority | null; reason: string | null; retestMethod: string | null; changedBy: ChangedBy; triage?: PriorityInput }`，不含 `source`（entities、NFR7.1）。
- [x] `AllowedTargetsInput { current: VulnStatus; priority: Priority | null }`。
- [x] `AllowedTarget { target: VulnStatus; enabled: boolean; disabledReason?: StatusWorkflowReason }`（Q6 A、BR8.2）。
- [x] `StatusWorkflow` 介面：`checkTransition(input: TransitionInput): Result<void, StatusWorkflowReason>`、`listAllowedTargets(input: AllowedTargetsInput): AllowedTarget[]`；不含 `checkEdit`、`canOpenIssue`（Q7 A）。
- [x] 檔頭註解標 FR3.1～FR3.4、C6。
- 對應：US4.3～US4.7；NFR2.1、NFR7.1。

## Step 4：規則層實作（新檔 `src/status/statusWorkflow.ts`）

- [x] `personTransitions: Readonly<Record<VulnStatus, readonly VulnStatus[]>>`，共 7 組：`new → in_progress, risk_accepted`；`in_progress → fixed, risk_accepted`；`fixed → closed, risk_accepted`；`risk_accepted → in_progress`；`closed → []`，目標依 `vulnStatuses` 順序（BR6.1、BR8.1、NFR1.3）。
- [x] `syncFromStatuses: ReadonlySet<VulnStatus> = new Set(["new", "in_progress"])`（BR6.2）。
- [x] `isBlank(text: string | null): boolean`，即 `text === null || text.trim() === ""`（BR6.6）。
- [x] `checkTransition(input)` 依 W8 順序：
  1. `current === "closed"` → `failAll(["closed_locked"])`（BR7.1）。
  2. `target === current` → `failAll(["status_unchanged"])`（BR7.1）。
  3. `changedBy === "sync"`：`target === "fixed"` 且 `current` 在 `syncFromStatuses` → `ok(undefined)`；否則 `failAll(["transition_not_allowed"])`（BR6.2、BR7.3、Q5 A）。
  4. 人的轉換不在 `personTransitions` → 單一原因：`new→closed` 為 `must_pass_in_progress_and_fixed`，`new→fixed` 為 `must_be_in_progress_first`，其他為 `transition_not_allowed`（BR7.2）。
  5. 表內：依序收集 `p1_cannot_accept_risk`／`untriaged_cannot_accept_risk`（目標 `risk_accepted`；`priority === null` 且有 `triage` 時，`missingTriageFields(triage)` 的每個欄位標 `fields[field] = "untriaged_cannot_accept_risk"`），再收集 `reason_required`（目標 `risk_accepted` 或 `risk_accepted→in_progress`，`fields.reason`）、`retest_method_required`（目標 `closed`，`fields.retestMethod`）（BR6.3～BR6.5、BR7.4、NFR2.3）。
  6. 沒有違反 → `ok(undefined)`；有違反 → `failAll(reasons, fields)`，沒有標欄位時不帶 `fields`（BR7.4、BR7.5）。
- [x] `listAllowedTargets({ current, priority })`：取 `personTransitions[current]`；目標 `risk_accepted` 在 P1 時 `enabled: false, disabledReason: "p1_cannot_accept_risk"`，待分級時 `"untriaged_cannot_accept_risk"`；其他 `enabled: true`（BR8.1、BR8.2）。
- [x] `export const syncFixedReason = "關聯 Issue 已由合併的 PR 關閉"`（BR9.1、Q8 A）。
- [x] `export const statusWorkflow: StatusWorkflow = { checkTransition, listAllowedTargets }`。
- [x] 不寫 log、不引入 logger；拒絕結果不含理由或複測方式的文字（BR9.3、NFR2.4）。
- 對應：US4.3、US4.4、US4.5、US4.6（規則部分）、US4.7。

## Step 5：訊息對照實作（新檔 `src/status/statusWorkflowMessages.ts`）

- [x] `statusWorkflowMessages = { ... } as const satisfies Record<StatusWorkflowReason, string>`，內容照 `rules.md` 的代碼 → 繁中訊息表（含 `status_unchanged`「狀態沒有改變」；#9 的 `accepted_risk_edit_would_be_p1`、`cannot_revert_to_unknown` 先放 `rules.md` 的暫定訊息）（BR9.2、NFR8.1）。
- 對應：US4.7。

## Step 6：規則層測試（test-after，新檔 `test/status/statusWorkflow.test.ts`）

- [x] 允許：7 組人的轉換各一例，必填欄位填好（AC4.3.1、AC4.4.2、AC4.4.8、AC4.5.1、AC4.7.1、AC4.7.6）；同步 `new→fixed`、`in_progress→fixed`，理由、複測方式為 `null` 也允許（BR6.2）。
- [x] 單一原因：`closed` 改任何狀態（含同步）→ `closed_locked`（AC4.3.5）；`in_progress→in_progress` → `status_unchanged`（AC4.7.3）；`new→closed` → `must_pass_in_progress_and_fixed`（AC4.3.4）；人的 `new→fixed` → `must_be_in_progress_first`（AC4.7.2）；其他不在表內（例如 `fixed→new`、`risk_accepted→closed`）→ `transition_not_allowed`（AC4.7.4）；以上 `reasons` 都只有一項。
- [x] 同步拒絕：目標不是 `fixed`；從 `fixed`（`status_unchanged`）、`closed`（`closed_locked`）、`risk_accepted`（`transition_not_allowed`）改 `fixed`（Q5 A、BR7.3）。
- [x] 表內條件：P1 接受風險 → `p1_cannot_accept_risk`（AC4.4.1）；P1 又沒填理由 → `reasons` 依序為 `p1_cannot_accept_risk`、`reason_required`，且 `reason === reasons[0]`（AC4.4.6、NFR2.2）；待分級接受風險且有 `triage` → `untriaged_cannot_accept_risk` 並在 `fields` 標出缺值欄位（AC4.4.5）；`priority === null` 但 `triage` 完整時不標分級欄位（NFR2.3）；關閉沒填複測方式 → `retest_method_required` 與 `fields.retestMethod`（AC4.3.2）；重新開啟沒填理由 → `reason_required` 與 `fields.reason`（AC4.5.2）。
- [x] 空白判斷：理由、複測方式為 `""`、`"  "`、`"\n"`、全形空白 `"　"` 都視為未填（AC4.3.3、AC4.4.3、AC4.4.7、AC4.5.3、BR6.6）。
- [x] `listAllowedTargets`：5 個狀態各一例（照 functional-spec W9 表）；P1、待分級時 `risk_accepted` 停用並帶原因（AC4.7.5、BR8.2）。
- [x] 一致性組合：5 狀態 × P1／P3／待分級，清單內 `enabled: true` 的目標填好必填欄位後 `checkTransition`（person）一定允許；停用或不在清單的目標一定拒絕（NFR1.3、W9-4）。
- [x] 資訊不外洩：以含特徵字串的理由觸發拒絕，`JSON.stringify(result)` 不含該字串（NFR2.4）。
- [x] 來源中立：`manual`、`dependabot`、`aws_security_agent` 三筆漏洞取 `status`、`priority` 呼叫，結果相同（NFR7.1）。
- [x] `syncFixedReason` 等於「關聯 Issue 已由合併的 PR 關閉」；`statusWorkflow` 物件的兩個方法與具名匯出行為相同（BR9.1）。
- [x] `failAll`：單項與多項時 `reason === reasons[0]`、不帶 `fields` 時沒有 `fields` 鍵（NFR2.2）。
- [x] 執行 `npx vitest run test/status/statusWorkflow.test.ts`，全綠。

## Step 7：訊息對照測試（新檔 `test/status/statusWorkflowMessages.test.ts`）

- [x] 每個 `StatusWorkflowReason` 代碼都有非空的繁中訊息（以一份完整代碼陣列比對鍵集合）（BR9.2、NFR8.1）。
- [x] 抽查 `closed_locked`、`status_unchanged`、`p1_cannot_accept_risk` 的訊息與 `rules.md` 相同。
- [x] 執行 `npx vitest run test/status`，全綠。

## Step 8：品質關卡與文件

- [x] `npm run check`（`npm test` 全綠、`npx tsc --noEmit`、Prettier、ESLint）全部通過；既有測試不需修改（NFR1.4、NFR8.2）。
- [x] 檢查 `src/status/` 沒有 `console.`、沒有 logger、沒有 `any`；`TransitionInput` 不含 `source`（security-design.md §6）。
- [x] 寫 `code-summary.md`（含 PR 說明草稿：`Closes #8`、§6 審查檢查清單、W10 寫入端約定給彥志與金泓、`result.ts` 的變更需告知彥志）、`source-manifest.json` 與 `traceability.json`。
- 不提交、不 push，等人要求。

## 故事對應

| Step | 使用者故事 |
|------|-----------|
| 2、3、4、6 | US4.3 關閉需複測、US4.4 接受風險、US4.5 重新開啟、US4.7 不允許的變更 |
| 4、6 | US4.6 同步改已修復（規則部分；紀錄內容由寫入端產生） |
| 5、7 | US4.7 繁中訊息 |
| 1、8 | NFR1、NFR2、NFR7、NFR8 品質關卡 |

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
