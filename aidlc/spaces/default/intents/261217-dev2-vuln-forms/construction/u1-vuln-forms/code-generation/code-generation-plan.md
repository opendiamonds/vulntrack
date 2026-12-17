# 程式產生計畫：u1-vuln-forms（Issue #12）

## Summary

- Builds: 新增與編輯漏洞表單（S4、S3、S3-closed）、`checkEdit` 編輯規則、`VulnRegistry.update`、詳細頁的編輯按鈕與成功通知
- Touches: `src/status/`、`src/registry/vulnRegistry.ts`、`src/contracts/`（registry、statusWorkflow、notices）、新的 `src/web/vulnForm/` 與 `src/web/routes/vulnForm.tsx`、`src/web/layout.tsx`、`src/web/routes/detail.tsx`、`src/app.ts`、`public/style.css`
- Tests: 約 45 個 Vitest 測試：`checkEdit` 表格式單元測試、`update` 記憶體 SQLite 測試、表單路由 `app.request()` 測試，另更新 1 個既有訊息斷言

依據：`functional-spec.md`（FS1～FS14、W1～W5）、`frontend-components.md`、`security-design.md`、`performance-design.md`、`contract-summary.md`（C2、C6、C7、C15）、`unit-of-work.md`、`requirements.md`。方法為 test-after：每完成一層就寫並執行該層測試，全部通過才進下一層（Testing Contract）。

本計畫不新增或改動任何資料表、欄位或索引；只更新既有 `vulnerabilities` 表的既有欄位。

## 步驟

### Step 1：確認測試執行環境

- [x] 確認既有 Vitest 設定可用，並記錄本 Unit 的測試指令（見 `unit-test-instructions.md`）；先跑一次既有測試確認全綠。[NFR4.5]

### Step 2：共用契約（只新增）

- [x] `src/contracts/statusWorkflow.ts`：新增 `EditCheckInput`（`current`、`priorityAfterEdit`、`exposure`、`exploitAvailable`、`previousExposure`、`previousExploitAvailable`），在 `StatusWorkflow` 介面加 `checkEdit`；更新檔頭註解。[US6.2、US2.3｜C6、ADR-003]
- [x] `src/contracts/registry.ts`：新增 `EditVulnInput`（`title`、`affectedSystem`、`severity`、`exposure`、`exploitAvailable`、`discoveredOn`、`assignee`）與 `UpdateVulnerabilityReason`，在 `VulnRegistry` 介面加 `update(id, input, today)`。[US6.2、US2.3｜C7]
- [x] `src/contracts/notices.ts`：`noticeCodes` 加 `created`、`updated`，`noticeTexts` 加「已新增漏洞」「已儲存變更」，並提供詳細頁用的解析函式（只認這兩個值）。[US6.1、US6.2｜C2、FS12]
- [x] 找出所有實作 `VulnRegistry` 或 `StatusWorkflow` 的測試替身（例如 `wrapRegistry` 的包裝），補上新方法，讓 `tsc` 通過。

### Step 3：業務規則 `checkEdit`（實作）

- [x] `src/status/statusWorkflow.ts`：新增 `checkEdit`，依 FS5～FS8 與 ADR-004：已關閉只回 `closed_locked`；已修復或接受風險且曝露／攻擊程式由是／否改回未判斷 → `cannot_revert_to_unknown`（`fields` 標出被改回的欄位，原因只收一次）；接受風險且 `priorityAfterEdit === "P1"` → `accepted_risk_edit_would_be_p1`（不帶 fields）；以 `failAll` 回傳。匯出到 `statusWorkflow` 物件。[US6.2 AC6.2.4、AC6.2.5｜US2.3 AC2.3.5]
- [x] `src/status/statusWorkflowMessages.ts`：`accepted_risk_edit_would_be_p1` 改為「P1 漏洞不允許接受風險，請先重新開啟」；`cannot_revert_to_unknown` 改為「已修復或接受風險的漏洞不能改回未判斷」；`closed_locked` 不變（狀態變更共用），編輯頁另用表單訊息「已關閉的漏洞不能編輯」。[AC6.2.4、AC2.3.5、FR4.2]

### Step 4：業務規則測試（實作後撰寫並執行）

