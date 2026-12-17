# 程式產生計畫：SOC 通報上傳與立即漏洞盤點（Issue #18）

## Summary

- Builds: `/soc` 上傳 SOC 通報 JSON、存進 `soc_reports`、`/soc/<編號>` 即時盤點未關閉漏洞，加上全站繁中 404 頁
- Touches: 新增 `src/soc/`、`src/db/schema/socReports.ts`、`src/contracts/soc.ts`、`src/web/routes/soc.tsx`、`test/soc/`、`test/web/soc.test.ts`；修改 `src/app.ts`、`src/web/layout.tsx`、`src/db/schema/index.ts`、`src/contracts/app.ts`、`src/contracts/logger.ts`、`src/logger.ts`、`src/server.ts`、`test/helpers/createTestApp.ts`
- Tests: 約 30 個 Vitest 測試（解析 9、比對 7、store 4、HTTP 路由與版面 12 左右），HTTP 一律走 `app.request()` 與記憶體 SQLite

## 依據

- 需求：`inception/requirements-analysis/requirements.md`（FR1～FR6、NFR1～NFR6；Q1～Q3 皆 A）
- 程式知識庫：`aidlc/spaces/default/codekb/vulntrack/`（路由擴充點、`ensureSchema` 限制、`rootPrefix`、`LogEvent` 封閉聯集）
- Testing Contract：test-after；每完成一層就寫並執行該層測試，通過後才進下一層；Minimal 策略（每條需求至少一個測試、每個元件至少一個正常路徑測試）；既有測試保持全綠

## 會改到的既有檔案（他人工作的檔案）

以下檔案屬於主線工作（vulntrack-build）。本工作只在既有的擴充點「新增」內容，不改動既有行為：

- `src/app.ts`：註冊 `/soc` 路由（放在 `serveStatic` 之前）並加上 `app.notFound`
- `src/web/layout.tsx`：`NavItem` 加入 `"soc"`、導覽加上「SOC 通報」、新增 `renderNotFoundPage`
- `src/db/schema/index.ts`：登記 `socReports`
- `src/contracts/app.ts`：`AppDeps` 新增 `socReports` 欄位（只新增，NFR5）
- `src/contracts/logger.ts`、`src/logger.ts`：新增 SOC 事件
- `src/server.ts`：建立 `socReports` store 並放進 deps
- `test/helpers/createTestApp.ts`：建立記憶體 store，可注入固定的上傳時間

## Steps

- [x] **Step 1：專案結構**（FR5.1、NFR5）
  - 建立 `src/soc/` 與 `test/soc/` 兩個資料夾。
  - 新增 `src/contracts/soc.ts`，定義以下型別與介面：
    - `SocAdvisory`、`SocReport`：zod 推導出的型別。
    - `StoredSocReport`：`id`、`reportId`、`source`、`receivedOn`、`uploadedAt`、`report`。
    - `SocReportSummary`：列表用的欄位。
    - `SocReportStore`：`save(report)` 回傳 `{ ok: true, id } | { ok: false, reason: "duplicate", existingId }`；另有 `findById(id)` 與 `listRecent(limit)`。
  - 每個新檔的檔頭註解都標上對應的 FR／NFR 編號。
- [x] **Step 2：確認測試執行器**
  - 沿用既有的 Vitest 設定（`vitest.config.ts`）。
  - 先執行 `npx vitest run test/web/app.test.ts`，確認可以單獨跑某個測試檔。
  - 單元範圍的指令寫在 `unit-test-instructions.md`。
- [x] **Step 3：資料模型實作**（FR3.2、FR3.3、FR2.3）
  - 新增 `src/db/schema/socReports.ts`，定義 Drizzle 表 `soc_reports`。各欄位與對應需求：

    | 欄位 | 定義 | 需求 |
    |---|---|---|
    | `id` | integer、主鍵、自動遞增 | FR3.2 |
    | `report_id` | text、not null | FR3.2 |
    | `source` | text、not null | FR3.2 |
    | `received_on` | text、not null，`YYYY-MM-DD` | FR3.2、FR4.1 |
    | `uploaded_at` | text、not null，ISO 時間 | FR2.3 |
    | `report_json` | text、not null，驗證後的通報 JSON | FR3.2、FR4.3 |

  - 加上 `uniqueIndex("soc_reports_report_id_unique").on(reportId)`，處理 FR3.3 的重複上傳。不用 CHECK，也不用帶 WHERE 的索引。
  - 在 `src/db/schema/index.ts` 的 `registeredTables` 登記 `socReports`。
