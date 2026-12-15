# 程式計畫：U1 `u1-scan-domain`（掃描領域與 adapter）

## Summary

- Builds: 掃描領域的新規格：共用結果型別、名稱排除、細節與缺識別碼、新的掃描紀錄與 store 操作、code review 對應、背景掃描／逾時／重啟復原，以及 plugin 輸出格式
- Touches: `src/securityAgent/`（新增 `types.ts`、`codeReviewRegistry.ts`，修改其餘 7 個檔案）、`test/securityAgent/`、`scripts/scan-once.ts`、`tsconfig.json`
- Tests: 約 30 個新增或修改的 Vitest 單元測試（每條驗收條件至少一個），既有 72 個測試保持全綠

> 依據：`../../../inception/units-generation/unit-of-work.md`（U1）、`unit-of-work-story-map.md`、`../../../inception/domain-design/components.md`、`decisions.md`、`../../../inception/requirements-analysis/requirements.md`、`../../../inception/user-stories/stories.md`。
> Functional Design、NFR 設計已依人核准的精簡計畫跳過；業務規則以需求與故事的驗收條件為準。
> 測試方法：test-after（`team.md` Testing Posture）：每完成一層就寫並跑該層測試，全綠才進下一層。
> 本 Unit 不碰 HTTP、Drizzle 或主線程式；`traceability.json` 每列只能填一個 Unit，故事由哪些 Unit 共同完成以 story map 為準（Units 審查 R-06）。Unit 目錄名只是識別名，實際程式在 `src/securityAgent/`（R-07）。

## 步驟

- [x] **Step 1：測試執行環境與型別檢查範圍**（practices Q5、NFR3）
  - 確認 `npx vitest run test/securityAgent` 可執行且全綠（基準：72 個）。
  - `tsconfig.json` 的 `include` 加入 `scripts`；修正 `scripts/scan-once.ts` 因此出現的型別錯誤。
  - 驗證：`npx tsc --noEmit` 無錯誤。

- [x] **Step 2：共用結果型別，消除循環依賴**（設計審查 R-01）
  - 新增 `src/securityAgent/types.ts`：`ScanFailureKind`、`ScanOutcome`（`completed`／`failed`／`timed_out`）、`ScanStatus`（`running`／`completed`／`failed`／`timed_out`）、`ScanSuccess`、`ScanFailure`。`scanService.ts`、`importer.ts` 改從這裡匯入；`scanService.ts` 不匯入 `importer.ts`。
  - `ScanFailureKind` 新增 `code_review_missing`（AC3.2.6）與 `interrupted`（平台重新啟動，AC3.3.4），各配固定繁中訊息。
  - 測試：既有測試全綠；`failureMessage` 對每一種失敗類別都有非空的繁中訊息。

- [x] **Step 3：TargetUrl 名稱排除**（US3.1、AC3.1.2、R-02）
  - `targetUrl.ts`：owner 或 repo 為 `.`、`..`、以 `-` 開頭、以 `.git` 結尾時拒絕，錯誤代碼 `invalid_name`，繁中訊息「owner 或 repo 名稱不合法」。
  - 測試：四種名稱各被拒絕；`OpenDiamonds/Juice-Shop/` 正規化結果不變（AC1.2.2）。

- [x] **Step 4：ReportIntake 細節、缺識別碼與摘要計數**（US1.1、US1.2、US2.1、US3.2）
  - `report.ts`：`findingId` 改為可選（缺少時不整份拒收）；新增可選細節欄位 `filePath`、`startLine`、`endLine`、`remediation`；新增可選的外層欄位 `codeReviewId`、`codeReviewJobId`、`detailsFailed`（plugin 回報，Step 8）。仍先檢查 1 MB 再解析（FR2.1）。
  - `mapping.ts`：
    - 缺 `findingId` 的那筆略過並計入 `skippedMissingIdCount`（AC1.2.3）。
    - 只取 `ACTIVE`（AC1.1.3）；嚴重度對應與標題截斷維持（AC1.1.2）。
    - 有細節時組成純文字 `description`：「檔案：…（第 a～b 行）」＋「修補建議：…」；說明上限 4000 字、修補建議上限 2000 字，超過截斷加「…」（OQ2 的預設，見 Assumptions）。
    - `VulnImportCandidate` 新增 `description`（可空）。
    - 新增 `summarizeFindings()`：各嚴重度數量（`severityCounts`）。
  - 測試：AC1.1.2、AC1.1.3、AC1.2.3、AC2.1.3、AC3.2.1（有細節、截斷）、AC3.2.3（無細節只摘要）、`<script>` 標題原樣保存為純文字（AC1.1.5 的資料面；跳脫在 U2 畫面測）。

