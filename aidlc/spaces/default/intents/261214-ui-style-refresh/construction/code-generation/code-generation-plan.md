# 程式計畫：共同版面與樣式改版

## Summary

- Builds: 玉山風格的共同版面（頁首、導覽列、跳到主要內容）、三種訊息區外觀、表格捲動容器，以及重寫的 `public/style.css`
- Touches: `public/style.css`、`src/web/layout.tsx`、`src/web/routes/list.tsx`、新增 `test/web/layout.test.ts`
- Tests: 新增 7 個 `app.request()` 測試；既有 69 個測試不修改，維持全綠

## 依據

- 需求：`inception/requirements-analysis/requirements.md`（FR1～FR8、NFR1～NFR6）
- 程式知識庫：`aidlc/spaces/default/codekb/vulntrack/`，以及掃描 handoff `inception/reverse-engineering/developer-scan.md`
- Testing Contract：test-after，Minimal。每完成一層就寫並執行該層的測試。

## 守住的既有結構（NFR3）

- 頁面以 `<!DOCTYPE html><html lang="zh-Hant">` 開頭。`<html>` 不加其他屬性，前面也不插入內容。
- 訊息區根元素是 `<div ... data-testid="notice" ...>`，裡面不巢狀 `<div>`；每行是不帶屬性的 `<p>`。
- 標題文字直接放在 `<a>` 裡。
- 既有的 `data-testid`（`vuln-row`、`sync-button`、`notice`）不變。
- 優先級的 class 名稱不變（FR7.3）。
- CSP、`src/app.ts`、`src/contracts/` 都不改（NFR2、FR5.2）。

## 步驟

- [x] **Step 1 確認測試指令**
  - 確認 `npx vitest run test/web` 在改動前全綠，並記錄在 `unit-test-instructions.md`。
- [x] **Step 2 共同版面：`src/web/layout.tsx`**（FR2.1、FR2.2、FR2.3、FR3.1、FR8.1）
  - 頁首：
    - 第一個元素是 `<a href="#main" class="skip-link">跳到主要內容</a>`。
    - 接著是 `<header class="site-header">`，內含 `<div class="site-header-inner">`。header 不是訊息區，不受「訊息區內不能巢狀 `<div>`」的限制。
    - `site-header-inner` 裡放文字字標 `<a href="/" class="site-name">VulnTrack</a>`。
    - 字標旁是 `<nav class="site-nav" aria-label="主要導覽">`，內有 `<ul>`，目前只有一個 `<li><a href="/">漏洞列表</a></li>`。
  - `Layout` 新增選填 prop `current?: "list"`。等於 `"list"` 時，該連結加 `aria-current="page"`。
  - 主體：`<main id="main" class="site-main">`。內容放在 `<div class="container">` 裡，置中，最大寬約 1200px。
  - 錯誤頁：`renderErrorPage` 沿用 Layout，不傳 `current`。
- [x] **Step 3 訊息區種類：`src/web/layout.tsx`、`src/web/routes/list.tsx`**（FR5.1～FR5.4）
  - `NoticeArea` 新增 prop `tone: "success" | "warning" | "error"`，預設 `"success"`。
    - 根元素：`<div class={`notice notice-${tone}`} data-testid="notice" role={tone === "error" ? "alert" : "status"}>`。
    - 每行維持 `<p>{line}</p>`。
  - `list.tsx` 新增純函式 `noticeTone(code: NoticeCode | undefined)`，依需求對應：
    - `sync` → success。
    - `no_token` → warning。
    - `sync_error` → error。
    - 其他 → success。訊息為空時本來就不顯示。
  - 不修改 `src/contracts/notices.ts`。
- [x] **Step 4 表格與空狀態：`src/web/routes/list.tsx`**（FR3.2、FR6.3、FR6.4）
  - `<table class="vuln-table">` 外面包 `<div class="card table-scroll">`，表格和容器之間不放其他 `<div>`。
  - 空資料改成 `<div class="card"><p class="empty-state">目前沒有漏洞</p></div>`。
  - 頁面標題區 `.page-heading` 的 markup 不變。
  - `Layout` 傳入 `current="list"`。
- [x] **Step 5 撰寫並執行版面與路由測試：新增 `test/web/layout.test.ts`**（NFR6）
  - 用既有的 `test/helpers/createTestApp.ts` 組 app，走 `app.request()`。
  - 測試案例：
    1. `GET /` 含 `aria-label="主要導覽"` 的 `<nav>`，且「漏洞列表」連結帶 `aria-current="page"`（FR2.2）。
    2. `GET /` 含 `href="#main"` 的跳到主要內容連結，以及 `<main id="main"`（FR2.3）。
    3. `GET /?notice=sync&added=1&fixed=0` 的訊息區 class 含 `notice-success`，且 `role="status"`（FR5.3）。
    4. `GET /?notice=no_token` 的訊息區 class 含 `notice-warning`（FR5.3）。
    5. `GET /?notice=sync_error&reason=401` 的訊息區 class 含 `notice-error`，且 `role="alert"`（FR5.3）。
    6. 有資料時，`vuln-table` 包在 `table-scroll` 容器中（FR6.3）。
    7. `GET /style.css` 不含 `@import`、`@font-face` 或 `url(http`（FR1.2、NFR2）。
  - 執行 `npx vitest run test/web`。新舊測試都要全綠。
