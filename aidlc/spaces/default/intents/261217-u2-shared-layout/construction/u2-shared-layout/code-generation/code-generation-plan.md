# U2 `u2-shared-layout` 程式碼生成計畫

## Summary

- Builds: 共同版面元件 `SiteNav`、`PriorityBadge`、`Button`，`NoticeArea` 的標題與螢幕閱讀器前綴，按鈕次要／停用樣式、焦點外框擴大、斷點改為 767px／1024px
- Touches: `src/web/components.tsx`（新）、`src/web/layout.tsx`、`src/web/routes/list.tsx`、`public/style.css`、`test/web/components.test.ts`（新）、`test/web/styles.test.ts`（新）
- Tests: 約 14 個 Vitest 單元測試（元件直接渲染與 `app.request()`），既有測試保持全綠

> 依據：`functional-design/functional-spec.md`（R1～R6）、`frontend-components.md`、`nfr-requirements/`（NFR1.13、NFR1.14、NFR2.5、NFR2.6、NFR3.5、NFR4.11～4.13、NFR8.4～8.10、NFR10.7～10.9）、`nfr-design/security-design.md`、`performance-design.md`、`logical-components.md`，以及三輪審查的 Minor。
> 實作的故事：無（U2 只實作共同版面，見 `unit-of-work-story-map.md`）。每步對應到需求編號。
> Testing Contract：test-after——每完成一層就寫並執行該層的測試，全部通過才進下一層。
> 分支：`unit/u2-shared-layout`（已在此分支，基於 `main`）。沒有資料模型變更，因此沒有 `## Assumptions` 與 `Adds:`。

## 測試執行環境（Step 0）

- [x] **Step 0**：確認測試指令可執行：`npx vitest run test/web/layout.test.ts test/web/app.test.ts` 全綠（既有 Vitest 設定，不改 `vitest.config.ts`）。

## 第一層：元件（`src/web/components.tsx`）

- [x] **Step 1**：新增 `src/web/components.tsx`（檔頭註解標 NFR2.5、NFR4.11、NFR8.4、NFR8.9）：
  - `export type NavItem = "list" | "overview" | "scans" | "new"`（R1、Q1 = A）。
  - `SiteNav({ current, prefix })`：導覽陣列只有 `{ item: "list", path: "", label: "漏洞列表" }`；輸出 `<nav class="site-nav" aria-label="主要導覽"><ul><li><a href={prefix + path} aria-current=…>`，屬性順序 `href` 在 `aria-current` 前（既有 `layout.test.ts` 的比對）。
  - `PriorityBadge({ priority })`：`Priority | null`；P1～P4 輸出 `<span class="priority priority-p1"><span class="visually-hidden">優先級 </span>P1</span>`，null 輸出 `<span class="priority priority-untriaged">待分級</span>`（R3）。
  - `Button({ variant = "primary", disabled, describedBy, testId, name, value, form, children })`：一律 `type="submit"`；class `button-primary`／`button-secondary`；`aria-describedby`、`data-testid` 只在有值時輸出（R4、NFR2.6）。
  - 只匯入 `hono/jsx` 的 `Child` 型別與 `../contracts/domain` 的 `Priority` 型別（NFR10.7）；不用 `any`、不用 `raw`、不寫 `style=`。
- [x] **Step 2**：新增 `test/web/components.test.ts`（以 Hono JSX 渲染成字串）並執行 `npx vitest run test/web/components.test.ts`：
  1. `SiteNav current="list" prefix="./"`：漏洞列表 `href="./"` 且 `aria-current="page"`；只有一個 `<li>`（R1）。
  2. `SiteNav prefix="../"`（不帶 current）：`href="../"`、沒有 `aria-current`（NFR4.13）。
  3. `PriorityBadge priority="P1"`：含 `priority-p1` 與 `<span class="visually-hidden">優先級 </span>`（NFR8.4）。
  4. `PriorityBadge priority={null}`：`priority-untriaged`、「待分級」、沒有 `visually-hidden`（R3）。
  5. `Button` 預設：`type="submit"`、`class="button-primary"`、沒有 `disabled`。
  6. `Button variant="secondary" disabled describedBy="why" testId="t"`：`button-secondary`、`disabled`、`aria-describedby="why"`、`data-testid="t"`（NFR8.9）。
  7. 四個元件的輸出都不含 `style=` 與 `<script`（NFR4.12）。

## 第二層：版面（`src/web/layout.tsx`）

- [x] **Step 3**：修改 `src/web/layout.tsx`：
  - 移除本地 `NavItem` 定義，改為 `import { SiteNav, type NavItem } from "./components"` 並 `export type { NavItem } from "./components"`（審查：isolatedModules 寫法；依賴方向只有 layout → components）。
  - `Layout` 的導覽改成 `<SiteNav current={current} prefix={prefix} />`；其餘結構不變。
  - `NoticeArea` 新增可選 `title?: string`；根元素第一個子節點為 `<span class="visually-hidden">{noticePrefix[tone]}</span>`（`const noticePrefix: Record<NoticeTone, string> = { success: "成功：", warning: "提醒：", error: "錯誤：" }`）；有 `title` 時接著 `<p class="notice-title"><strong>{title}</strong></p>`；訊息行仍為不帶屬性的 `<p>`（R2、NFR8.8）。
  - 更新檔頭註解加上 U2 的需求編號。
