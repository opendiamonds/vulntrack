# U1 u1-priority-rules 的程式產生計畫（Issue #6）

## Summary

- Builds: 補齊優先級規則的缺值欄位清單、讓期限計算對非法日期回傳結果物件，並讓列表頁顯示待分級缺哪些欄位
- Touches: `src/contracts/result.ts`、`src/contracts/triage.ts`、`src/triage/triageRules.ts`、新檔 `src/triage/triageMessages.ts`、`src/registry/vulnRegistry.ts`、`src/web/routes/list.tsx`，以及 `test/triage/`、`test/web/` 的測試
- Tests: 約 30 個 Vitest 單元測試（16 列表格、期限邊界、非法日期、缺值清單、來源中立、訊息對照）加 1 個列表頁 `app.request()` 測試

> 依據：`functional-design/`（W1～W5、BR1.1～BR4.1）、`nfr-requirements/security-requirements.md`（NFR1.1～NFR8.3）、`nfr-design/security-design.md`（§2～§5，主路徑）。
> 路徑：人已確認彥志同意，走**主路徑**（`computeDueDate` 改回傳 `Result`，同一個 PR 改 `VulnRegistry` 與列表頁，PR 標出由彥志審閱）。
> 方法：test-after（團隊 Testing Contract）：每完成一層就寫並執行該層測試，全綠才進下一層。分支：`unit/priority-rules`。
> 這份工作不新增任何資料表、欄位或套件。

## Step 1：確認測試指令可執行（測試執行器已就緒）

- [x] 專案已有 Vitest 與 `npm test`；先執行 `npx vitest run test/triage` 確認可跑，作為本 Unit 的基準。
- 對應：NFR1.1。

## Step 2：契約型別（只新增，不改既有值）

- [x] `src/contracts/result.ts`：新增 `/** TriageRules（C5，U1）。 */ export type TriageReason = "invalid_date";`。
- [x] `src/contracts/triage.ts`：
  - 新增 `export const triageFields = ["severity", "exposure", "exploitAvailable"] as const;` 與 `export type TriageField = (typeof triageFields)[number];`（BR1.6 的固定順序）。
  - `TriageRules` 介面：`computeDueDate` 改為回傳 `Result<IsoDate | null, TriageReason>`；新增 `missingTriageFields(input: PriorityInput): TriageField[]`。檔頭註解補上 FR2.1、FR2.2、BR1.6、BR2.4。
- 對應：US2.1、US2.2；BR1.6、BR2.4、BR3.1；NFR2.1、NFR8.3。

## Step 3：規則層實作（`src/triage/triageRules.ts`）

- [x] 新增 `missingTriageFields(input)`：依 `triageFields` 的順序列出缺值欄位（`severity === null`、`exposure === "unknown"`、`exploitAvailable === "unknown"`）（W2、BR1.6）。
- [x] `computePriority`：缺值判斷改用 `missingTriageFields(input).length > 0` 回傳 `null`，讓 W1 與 W2 一定一致；P1～P4 判斷不變（BR1.1～BR1.5）。
- [x] `computeDueDate`：第一步 `isIsoDate` 檢查，不合法回傳 `fail("invalid_date", { discoveredOn: "invalid_date" })`；待分級回傳 `ok(null)`；其餘回傳 `ok(addDays(...))`（W3、BR2.2～BR2.5、NFR2.2）。
- [x] `triageRules` 物件加入 `missingTriageFields`。
- [x] 不寫 log、不引入 logger、參數不含 `source`（NFR2.3、NFR7.1）。
- 對應：US2.1、US2.2；AC2.1.1～AC2.1.9、AC2.2.1～AC2.2.5。

## Step 4：繁中訊息對照（新檔 `src/triage/triageMessages.ts`）

- [x] `triageReasonMessages = { invalid_date: "發現日期不是有效的日期" } satisfies Record<TriageReason, string>`。
- [x] `triageFieldLabels = { severity: "嚴重度", exposure: "是否對外曝露", exploitAvailable: "是否已有公開攻擊程式" } satisfies Record<TriageField, string>`。
- [x] `formatMissingFields(fields: readonly TriageField[]): string`：以「、」相接，前綴「缺：」；空清單回傳空字串（BR4.1）。
- 對應：NFR8.1、NFR8.2、BR3.1、BR4.1。

## Step 5：規則層與訊息層的測試（test-after，`test/triage/`）