- [x] **Step 6 重寫樣式：`public/style.css`**（FR1、FR2.1、FR3、FR4、FR5.1、FR5.4、FR6.1、FR6.2、FR7、NFR1、NFR4）
  - `:root` 色彩變數。全檔只在 `:root` 寫色碼：
    - 主色 `--color-brand: #00a19b`：只用在色條、底線、邊框。
    - 主色深色 `--color-brand-strong: #00735a`：用在文字與連結，對白底約 5.9:1。
    - 行動色 `--color-action: #ef7800`，深色 `--color-action-strong: #b35f00`。按鈕文字的對比要達 4.5:1，所以按鈕底色用深色，hover 再加深。
    - `--color-bg: #f4f8fa`、`--color-surface: #ffffff`、`--color-text`、`--color-muted`、`--color-border`。
    - 訊息三色（success、warning、error 的底色、邊色、文字色）。
    - P1～P4 實心標籤的底色與文字色，各組對比至少 4.5:1。
    - 焦點外框色。
  - 字型堆疊（FR1.2）：`"Noto Sans TC", "Microsoft JhengHei", "PingFang TC", system-ui, sans-serif`。
  - 版面：
    - `.skip-link`：平常移到畫面外，`:focus` 時顯示在左上角。
    - `.site-header`：白底，下緣 3px 主色線。
    - `.site-header-inner`、`.container`：最大寬 1200px，置中。
    - `.site-nav`：橫排；連結可點區域至少 24×24px；`[aria-current="page"]` 加 3px 主色底線。
  - 主體：`body` 淺灰底；`.card` 白底，1px 邊框，4px 圓角，淺陰影；`.page-heading` 加上下間距。
  - 按鈕（FR4.1）：`.button-primary` 用 `--color-action-strong` 底色、白字、粗體、4px 圓角；`:hover` 加深；`:focus-visible` 3px 外框，外框色與底色不同。
  - 訊息（FR5.1、FR5.4）：`.notice` 共用間距與圓角，左側 5px 色條；`.notice-success`、`.notice-warning`、`.notice-error` 各自上色。
  - 表格（FR6.1、FR6.2）：
    - `.table-scroll` 設 `overflow-x: auto`。
    - 表頭淺灰底、粗體。
    - 列分隔線；`tbody tr:hover` 淡色底。
    - 標題連結用主色深色，`:hover` 與 `:focus-visible` 加底線；一般連結也有 `:focus-visible` 外框。
  - 優先級（FR7.1、FR7.2）：
    - `.priority`：實心底、4px 圓角、粗體。
    - `.priority-p1`～`.priority-p4`：各自的底色與文字色。
    - `.priority-untriaged`：虛線框、灰字、透明底。
  - 窄螢幕（NFR4）：`@media (max-width: 640px)` 時，頁首與 `.page-heading` 改為上下排列，左右留白縮小。
- [x] **Step 7 執行全部檢查**（NFR3、NFR5）
  - `npx prettier --write public/style.css src/web test/web/layout.test.ts`
  - `npm run check`：型別、ESLint、Prettier、Vitest 全部通過。
- [x] **Step 8 文件與追溯**
  - 更新 `layout.tsx` 與 `list.tsx` 的檔頭註解，標註需求編號。
  - 寫 `code-summary.md` 與 `traceability.json`。

- [x] **Step 9 相對網址：`src/web/paths.ts`（新增）、`src/web/layout.tsx`、`src/web/routes/list.tsx`、`src/app.ts`（只改一行）**（FR9.1）
  - 新增純函式 `rootPrefix(requestPath: string): string`：依路徑層數回傳 `./`（`/`、`/sync`）或 `../` 重複（`/vulns/1` → `../`，`/a/b/c` → `../../`）。結尾的 `/` 視為多一層（`/vulns/` → `../`）。
  - `Layout` 新增必填 prop `requestPath: string`，用 `rootPrefix` 產生樣式表、字標、導覽連結的網址。
  - `list.tsx`：傳入 `c.req.path`；標題連結改成 `${prefix}vulns/${id}`，同步表單 `action` 改成 `${prefix}sync`。
  - `renderErrorPage(requestPath = "/")`；`src/app.ts` 的 `onError` 改傳 `c.req.path`。只改這一個呼叫，CSP 與其他設定不動（NFR2）。
  - 伺服器重導（`Location: /?notice=…`）不改，既有測試不修改（NFR3）。
  - 測試：新增 `test/web/paths.test.ts`（`rootPrefix` 四種路徑），並在 `test/web/layout.test.ts` 加案例：
    - `GET /` 不含 `href="/`、`action="/`、`src="/`，且有 `href="./style.css"` 與 `action="./sync"`。
    - `renderErrorPage("/vulns/1")` 的輸出含 `href="../style.css"` 與 `href="../"`。
    - 既有第 1 案例的 `href="/"` 斷言改成 `href="./"`（這是本工作新增的測試，不是既有測試）。
  - 執行 `npm run check`，全部通過。

## 需求對應

| 需求 | 步驟 |
|---|---|
| FR1.1、FR1.2 | Step 6；Step 5 第 7 案例 |
| FR2.1 | Step 2、Step 6 |
| FR2.2 | Step 2；Step 5 第 1 案例 |
| FR2.3 | Step 2；Step 5 第 2 案例 |
| FR3.1、FR3.2 | Step 2、Step 4、Step 6 |
| FR4.1 | Step 6 |
| FR5.1、FR5.4 | Step 6 |
| FR5.2、FR5.3 | Step 3；Step 5 第 3～5 案例 |
| FR6.1、FR6.2 | Step 6 |
| FR6.3 | Step 4；Step 5 第 6 案例 |
| FR6.4 | Step 4、Step 6 |
| FR7.1、FR7.2、FR7.3 | Step 6（class 名稱不變） |
| FR8.1 | Step 2 |
| NFR1、NFR4 | Step 6；由 PO 在瀏覽器中確認 |
| NFR2 | 不改 `src/app.ts`；`security.test.ts` 與 Step 5 第 7 案例 |
| NFR3、NFR5 | Step 7 |
| NFR6 | Step 5 |
| FR9.1 | Step 9 |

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