- [x] **Step 4：資料模型測試**（FR3.2）
  - 在 `test/soc/socReportStore.test.ts` 寫 1 個測試：`createTestDb()` 建出 `soc_reports` 表，同一個 `report_id` 第二次直接 insert 時被唯一索引擋下。
  - 執行測試，確認通過。
- [x] **Step 5：Repository 實作**（FR2.3、FR3.2、FR3.3、FR4.1、NFR2）
  - 新增 `src/soc/socReportStore.ts`，提供 `createSocReportStore({ db, now })`，`now` 是可注入的 `() => Date`。只用 Drizzle 的查詢 API。
  - `save`：先以 `reportId` 查詢；已存在就回 `duplicate` 和既有的 `id`，否則 insert 後回新的 `id`。
  - `findById`：查不到時回 `undefined`。`report_json` 讀出後重新用 zod 解析；解析失敗視為程式錯誤，直接 throw。
  - `listRecent(20)`：依 `uploaded_at` 由新到舊排，`uploaded_at` 相同時依 `id` 由大到小排。
- [x] **Step 6：Repository 測試**
  - 在 `test/soc/socReportStore.test.ts` 再加 3 個測試：
    - 存入後用 `findById` 讀回，內容相同。
    - 重複的 `reportId` 回 `duplicate`，`existingId` 是第一次存入的 `id`，而且沒有新增第二筆。
    - `listRecent` 只回最多 20 筆，順序是新的在前（用注入的 `now` 控制時間）。
  - 執行測試，確認通過。
- [x] **Step 7：商業邏輯實作：解析與驗證**（FR3.1、FR3.4、FR3.5）
  - 新增 `src/soc/socReport.ts`，內容如下：
    - `SOC_REPORT_MAX_BYTES = 1_048_576`。
    - zod schema：規則照 FR3.1，用 `superRefine` 檢查 `cveIds` 與 `keywords` 合計至少 1 個，`receivedOn` 必須是有效的日曆日。
    - `readSocUpload(value)`：沒有選檔、或不是 File/Blob 時回 `missing_file`；`size > 1 MB` 時回 `too_large`，這時不讀取內容；其他情況才讀出文字。
    - `parseSocReport(text)`：先試 `JSON.parse`，失敗時回 `not_json`；再用 zod `safeParse`，失敗時回 `invalid`，並附上第一個 issue 對應的繁中說明。
  - 繁中說明依欄位路徑查一張固定的對照表，例如：
    - 「`reportId` 必須是 1～100 字元」
    - 「`advisories` 至少要有 1 筆」
    - 「`advisories[0].keywords` 每個比對詞必須是 2～100 字元」
    - 「`receivedOn` 必須是 YYYY-MM-DD 日期」
  - 說明裡不回顯使用者輸入的值。
  - 所有函式都回結果型別，不丟例外。
- [x] **Step 8：解析測試**
  - 在 `test/soc/socReport.test.ts` 寫 9 個測試：
    - Issue 範例可以解析成功。
    - 不是 JSON 時回 `not_json`。
    - `advisories` 為空陣列時回 `invalid`，說明提到 `advisories`。
    - 比對詞只有 1 個字元時回 `invalid`。
    - `receivedOn` 不是日期（例如 `2026-13-40`）時回 `invalid`。
    - CVE 格式錯誤時回 `invalid`。
    - `cveIds` 與 `keywords` 都是空的時回 `invalid`。
    - `readSocUpload` 沒有檔案時回 `missing_file`。
    - `readSocUpload` 收到 1 MB + 1 byte 的 Blob 時回 `too_large`，而且沒有呼叫 `text()`。
  - 執行測試，確認通過。
- [x] **Step 9：商業邏輯實作：盤點純函式**（FR5.1～FR5.3、FR4.3～FR4.5）
  - 新增 `src/soc/inventory.ts`，提供 `inventorySocReport(report, vulns)`，不碰資料庫或 HTTP。
  - 先依 `openVulnStatuses` 篩出未關閉的漏洞（`new`、`in_progress`、`fixed`）。這個常數若還不在 `main`（#15 尚未合併），就在 `src/soc/inventory.ts` 內定義同樣的三個狀態並註明來源。
  - 每則項目的比對詞是 `keywords` 加上 `cveIds`。用 `toLocaleLowerCase("en-US")` 統一大小寫後，看漏洞標題或受影響系統是否包含任一比對詞。
  - 回傳內容：
    - 每則項目：相關漏洞、筆數、受影響系統清單（不重複，依碼位排序）。
    - 整份通報：不重複的漏洞筆數、受影響系統清單，以及 `needsReviewCount`，也就是沒有任何相關漏洞的項目數。
  - 漏洞的排序沿用列表頁：P1→P4，待分級排最後，接著依期限、再依 id。