- [x] `test/triage/triageRules.test.ts` 改寫與補齊：
  - `computePriority`：FR2.1 對照表 16 列以 `it.each` 各一例（補上現有缺少的 7 列），加三種缺值各一例（NFR1.2、AC2.1.1～AC2.1.9）。
  - `missingTriageFields`：三欄都有值回傳 `[]`；單欄缺值；三欄全缺時順序為 `severity, exposure, exploitAvailable`；「清單不為空 ⇔ `computePriority` 為 `null`」對 16 列與缺值列都成立（BR1.6）。
  - `computeDueDate`：P1～P4 天數、待分級 `ok(null)`、跨月、跨年、閏年（`2028-02-27` + P1 → `2028-03-01`、`2027-02-27` + P1 → `2027-03-02`）（BR2.1～BR2.3、BR2.5）。
  - 非法日期：`2026-02-30`、`2026/12/01` 都回傳 `{ ok: false, reason: "invalid_date", fields: { discoveredOn: "invalid_date" } }` 且不丟例外；「待分級加非法日期」也回傳 `invalid_date`；失敗結果的鍵只有 `ok`、`reason`、`fields`（NFR2.2、NFR2.3、BR2.4）。原本第 77 行預期 `RangeError` 的測試改成這組預期（NFR1.3）。
  - 來源中立：同一組分級欄位放進來源為 `manual`、`dependabot`、`aws_security_agent` 的漏洞物件，取分級欄位呼叫，結果一致（NFR7.1）。
- [x] 新檔 `test/triage/triageMessages.test.ts`：`invalid_date` 的中文訊息、三個欄位的中文名稱、`formatMissingFields` 的單欄、多欄與空清單（NFR8.1、NFR8.2）。
- [x] 執行 `npx vitest run test/triage`，全綠才往下。

## Step 6：呼叫端 `VulnRegistry`（彥志的檔案，經他同意）

- [x] `src/registry/vulnRegistry.ts` 第 79 行：改為取 `computeDueDate(...)` 的結果；`ok: false` 時回傳既有的 `fail("invalid_format", { discoveredOn: "invalid_format" })`，不寫入（W4，第二道防線）；`ok: true` 時用 `value` 寫入 `dueDate`。
- [x] 執行 `npx vitest run test/registry`，既有測試全綠（NFR1.3）。
- 對應：US2.2、W4。

## Step 7：列表頁（彥志的檔案，經他同意）

- [x] `src/web/routes/list.tsx` 的 `VulnRow`：`priority === null` 時，在「待分級」標籤後加 `<span class="priority-missing" data-testid="missing-fields">{formatMissingFields(missingTriageFields(vuln))}</span>`；有優先級的列不變（W5、BR4.1）。
- [x] 不改 `public/style.css`（不新增樣式，沿用預設文字樣式）。
- 對應：US2.1、BR4.1、NFR8.2。

## Step 8：列表頁測試（test-after，`test/web/`）

- [x] 新檔 `test/web/listMissingFields.test.ts`：以 `test/helpers/createTestApp.ts` 建立記憶體 SQLite 的 app，寫入一筆嚴重度與曝露未判斷的漏洞，`app.request("/")` 的 HTML 含「待分級」與「缺：嚴重度、是否對外曝露」；已分級的漏洞那一列沒有 `missing-fields`（NFR8.2、BR4.1）。
- [x] 執行 `npx vitest run test/web/listMissingFields.test.ts test/web/app.test.ts`，全綠。

## Step 9：品質關卡與文件

- [x] `npm run check`（`npm test` 全綠、`npx tsc --noEmit`、Prettier、ESLint）全部通過（NFR2.1、team.md）。
- [x] 檢查 `src/triage/` 沒有 `console.`、沒有 `any`（security-design.md §5 清單）。
- [x] 寫 `code-summary.md`（含 PR 說明草稿：`Closes #6`、標出彥志審閱 `VulnRegistry` 與列表頁、附 §5 審查檢查清單）與 `traceability.json`。
- 不提交、不 push，等人要求。

## 故事對應

| Step | 使用者故事 |
|------|-----------|
| 2、3、5 | US2.1 分級、US2.2 期限 |
| 4、7、8 | US2.1（待分級顯示缺值欄位） |
| 6 | US2.2（寫入時的期限） |
| 1、9 | NFR1、NFR2 品質關卡 |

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