- [x] `test/status/checkEdit.test.ts`：表格式測試，涵蓋五種狀態 × 改回／未改回、接受風險 P1／P2、同時成立的順序與 `fields`、兩欄都改回只收一次原因、新發現與處理中可改回。[AC6.2.4、AC6.2.5、AC2.3.5]
- [x] 更新 `test/status/statusWorkflowMessages.test.ts` 中斷言舊暫定文字的測試（契約審查 R-05）。
- [x] 執行 Step 4 的測試，全部通過。

### Step 5：資料存取 `VulnRegistry.update`（實作）

- [x] `src/registry/vulnRegistry.ts`：新增 `update`，照 C7 的 8 個步驟：找不到 → `not_found`；已關閉 → `closed_locked`；收集欄位原因（`discovered_after_today`、嚴重度原本有值而輸入 null → `required`）；以 `computePriority`、`computeDueDate` 重算（`computeDueDate` 失敗視為程式錯誤 throw）；呼叫 `checkEdit`；合併原因與 `fields` 以 `failAll` 回傳；允許時以 Drizzle `update().set().where(eq(id))` 一次更新 7 個可編輯欄位與 `priority`、`dueDate`，回傳更新後的資料。標題與受影響系統去除前後空白，處理人空白存 null。[US6.2 AC6.2.1、AC6.2.2、AC6.2.8、AC6.2.9｜US2.3 AC2.3.1～AC2.3.3、AC2.3.5]
- [x] `create` 不變（新增表單直接用既有 `create`，來源由表單限制為 `manual`、`aws_security_agent`）。[US6.1]

### Step 6：資料存取測試（實作後撰寫並執行）

- [x] `test/registry/vulnRegistryUpdate.test.ts`：記憶體 SQLite；涵蓋 P3 → P1 與期限以發現日起算、狀態不變、找不到、已關閉不寫入、嚴重度原本有值改 null 回 `required`（含省略的情況，契約審查 R-06）、原本空白維持空白可存、補齊後算出優先級、只補一欄仍待分級、已修復改回未判斷被拒且資料不變、新發現改回未判斷變待分級、接受風險變 P1 被拒、欄位原因與規則原因合併的順序、不改 source／sourceUrl／Issue 欄位。
- [x] 執行 Step 6 的測試，全部通過。

### Step 7：表單驗證與畫面（實作）

- [x] `src/web/vulnForm/schema.ts`：以 zod 建立新增與編輯兩個 schema（共用欄位定義）：只接受字串值（非字串視為未填）、去除前後空白、以 Unicode 字元計長度、列舉、有效 `YYYY-MM-DD`、來源連結 http/https；把 zod 錯誤轉成 `{ 欄位: 原因代碼 }`。重複欄位取 Hono 解析後的單一值，不另處理。[FS1～FS3、NFR1.1、NFR1.2、NFR1.5]
- [x] `src/web/vulnForm/messages.ts`：欄位名稱與「欄位 × 原因代碼 → 繁中訊息」對照（`frontend-components.md` 的表），規則原因的摘要文字與連結目標。[NFR6.1]
- [x] `src/web/vulnForm/VulnFormPage.tsx`：`VulnFormPage`、`ErrorSummary`、`VulnForm`、`RadioGroup`、`ReadOnlySource`、`ClosedNotice`；表單 `action` 與連結以 `rootPrefix(請求路徑)` 組出（驗證失敗重新顯示時同樣依實際 POST 路徑計算）；radio 選項依模式（新增：是／否；編輯：未判斷／是／否）；嚴重度原本空白時四個都不選並顯示說明；錯誤屬性 `aria-invalid`、`aria-describedby`；互動元素加 `data-testid`。已關閉頁有關閉日期時顯示，沒有則只顯示訊息與回詳細頁連結。[US6.1、US6.2、US2.3｜AC6.1.2、AC6.1.10、AC6.2.3、AC6.2.5、AC2.3.4]

### Step 8：路由與入口（實作）

