# U3 `u3-detail-and-404` 程式產生計畫

## Summary

- Builds: 漏洞詳細頁 `GET /vulns/:id`（S2-a／S2-d／S2-e 的 U3 部分）、S6「找不到這筆漏洞」404 頁、共用的 `parseVulnId`，以及 `/vulns/:id/*` 萬用 404 路由
- Touches: `src/contracts/registry.ts`、`src/registry/vulnRegistry.ts`、`src/web/`（新增 `vulnId.ts`、`externalLink.tsx`、`notFoundPage.tsx`、`routes/detail.tsx`、`routes/vulnNotFound.tsx`）、`src/app.ts`、`public/style.css`、`test/registry/`、`test/web/`
- Tests: 約 14 個 Vitest 測試（登錄 2、id 解析 1 組表格式、外部連結 1、詳細頁與 404 經 `app.request()` 約 10）

> 依據：`functional-design/functional-spec.md`、`frontend-components.md`；`nfr-requirements/`（含 `reviews/review-01.md`）；`nfr-design/security-design.md`、`performance-design.md`、`logical-components.md`（含 `reviews/review-01.md`）；`contract-summary.md` C1、C2、C7、C8、C15；`unit-of-work.md` U3；`stories.md` US6.3。
> 方法：test-after（`team.md` Testing Posture）：每完成一層就寫並執行該層測試，全綠才進下一層。
> 不新增套件、資料表或欄位；不改 `src/contracts/notices.ts`。

## 故事與步驟對照

| 故事／驗收 | 步驟 |
|------------|------|
| US6.3 AC6.3.1（詳細頁顯示全部欄位；逾期與狀態紀錄由 U5、U6 補上，記 Deferred） | Step 2～3、Step 6～9 |
| US6.3 AC6.3.2（不存在的漏洞回 404） | Step 4～5、Step 6～9 |
| NFR1.12 路由註冊順序 | Step 8～9 |

## 步驟

### 測試執行器

- [x] **Step 1** 確認既有的 Vitest 可執行本 Unit 的測試指令（`unit-test-instructions.md`），且現有測試全綠（專案已有 Vitest，不另設定）。

### 資料存取（Repository）

- [x] **Step 2** 在 `src/contracts/registry.ts` 的 `VulnRegistry` 新增 `getById(id: number): Result<VulnDetail, "not_found">`，並新增 `VulnDetail { vuln: Vulnerability; changes: StatusChange[] }`（C7；`StatusChange` 已在 `domain.ts`，不改）。在 `src/registry/vulnRegistry.ts` 實作：以主鍵 `id` 查一筆（Drizzle `eq`），找不到回 `fail("not_found")`；`changes` 一律回 `[]`（U6 建表後改成讀表）（NFR10.4）。
- [x] **Step 3** 在 `test/registry/vulnRegistry.test.ts` 加 2 個測試：存在的 id 回 `{ ok: true, value: { vuln, changes: [] } }`；不存在的 id 回 `not_found`。執行並全綠。

### 共用邏輯（id 解析、外部連結）

- [x] **Step 4** 新增 `src/web/vulnId.ts` 的 `parseVulnId(raw)`：`/^[1-9][0-9]{0,15}$/` 且 `Number.isSafeInteger`，否則 `null`（W3、NFR4.8）。新增 `src/web/externalLink.tsx` 的 `ExternalLink({ url, label })`：只有符合 `/^https?:\/\//i`（不去空白）才輸出 `<a target="_blank" rel="noopener noreferrer">`，附 `↗`（`aria-hidden`）與螢幕閱讀器文字「（開新分頁）」；其他值輸出純文字（NFR4.6、NFR4.7）。
- [x] **Step 5** 新增 `test/web/vulnId.test.ts`：表格式測試涵蓋 W3 全部列，另加 `9007199254740991`（可）、`9007199254740992`（不可）、20 位數、`1;DROP TABLE`。執行並全綠。（`ExternalLink` 的行為在 Step 9 經詳細頁測試。）

### 畫面與路由（API／Frontend）

- [x] **Step 6** 新增 `src/web/notFoundPage.tsx` 的 `renderNotFoundPage(requestPath)`：共同版面、`<title>`「找不到這筆漏洞｜VulnTrack」、標題「找不到這筆漏洞」、說明「它可能從未存在，或網址打錯了。」、「回漏洞列表」相對連結；`requestPath` 只用來算 `rootPrefix`，不輸出成文字（W2、NFR4.9）。
- [x] **Step 7** 新增 `src/web/routes/detail.tsx` 的 `register(app, deps)`：`GET /vulns/:id` → `parseVulnId` → `deps.registry.getById` → 找不到時 `c.html(renderNotFoundPage(c.req.path), 404)`；找到時渲染 `DetailPage`（`frontend-components.md` 2.1～2.7）：
  - `BackLink`「← 回漏洞列表」（`←` 加 `aria-hidden`）
  - `DetailHeader`：完整標題、優先級標籤（沿用 `priority priority-p1`／`priority-untriaged` 類別）、「狀態：<名稱>」；逾期標籤（U5）與編輯按鈕（U7）只留註解位置
  - `UntriagedHint`（只在待分級時，`role="status"`）：依嚴重度、對外曝露、公開攻擊程式的順序列出缺的欄位，以「、」分隔
  - `BasicInfo` `<dl>`：受影響系統、嚴重度、對外曝露、公開攻擊程式（未判斷加 ？圖示 `aria-hidden`）、發現日期、修補期限「<期限>（<優先級>：發現日 + <天數> 天）」（天數取自 `triageRules.ts` 的 `dueDays`，待分級時「—」）、處理人、來源（`deps.sources.getSource`）、來源連結（`ExternalLink`，空值「—」）
  - `IssueSection`：有 `issueNumber` 與 `issueUrl` 時顯示「#<編號>」與 `ExternalLink`；否則「尚未開 GitHub Issue」
  - `StatusHistory`：`changes` 為空時「尚無狀態變更紀錄」
  - 互動元素與主要區塊加 `data-testid`（`detail-back-link`、`detail-priority`、`detail-untriaged-hint`、`detail-basic-info`、`detail-issue`、`detail-history`、`external-link`）
  - 不讀 `deps.settings`、不呼叫 `deps.logger`、不呼叫 `isOverdue`（NFR3.4、NFR9.4、NFR10.5）