- [x] **Step 5：ScanRecord 與 ScanImportStore 新操作**（US1.2、US2.1、US3.3、R-02、R-03）
  - `importer.ts` 的 `ScanRecord` 欄位改為：`scanId`、`method`、`targetRepo`、`commit`、`startedAt`、`finishedAt`（可空）、`status`（`ScanStatus`）、`failureKind`（可空）、`awsJobId`（可空）、`codeReviewId`（可空）、`detailsFailed`、`severityCounts`、`createdCount`、`skippedExistingCount`、`skippedMissingIdCount`（FR3.1、FR3.2、AC2.1.2、AC2.1.3）。
  - 定義 `NewVulnFromScan`：`source`、`status`、`severity`、`exposure`、`exploit`、`title`、`description`、`affectedSystem`、`discoveredOn`、`dedupKey`、`scanId`（unit-of-work U1）。
  - `ScanImportStore` 操作：`createRunning(record)`、`findExistingDedupKeys(keys)`、`finish(record, toCreate)`（單一交易：寫入漏洞並更新紀錄，失敗則都不寫、紀錄改 `failed`）、`markInterrupted(now)`（把 `running` 改為 `failed`／`interrupted`，回傳筆數）、`list()`（新到舊，同時間以 `scanId` 排序）。
  - `importScanResult(result, store)`：失敗或逾時只更新紀錄；成功時去重、計數、寫入。
  - `InMemoryScanImportStore` 實作全部操作，並可注入「第 n 筆寫入失敗」以測全有或全無。
  - 更新 `test/securityAgent/importer.test.ts`。測試：AC1.2.1、AC1.2.2、AC1.2.4（記憶體模擬；Drizzle 交易在 U2 測）、AC1.2.5、AC2.1.2（排序）、AC2.1.4（失敗紀錄只有原因類別）、AC3.3.4（`markInterrupted`）。

- [x] **Step 6：CodeReviewRegistry**（US3.2、FR1.4、ADR-004）
  - 新增 `src/securityAgent/codeReviewRegistry.ts`：介面 `CodeReviewRegistry`（`get(targetRepo)`、`set(targetRepo, codeReviewId)`、`remove(targetRepo)`、`clearForAgentSpace(agentSpaceId)`），實體 `CodeReviewMapping`（`targetRepo`、`codeReviewId`、`agentSpaceId`、`updatedAt`）；`InMemoryCodeReviewRegistry`。
  - `codeReviewId` 寫入前驗證格式 `/^cr-[A-Za-z0-9-]{1,80}$/`。
  - 新增 `test/securityAgent/codeReviewRegistry.test.ts`：查詢、記錄、清除、換 Agent Space 整份清除、格式不符拒絕。

- [x] **Step 7：ScanService 背景執行、逾時、重用與重啟復原**（US3.1、US3.2、US3.3、ADR-003）
  - 建構子新增注入：`store: ScanImportStore`、`codeReviews: CodeReviewRegistry`、`agentSpaceId`、`log`（只收掃描編號、目標、狀態、原因類別）。
  - `start(url)`：檢查啟用與設定 → 驗證 URL → 若有進行中則拒絕（AC3.1.5）→ `createRunning` → 背景執行，立即回 `{ ok: true, scanId }`（AC3.1.1、AC3.1.3）。
  - 背景流程：查 code review 編號交給 runner → clone → 執行 → 解析 → `importScanResult` → 一定清理工作目錄（AC3.1.3、AC3.3.3）。
  - runner 回報 code review 編號就記下，成功、失敗、逾時都算（AC3.2.4、AC3.2.5）；回報 `CODE_REVIEW_NOT_FOUND` 時清除對應，原因 `code_review_missing`（AC3.2.6、故事審查 R-03）。
  - 60 分鐘逾時（可注入）：中止 runner，狀態 `timed_out`，保留已知的 `awsJobId`，訊息含「可以用『上傳報告』匯入」（AC3.3.2）。
  - `upload(url, text)`：不受啟用開關影響，直接匯入並回傳紀錄（AC1.1.6）。
  - `recover()`：平台啟動時呼叫：`store.markInterrupted`＋`workspace.removeAll()`（AC3.3.4）。
  - `isRunning()` 給畫面使用（AC2.1.5）。
  - 測試（假 cloner／runner／workspace、記憶體 store 與 registry、注入時間與 ID）：AC3.1.1、AC3.1.3、AC3.1.5、AC3.2.4～3.2.6、AC3.3.1（每一種失敗類別各一）、AC3.3.2、AC3.3.4、AC3.3.5（log 只含允許欄位）、AC1.1.6。