- [x] **Step 10：盤點測試**
  - 在 `test/soc/inventory.test.ts` 寫 7 個測試：
    - AC4 情境：標題含 Struts 的「新發現」漏洞，加上標題含 `CVE-2026-12345` 的「處理中」漏洞，兩筆都列出，筆數為 2，受影響系統清單正確。
    - AC5：「已關閉」與「接受風險」的漏洞符合比對詞也不列出。
    - AC6：比對詞 `struts` 可以對到標題 `Struts`。
    - 比對受影響系統欄位。
    - AC7：沒有相關漏洞的項目計入 `needsReviewCount`。
    - Q1：同一筆漏洞符合兩則項目時，兩則都列出它，但整份通報的不重複筆數只算一次。
    - 空的漏洞清單。
  - 執行測試，確認通過。
- [x] **Step 11：紀錄事件**（NFR3）
  - 在 `src/contracts/logger.ts` 的 `LogEvent` 加入三種事件：
    - `{ event: "soc_uploaded"; reportInternalId: number; advisories: number }`
    - `{ event: "soc_duplicate"; reportInternalId: number }`
    - `{ event: "soc_rejected"; reason: "missing_file" | "not_json" | "invalid" | "too_large" }`
  - 在 `src/logger.ts` 的 `formatLogEvent` 為這三種事件各加一個繁中輸出。
  - 事件裡沒有自由文字欄位。
- [x] **Step 12：API／頁面實作**（FR2、FR3、FR4、FR6、NFR1）
  - 新增 `src/web/routes/soc.tsx`，匯出 `register(app, deps)`，提供以下路由：
    - `GET /soc`：標題「SOC 通報」；上傳表單為 `method="post"`、`enctype="multipart/form-data"`，檔案欄位 `report`，按鈕「上傳並盤點」；列出最近 20 份通報，通報編號連到 `soc/<id>`；沒有通報時顯示「尚未上傳任何 SOC 通報」。
    - `POST /soc`：
      - 用 `c.req.parseBody()` 取出 `report`，先交給 `readSocUpload`。
      - 太大回 413「檔案超過 1 MB」；其他錯誤回 400「SOC 通報格式不正確」，加上第一個錯誤欄位的說明。兩種情況都重新顯示 `/soc` 頁的表單與列表。
      - 存入成功回 303，`Location: ./soc/<id>`。
      - 重複上傳回 303，`Location: ./soc/<既有 id>?notice=duplicate`。
      - 每一種結果都寫一筆對應的 log 事件。
    - `GET /soc/:id`：
      - `id` 不是正整數或查不到時，交給 `c.notFound()`。
      - 頁首顯示通報編號、來源、收到日期。
      - 帶 `notice=duplicate` 時，在訊息區顯示「這份 SOC 通報已上傳過」。
      - 頁頂摘要顯示「相關未關閉漏洞 N 筆」（不重複）、受影響系統清單、「需人工確認 N 則」。
      - 每則項目各自一個區塊：一張表（`th scope="col"`），欄位為優先級、標題、受影響系統、狀態、修補期限；標題連到 `${rootPrefix}vulns/<id>`；另外顯示這則項目的筆數與受影響系統。
      - 沒有相關漏洞的項目，顯示「平台中沒有找到相關的未關閉漏洞，請人工確認是否受影響」。
      - 每次開啟都用 `registry.list()` 取得當下的漏洞資料重新盤點。
  - 所有文字都用 JSX `{value}` 輸出，不用 `raw()`，也不用 inline style。
  - 互動元素加上 `data-testid`。
  - `src/web/layout.tsx` 要改三處：
    - `NavItem` 改成 `"list" | "soc"`。
    - 導覽加上 `<a href={`${prefix}soc`}>SOC 通報</a>`，`current === "soc"` 時帶 `aria-current="page"`。
    - 新增 `renderNotFoundPage(requestPath)`，標題「找不到頁面」，附繁中說明與回列表的相對連結。
  - `src/app.ts` 要改兩處：
    - 在 `registerSync` 之後、`serveStatic` 之前加上 `registerSoc(app, deps)`。
    - 加上 `app.notFound((c) => c.html(renderNotFoundPage(c.req.path), 404))`。
  - `src/contracts/app.ts` 的 `AppDeps` 新增 `socReports: SocReportStore` 欄位。
  - `src/server.ts` 以 `createSocReportStore({ db, now: () => new Date() })` 建立 store，放進 deps。
  - `test/helpers/createTestApp.ts` 建立 store 時注入固定的 `now`，並把 store 放進 deps。
  - 如有需要，在 `public/style.css` 為摘要與項目區塊補上少量樣式，只能用 class。