- [x] **Step 8** 新增 `src/web/routes/vulnNotFound.tsx` 的 `register(app)`：`app.all("/vulns/:id/*", …)` 一律回 `renderNotFoundPage(c.req.path)` 與 404，不使用 `deps.registry`（W4、NFR10.6）。修改 `src/app.ts`：依 `security-design.md` 第 3 節的順序，在 `registerSync` 之後註冊 `registerDetail`，再註冊 `registerVulnNotFound`，最後才是 `serveStatic`；在 `registerVulnNotFound` 前加註解「U6／U7／U13 的 `/vulns/:id` 路由註冊在這一行之前；U7 的 `/vulns/new` 註冊在 `registerDetail` 之前」（NFR1.12）。在 `public/style.css` 新增 `.visually-hidden`（只對螢幕閱讀器可見，回應 NFR Design 審查）與詳細頁的區塊卡片、`<dl>` 樣式、窄螢幕（< 768px）標籤在上值在下；不改既有類別。
- [x] **Step 9** 新增 `test/web/detail.test.ts`（`createTestApp` + `app.request()`，每個測試獨立的記憶體 SQLite），執行並全綠：
  1. 一般漏洞 `GET /vulns/<id>` 回 200，顯示完整標題、優先級、狀態、基本資料各欄位、修補期限說明、「尚未開 GitHub Issue」、「尚無狀態變更紀錄」（AC6.3.1）
  2. 待分級漏洞顯示「待分級」、缺的欄位提示與「未判斷」，修補期限為「—」（S2-d）
  3. 有 Issue 的漏洞顯示「#<編號>」與帶 `target="_blank"`、`rel="noopener noreferrer"` 的連結（NFR4.7）
  4. 標題為 `<script>alert(1)</script>` 時回應含 `&lt;script&gt;`、不含原始 `<script>alert(1)`（NFR4.5）
  5. `sourceUrl` 為 `javascript:alert(1)` 或 ` https://x`（前導空白）時沒有 `href`；`HTTP://GITHUB.COM/x` 有連結（NFR4.6）
  6. 不存在的 id 與 `abc`、`-1`、`1.5`、`007`、20 位數都回 404 與「找不到這筆漏洞」（AC6.3.2）
  7. `GET /vulns/%3Cb%3Exss%3C%2Fb%3E` 與 `GET /vulns/1/%3Cb%3Exss` 回 404，回應不含 `<b>xss` 也不含 `&lt;b&gt;xss`（NFR4.9，詳細頁與萬用路由各一）
  8. 路由順序：`GET /vulns/1` 200；`POST /vulns/1`、`GET /vulns/1/`、`GET /vulns/1/anything`、`POST /vulns/999/status` 404；`GET /style.css` 200（NFR1.12）
  9. 以 `wrapRegistry` 計數：`GET /vulns/1` 呼叫 `getById` 1 次；`GET /vulns/abc`、`GET /vulns/1/x`、`POST /vulns/1` 0 次（NFR10.5、NFR10.6）
  10. 回應不含 `testToken`，且 404 之後假 logger 沒有紀錄（NFR3.4、NFR9.4）

### 收尾

- [x] **Step 10** 執行 `npm run check`（`npm test`、`npx tsc --noEmit`、Prettier、ESLint）全部通過；既有測試保持全綠。
- [x] **Step 11** 寫 `code-summary.md`、`traceability.json`、`source-manifest.json`；在 `functional-spec.md` 之外記下 W4 第 5 點的實際行為（萬用路由也接 `POST /vulns/:id`，U7 合併前回 404）於 `code-summary.md`，給 U6、U7、U13 參考。

## 不在本計畫

- 逾期標籤（U5）、編輯／補齊分級按鈕與 `GET /vulns/new`（U7）、變更狀態區塊與真正的狀態紀錄（U6）、開 Issue 按鈕（U13）。
- 部署、Docker、CI（`team.md` Deployment：本專案不部署）。

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "每完成一個可測試的程式層（例如網址驗證、報告解析、finding 對應與去重、掃描流程、匯入、adapter、HTTP 路由），就立即為該層撰寫並執行測試，全部通過後才進到下一層。",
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
  "input_sha256": "sha256:072079b22bfd68b95c744131cf69a2c779bbd88161b50643514cd0d225822064",
  "contract_sha256": "sha256:acfc10d0ffbf5b4c939adccf7497e164e49d7157847966ddd2c007bce170b2c2"
}
```