- [x] **Step 8：ScanRunnerAdapters 輸出格式與路徑檢查**（US3.1、US3.2、US3.3、ADR-005）
  - `ScanRunner.run(repoDir, codeReviewId, signal)` 回傳 `{ reportText, codeReviewId?, awsJobId? }`。
  - `REVIEW_PROMPT` 要求 plugin 用 `batch-get-findings` 取細節，並輸出 `{"codeReviewId":…,"codeReviewJobId":…,"findingsSummaries":[…]}`；細節取不到時設 `detailsFailed: true`，code review 不存在時輸出 `CODE_REVIEW_NOT_FOUND`。工具清單不變（NFR2 已接受）。
  - `writePluginConfig` 把已知編號寫進 `code_reviews`（AC3.1.4）。
  - `extractReportJson` 解析新格式，並對應 `CODE_REVIEW_NOT_FOUND`。
  - `FsScanWorkspace.remove` 刪除前以 `realpath` 確認仍在 `data/scans/` 之下，否則不刪並回報 `cleanup_refused`（AC3.3.3）；新增 `removeAll()` 清除殘留目錄。
  - 測試：設定檔含編號、新輸出格式解析、`CODE_REVIEW_NOT_FOUND`、`detailsFailed`、根目錄外路徑拒絕刪除、`removeAll`；子程序環境不含 `GITHUB_TOKEN`／`GH_TOKEN` 的既有測試保留（AC3.1.6）。

- [x] **Step 9：開發腳本對齊新介面**
  - `scripts/scan-once.ts` 改用記憶體 store 與 registry 組裝新的 ScanService，跑完把紀錄寫到 `data/scans/last-run.json`（不放進 `npm test`）。
  - 驗證：`npx tsc --noEmit` 無錯誤。

- [x] **Step 10：品質關卡**
  - `npm run check`（Vitest 全綠、`tsc --noEmit`、Prettier、ESLint）。

## 故事對應

| Step | 故事／驗收條件 |
|---|---|
| 1 | NFR3、practices Q5 |
| 2 | 設計審查 R-01；AC3.2.6、AC3.3.4 的失敗類別 |
| 3 | US3.1（AC3.1.2）、US1.2（AC1.2.2） |
| 4 | US1.1（AC1.1.2、AC1.1.3、AC1.1.5）、US1.2（AC1.2.3）、US2.1（AC2.1.3）、US3.2（AC3.2.1～3.2.3） |
| 5 | US1.2（AC1.2.1、1.2.2、1.2.4、1.2.5）、US2.1（AC2.1.2、2.1.4）、US3.3（AC3.3.4） |
| 6 | US3.2（AC3.2.4～3.2.6） |
| 7 | US1.1（AC1.1.6）、US2.1（AC2.1.5）、US3.1（AC3.1.1、3.1.3、3.1.5）、US3.2（AC3.2.4～3.2.6）、US3.3（AC3.3.1～3.3.5） |
| 8 | US3.1（AC3.1.4、3.1.6）、US3.2（AC3.2.1、3.2.2）、US3.3（AC3.3.3） |
| 9、10 | NFR3 |

U2 負責：AC1.1.1、AC1.1.4、AC1.1.5 的畫面跳脫、AC1.2.4 的 Drizzle 交易、US1.3、AC2.1.1、AC2.1.5 的畫面、AC3.1.1 的停用說明、US4.1。

## Assumptions

- **OQ1（逾時後重掃、AWS 前一次工作仍在跑）**：不特別處理。plugin 在同一個 code review 上啟動新工作；若 AWS 拒絕，plugin 回報錯誤，歸入既有的 `scan_failed`，訊息提示「AWS 上前一次掃描可能仍在進行，請稍後再試或改用上傳報告」。在 Step 7 實作。
- **OQ2（細節長度上限）**：漏洞說明上限 4000 字，其中修補建議最多 2000 字，超過截斷加「…」。在 Step 4 實作；看到實際資料後可再調整。
- 細節取得失敗記在整筆掃描紀錄（`detailsFailed`），不記在個別漏洞上（設計審查 R-05）。
- `InMemoryScanImportStore` 的「第 n 筆寫入失敗」注入只供測試使用，不出現在正式介面。

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "每完成一個可測試的程式層（例如網址驗證、報告解析、finding 對應與去重、掃描流程、匯入、adapter、HTTP 路由），就立即為該層撰寫並執行測試，全部通過後才進到下一層。",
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
  "input_sha256": "sha256:252c5037d118d7317f52f2c18bde3352422911cc98c01f34dac15c0bbfe0ca55",
  "contract_sha256": "sha256:0dd486c8ba4330b23b29ec2deabea958e862898d9221280f04bd36fcb3a0dfcf"
}
```