- [x] **Step 4**：在 `test/web/components.test.ts` 加 `NoticeArea` 測試並執行 `npx vitest run test/web/components.test.ts test/web/layout.test.ts test/web/app.test.ts`：
  8. 三種 tone 各自的前綴「成功：」「提醒：」「錯誤：」與 `role`（status／status／alert）。
  9. 有 `title` 時第一個 `<p>` 為 `notice-title` 且含 `<strong>`；訊息行在其後。
  10. `lines=[]` 時輸出空字串。
  11. `lines=["<script>x</script>"]`、`title="<b>t</b>"` → 輸出含 `&lt;script&gt;`、`&lt;b&gt;`，不含 `<script>`（NFR4.11）。

## 第三層：列表頁（`src/web/routes/list.tsx`）

- [x] **Step 5**：列表頁每列改用 `<PriorityBadge priority={vuln.priority} />`；同步按鈕改用 `<Button testId="sync-button">同步 GitHub</Button>`（class、文字、`data-testid` 不變；R4.5、NFR10.9）。
- [x] **Step 6**：在 `test/web/components.test.ts` 加 `app.request("/")` 測試並執行 `npx vitest run test/web/components.test.ts test/web/app.test.ts test/web/layout.test.ts test/web/security.test.ts`：
  12. 列表頁的 P 級標籤含 `優先級 ` 螢幕閱讀器文字；HTML 中 `rel="stylesheet"` 只出現一次、不含 `<script`（NFR10.8）。

## 第四層：樣式表（`public/style.css`）

- [x] **Step 7**：修改 `public/style.css`（色碼只寫在 `:root`，審查 Minor 1）：
  - `:root` 新增 `--color-disabled-bg: #e3e8eb`、`--color-disabled-text: #4a555c`、`--color-disabled-border: #8a969d`。
  - 新增 `.visually-hidden`（`security-design.md` §5.1）與 `.notice-title { margin: 0 0 0.25rem; }`。
  - 焦點選擇器擴大為 `a, button, input, select, textarea, summary` 的 `:focus-visible`（§5.2）。
  - `.button-primary` 的 hover 改為 `.button-primary:hover:not(:disabled)`；新增 `.button-secondary`（含 `display: inline-flex`、`min-height: 44px`、`text-decoration: none`）與 `.button-secondary:hover:not(:disabled)`；新增 `.button-primary:disabled, .button-secondary:disabled`（變數色、`cursor: not-allowed`）。
  - 刪除 `@media (max-width: 640px)`，原規則移到 `@media (max-width: 767px)`，並加 `.button-primary, .button-secondary { width: 100%; }`。
  - 新增 `@media (max-width: 1024px)`：`.page-heading { flex-wrap: wrap; gap: 1rem; }`，讓標題與動作在平板寬度可換行（審查 Minor 3：規則要有實際效果）；列表欄位規則留給 U4。
  - 不出現 `outline: none`／`outline: 0`。
- [x] **Step 8**：新增 `test/web/styles.test.ts`（以 `app.request("/style.css")` 取得內容）並執行 `npx vitest run test/web/styles.test.ts`：
  13. 不含 `max-width: 640px`、`outline: none`、`outline: 0`；`@media (max-width: 767px)` 與 `@media (max-width: 1024px)` 各出現一次；含 `input:focus-visible`、`select:focus-visible`、`textarea:focus-visible`、`summary:focus-visible`、`.visually-hidden`、`.button-secondary`（NFR1.14、NFR8.6）。
  14. 以選擇器為單位檢查（審查 Minor 5）：取 767px 區塊起點之後、下一個 `@media` 之前的文字，含 `.button-secondary {` 或 `.button-secondary,` 與 `width: 100%`；`.button-primary {` 與 `.button-secondary {` 的規則內各含 `min-height: 44px`（NFR8.7）。

## 收尾

- [x] **Step 9**：執行 `npm run check`（型別、ESLint、Prettier、全部測試），修到全綠。
- [x] **Step 10**：寫 `code-summary.md`（改了哪些檔、與 U3 的 `.visually-hidden` 衝突處理、`interaction-spec.md` §11 40px／2px 待 PO 決定是否更新、PO 人工確認步驟：375／800／1280px 與 Tab 走一遍）、`traceability.json`、`source-manifest.json`。

## 需求對應

| Step | 需求 |
|------|------|
| 1、2 | R1、R3、R4、NFR2.5、NFR2.6、NFR4.12、NFR4.13、NFR8.4、NFR8.9、NFR10.7 |
| 3、4 | R2、NFR4.11、NFR8.4、NFR8.8 |
| 5、6 | R4.5、NFR10.8、NFR10.9 |
| 7、8 | R5、R6、NFR1.14、NFR8.5、NFR8.6、NFR8.7 |
| 9 | NFR1.13、NFR2（`npm run check`） |
| 10 | 文件與 PO 人工確認（NFR8.5、NFR8.6） |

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