- [x] `src/web/routes/vulnForm.tsx`：`registerNew`（`GET /vulns/new`、`POST /vulns`）與 `registerEdit`（`GET /vulns/:id/edit`、`POST /vulns/:id`），流程照 W1～W4；成功 303 導向相對網址 `vulns/<id>?notice=created`／`<id>?notice=updated`；驗證失敗與規則拒絕 400；找不到 404（沿用既有 404 頁）。[US6.1、US6.2、US2.3｜FS5、FS11～FS13、NFR2.1、NFR2.2]
- [x] `src/app.ts`：在 `registerDetail` 之前註冊 `registerNew`；在 `registerDetail` 之後、`registerVulnNotFound` 之前註冊 `registerEdit`。[C15 路由順序]
- [x] `src/web/layout.tsx`：`NavItem` 加 `"new"`，導覽列加「新增漏洞」連結。[AC6.1.9]
- [x] `src/web/routes/detail.tsx`：預留位置加 `EditButton`（未關閉時；待分級「補齊分級」、其他「編輯」）；NoticeArea 預留位置加 `SuccessNotice`（讀 `?notice=`）。既有待分級提示不變。[AC6.2.7、AC2.3.3、AC2.3.4｜FS12]
- [x] `public/style.css`：新增 `form-` 類別（欄位、錯誤、摘要、按鈕列），不改既有類別。[design-system-mapping]

### Step 9：路由與畫面測試（實作後撰寫並執行）

- [x] `test/web/vulnForm.test.ts`（`app.request()`、`createTestApp`）：
  - 新增：GET 預設值；成功 303 與 `Location`、資料內容（P1、期限 +3 天、來源手動）；空白欄位 400 並保留輸入與 `aria-invalid`；非法列舉 400；超長 400 與剛好上限通過；`javascript:` 連結 400；發現日期晚於今天 400；AWS Security Agent 來源；標題含 `<script>` 在詳細頁以純文字顯示。[AC6.1.1～AC6.1.10]
  - 編輯：GET 預填與唯讀來源；POST 帶 `source`／`sourceUrl` 被忽略；成功 303；嚴重度清空 400；接受風險變 P1 400 並顯示訊息；已關閉 GET 與 POST 都 400 且資料不變；不存在與非數字編號 404；補齊分級後詳細頁顯示成功通知與優先級；已修復改回未判斷 400 並連到欄位。[AC6.2.1～AC6.2.9、AC2.3.1～AC2.3.5]
  - 入口與順序：導覽列「新增漏洞」與 `aria-current`；詳細頁按鈕三種狀態；`/vulns/new` 不被詳細頁接走；`POST /vulns/5/`（結尾斜線）由既有 404 接走；`Location` 以 `new URL()` 解析後為 `/vulns/<id>`。
- [x] 執行 Step 9 的測試，全部通過；再跑一次全部既有測試確認全綠。

### Step 10：檢查與文件

- [x] 執行 `npm run check`（tsc、ESLint、Prettier、Vitest）全部通過；`npm run format` 只用來修正本 Unit 改過的檔案格式。
- [x] 檔頭註解標註需求編號（FR／AC）；寫 `code-summary.md`、`source-manifest.json` 與本階段 `traceability.json`。

## 故事對應

| 故事 | 步驟 |
|---|---|
| US6.1 手動新增 | 2、5（沿用 create）、7、8、9 |
| US6.2 編輯 | 2、3、4、5、6、7、8、9 |
| US2.3 補齊與改回分級 | 2、3、4、5、6、7、8、9 |

## 不改的部分

- 資料表結構、種子資料、同步流程、改狀態功能、既有詳細頁的待分級提示文字。
- `vision.md`、`README.md`、`CLAUDE.md` 等文件。

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "每完成一個可測試的程式層（例如優先級與逾期規則、狀態流程、同步服務、網址驗證、報告解析、finding 對應與去重、掃描流程、匯入、adapter、HTTP 路由），就立即為該層撰寫並執行測試，全部通過後才進到下一層。",
  "scope": "workshop",
  "test_strategy": "minimal",
  "project_type": "brownfield",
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
  "input_sha256": "sha256:75b9124808f92f7ea2729576b589bdf9314d5117938a699d2a50f61971b659d7",
  "contract_sha256": "sha256:c277fd26fe329e159d5e0fdfb152321aa488e594bf141b8e387be812ddebb8e5"
}
```