- [x] **Step 13：API／頁面測試**
  - 在 `test/web/soc.test.ts` 用 `createTestApp()`、`app.request()` 和 multipart `FormData`，寫下列測試：
    - AC1：`/soc` 頁的導覽有「SOC 通報」連結，帶 `aria-current="page"`，網址是相對的 `soc`；`/` 頁的同一個連結不帶 `aria-current`。
    - AC2：`GET /soc` 回 200，有標題、`enctype`、`name="report"`、按鈕文字；空資料庫顯示「尚未上傳任何 SOC 通報」；上傳 2 份後列表順序是新的在前。
    - AC3：上傳範例後回 303，`Location` 是 `./soc/1`；`GET /soc/1` 回 200，顯示通報編號、來源、收到日期。
    - AC4：準備 AC4 的兩筆漏洞，結果頁列出兩筆、顯示「相關未關閉漏洞 2 筆」與受影響系統清單、漏洞連結是 `../vulns/<id>`。
    - AC5：已關閉與接受風險的漏洞不出現。
    - AC7：沒有相關漏洞的項目顯示提示文字，頂端顯示「需人工確認 1 則」。
    - AC8：同一個 `reportId` 上傳第二次，回 303 導向既有那份，資料庫仍然只有 1 筆；跟著重導開啟後顯示「這份 SOC 通報已上傳過」。
    - AC9：以下 4 種情況都回 400，顯示「SOC 通報格式不正確」與欄位說明，資料庫 0 筆：
      - 檔案內容不是 JSON。
      - `advisories` 是空陣列。
      - 有 1 個字元的比對詞。
      - 沒有選檔案。
    - AC10：1 MB + 1 byte 的檔案回 413，顯示「檔案超過 1 MB」，資料庫 0 筆。
    - AC11：`title`、`source`、比對詞含 `<script>alert(1)</script>` 時，`/soc` 與結果頁只出現 `&lt;script&gt;`。
    - AC12：`GET /soc/99999`、`GET /soc/abc` 回 404，是繁中 404 頁；任意的未知路徑也回同一頁（FR6.1）。
    - AC13：假 logger 只收到 `soc_uploaded`、`soc_duplicate`、`soc_rejected` 這幾種事件，事件內容沒有通報標題或檔案原文。
  - 若 `test/web/layout.test.ts` 有檢查導覽只有一個項目，就把它更新為包含「SOC 通報」。
  - 執行測試，確認通過。
- [x] **Step 14：環境與建置設定**
  - 不新增套件，也不新增環境變數。
  - 確認 `ensureSchema` 會在啟動時建出 `soc_reports`。這部分由 Step 4 的測試涵蓋。
- [x] **Step 15：整體檢查與文件**
  - 執行 `npm run check`，型別、ESLint、Prettier、Vitest 都要通過，既有測試保持全綠。
  - 依需要在 README 的「目前已實作」一節補一行「SOC 通報上傳與立即盤點」。這是使用者的檔案，所以只加這一行。

## 每條需求對應的步驟

| 需求 | 步驟 | 測試 |
|---|---|---|
| FR1.1、FR1.2 | Step 12 | Step 13 AC1 |
| FR2.1～FR2.4 | Step 5、12 | Step 6、13 AC2 |
| FR3.1 | Step 7 | Step 8 |
| FR3.2 | Step 3、5、12 | Step 4、6、13 AC3 |
| FR3.3 | Step 3、5、12 | Step 6、13 AC8 |
| FR3.4 | Step 7、12 | Step 8、13 AC9 |
| FR3.5 | Step 7、12 | Step 8、13 AC10 |
| FR4.1～FR4.6 | Step 9、12 | Step 10、13 AC3、AC4、AC7、AC12 |
| FR5.1～FR5.3 | Step 9 | Step 10 |
| FR6.1 | Step 12 | Step 13 AC12 |
| NFR1 | Step 12 | Step 13 AC11 |
| NFR2 | Step 5 | Step 6 |
| NFR3 | Step 11、12 | Step 13 AC13 |
| NFR4、NFR5、NFR6 | 全部 | Step 15 |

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
