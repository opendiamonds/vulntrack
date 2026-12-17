# 開發者程式掃描（Reverse Engineering，focused scan）

- 工作：`261214-ui-style-refresh`（express scope，Depth: Minimal）
- 分支：`unit/ui-style`，commit `82f907411b4e427eee4a90a44aa058ae8c532a2d`
- 掃描日期：2026-12-14
- 只讀原始碼，未執行測試、build 或程式。

## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - `src/web/`（`layout.tsx`、`listQuery.ts`、`routes/list.tsx`、`routes/sync.ts`）
  - `src/app.ts`
  - `src/contracts/`（`app.ts`、`domain.ts`、`github.ts`、`logger.ts`、`notices.ts`、`registry.ts`、`result.ts`、`settings.ts`、`sources.ts`、`sync.ts`、`triage.ts`）
  - `public/`（`style.css`）
- **Skimmed only**:
  - `test/web/`（`app.test.ts`、`security.test.ts`：只為找出斷言 markup／class 的地方）
  - `test/helpers/`、`test/fakes/`（只看檔頭）
  - `src/server.ts`（檔頭）、`src/sources/sourceCatalog.ts`（來源中文名稱）、`src/config.ts`（TODO 一行）
  - 根目錄設定：`package.json`、`tsconfig.json`、`eslint.config.js`、`.prettierrc.json`、`.prettierignore`、`vitest.config.ts`、`.nvmrc`、`.env.example`
  - 目錄層級列出但未讀：`src/db/`、`src/registry/`、`src/sync/`、`src/triage/`、`src/seed/`、`src/github/`、`src/dates.ts`、`src/logger.ts`、`src/settings.ts`、`test/db/`、`test/registry/`、`test/seed/`、`test/sync/`、`test/triage/`、`docs/`
- **Left out**:
  - `node_modules/`（依賴）
  - `data/`（`.gitignore` 忽略的 SQLite 檔與執行期資料）
  - `coverage/`（不存在；`.gitignore` 列出）
  - `.claude/`、`aidlc/`（AI-DLC 自己的安裝與工作區；依 brief 不掃描）
  - `.git/`

### Packages Found
- `vulntrack` — 單一 Node.js 應用（非 monorepo） — TypeScript（ESM） — 本機執行的漏洞管理工具，Hono SSR 網頁

### Build System
- **Type**: npm（無 bundler；`tsx` 直接執行 `src/server.ts`；`tsc --noEmit` 只做型別檢查）
- **Config Files**: `package.json`、`package-lock.json`、`tsconfig.json`（`jsx: react-jsx`、`jsxImportSource: hono/jsx`）、`vitest.config.ts`、`eslint.config.js`、`.prettierrc.json`、`.nvmrc`（24）
- **Build Dependencies**: 無內部 package 依賴；`npm run check` = typecheck → lint → format:check → test

### APIs Discovered
- HTTP（Hono，SSR HTML） — `src/web/routes/` — 2 個路由：`GET /`、`POST /sync`；另有 `GET *` 靜態檔（`public/`）與全域 `onError`

### Frameworks & Libraries
- hono — ^5.0.3 — 路由、`hono/jsx` SSR、`hono/html`、`hono/secure-headers`、`hono/route`
- @hono/node-server — ^2.1.12 — Node 伺服器與 `serveStatic`
- zod — ^4.6.7 — 列表查詢參數驗證（`listQuery.ts`）
- drizzle-orm ^0.45.4、better-sqlite3 ^13.2.0 — 資料層（只出現在 `contracts/app.ts` 型別；未深讀）
- 開發：typescript ^6.0.3、tsx ^4.23.16、vitest ^5.1.2、eslint ^10.17.0 + typescript-eslint ^8.75.0 + eslint-config-prettier、prettier ^3.10.3

### Test Coverage
- **Test Directories**: `test/web`、`test/db`、`test/registry`、`test/seed`、`test/sync`、`test/triage`、`test/helpers`、`test/fakes`
- **Test Frameworks**: Vitest（`app.request()` 測 HTTP）
- **Coverage Config**: absent（無覆蓋率工具）

### Code Quality Indicators
- **Linting**: ESLint flat config（`eslint.config.js`，忽略 `docs/`、`aidlc/`、`.claude/`、`data/`）；Prettier `printWidth: 100`，`.prettierignore` 忽略 `*.md`。**CSS 不在 ESLint 範圍，但 Prettier 會檢查 `public/style.css`**（`npm run format:check`）。
- **CI/CD**: 無（依 team.md，關卡在本機）
- **Documentation**: 每個檔案有繁中檔頭註解並標註需求／契約編號（C14、NFR4.1、BR7.1 等）；根目錄無 README（有 `vision.md`、`docs/`）

### 與 CSS 改版相關的重點記錄

1. **`src/web/layout.tsx` 結構與 class**
   - `renderDocument(page)`：`html` 樣板在前面加 `<!DOCTYPE html>`。
   - `Layout({ title, children })`：`<html lang="zh-Hant">` → `<head>`（`meta charset`、`meta viewport`、`<title>{title}｜VulnTrack</title>`、`<link rel="stylesheet" href="/style.css">`）→ `<body>` → `<header class="site-header">` 內只有一個 `<a href="/" class="site-name">VulnTrack</a>` → `<main>{children}</main>`。
   - **沒有導覽列（`<nav>`）、沒有 footer、沒有跳到主內容連結、沒有 `aria-current`**。檔頭註解寫明「完整樣式與 NoticeBanner 由 U2 補上」。
   - `NoticeArea({ lines })`：無訊息時回 `null`；有訊息時 `<div class="notice" data-testid="notice" role="status">`，每行一個不帶屬性的 `<p>`。**只收字串行，沒有種類（成功／警告／錯誤）資訊**，所以目前 `sync_error`、`no_token` 與「同步完成」外觀相同。
   - `renderErrorPage()`：`Layout title="發生錯誤"` + `<h1>` + 回列表連結。
2. **`src/web/routes/list.tsx` 表格與表單**
   - `<div class="page-heading">`：`<h1>漏洞列表</h1>` + `<form method="post" action="/sync">` 內 `<button type="submit" class="button-primary" data-testid="sync-button">同步 GitHub</button>`。
   - `<NoticeArea lines={noticeMessages(query.notice)} />`。
   - 空資料：`<p class="empty-state">目前沒有漏洞</p>`。
   - 表格：`<table class="vuln-table">`，`<thead>` 8 個 `<th scope="col">`（優先級、標題、受影響系統、嚴重度、狀態、修補期限、來源、處理人），`<tbody>` 每列 `<tr data-testid="vuln-row">`。沒有 `<caption>`、沒有外層捲動容器、沒有欄位 class。
   - 標題欄：`<a href="/vulns/{id}" title={完整標題}>{截斷後標題}</a>`（80 字，`…`；`/vulns/:id` 尚未實作，由 U3 補上）。空值顯示 `—`。
3. **優先級標籤 markup**
   - 已分級：`<span class="priority priority-p1|p2|p3|p4">P1…P4</span>`（class 由 `vuln.priority.toLowerCase()` 組出）。
   - 待分級：`<span class="priority priority-untriaged">待分級</span>`。
   - 顏色只套在文字與 `currentcolor` 外框，沒有背景色；待分級為虛線框、灰字、一般字重。
4. **`public/style.css` 現有選擇器與變數**（共 149 行）
   - 變數（`:root`）：`--color-text`、`--color-muted`、`--color-border`、`--color-surface`、`--color-primary`、`--color-primary-hover`、`--color-notice-bg`、`--color-notice-border`、`--color-p1`～`--color-p4`。
   - 選擇器：`*`、`body`（系統字型堆疊含 Noto Sans TC／PingFang TC／Microsoft JhengHei）、`.site-header`、`.site-name`、`main`、`.page-heading`、`.page-heading h1`、`.button-primary`（`:hover`、`:focus-visible`）、`.notice`、`.notice p`、`.empty-state`、`.vuln-table`、`.vuln-table th, .vuln-table td`、`.vuln-table th`、`.priority`、`.priority-p1`～`.priority-p4`、`.priority-untriaged`。
   - 沒有 media query、沒有深色模式、沒有 `@font-face`／`@import`。
5. **CSP（`src/app.ts`）**：`default-src 'self'`、`script-src 'none'`、`style-src 'self'`、`img-src 'self'`、`form-action 'self'`、`frame-ancestors 'none'`、`base-uri 'none'`、`object-src 'none'`。因此：不能用 inline `style` 屬性或 `<style>`、不能載外部字型或外部 CSS、不能用 JavaScript（含任何互動式導覽，例如漢堡選單需純 CSS 或不做）、圖片（含 logo）只能放在 `public/` 由同源提供；CSS 中 `url()` 的 data: 圖也會被 `img-src 'self'` 擋下。`test/web/security.test.ts` 逐條斷言這些指令。
6. **無障礙現有做法**：`lang="zh-Hant"`、`meta viewport`、`<th scope="col">`、`role="status"` 的訊息區、`button-primary:focus-visible` 3px 外框、截斷標題以 `title` 屬性提供全文、優先級以文字呈現（不只靠顏色）。缺：跳到主內容連結、一般連結的 focus 樣式、`<caption>`、`aria-current`。
7. **會被改版影響的測試斷言**（`test/web/app.test.ts`）
   - 第 32 行：HTML 必須以 `<!DOCTYPE html><html lang="zh-Hant">` 開頭 → `<html>` 不能加其他屬性在 `lang` 前，也不能在前面插入內容。
   - 第 19 行：以 `data-testid="vuln-row"` 數列數；第 34 行：`data-testid="sync-button"`。
   - 第 23 行：`noticeBlock` 用 `<div[^>]*data-testid="notice"[^>]*>([\s\S]*?)<\/div>` 取到**第一個** `</div>` → 訊息區內**不能再巢狀 `<div>`**，且根元素要維持 `<div>`。
   - 第 77 行：`block.split("<p>").length === 3` → 訊息行要維持**不帶屬性的 `<p>`**（加 class 會讓斷言失敗）。
   - 第 117 行：`>${"長".repeat(80)}…</a>` → 標題文字要直接是 `<a>` 的內容，中間不能包 `<span>`。
   - 第 33、44～47、144～146 行：中文文字（「漏洞列表」「待分級」「Dependabot」「處理中」）與列順序。
   - 第 120～125 行：`GET /style.css` 回 200 且 `text/css`。
   - `security.test.ts`：CSP 與安全標頭；改 CSP 會讓測試失敗。

### Technical Debt Signals
- `NoticeArea` 只接受字串，沒有訊息種類 → 錯誤與成功同色（`src/web/layout.tsx:35`）。
- `list.tsx` 連到尚未存在的 `/vulns/{id}`（U3 前會 404）。
- `style.css` 的 `--color-notice-border` 同時被當成按鈕 focus 外框色（語意混用，`public/style.css:79`）。
- 表格沒有窄螢幕處理（8 欄，無 `overflow-x` 容器）。
- `src/config.ts:10` 有 `TODO(Issue #23)`（不在本工作範圍）。
- 無 TODO／FIXME／eslint-disable 於深讀範圍內。

## Handoff Summary
- **Intent-relevant finding**: 版面全部集中在 `src/web/layout.tsx`（`Layout`、`NoticeArea`）與 `src/web/routes/list.tsx`，樣式全部在單一 `public/style.css`（13 個 CSS 變數、約 20 個選擇器，無 media query）。目前 header 只有站名（`layout.tsx:23-27`），沒有導覽列；訊息區沒有種類（`layout.tsx:35-44`）；優先級標籤以 `priority priority-<p1..p4|untriaged>` class 呈現（`list.tsx:28-32`）。改色彩／間距可只改 CSS；加導覽列、訊息種類需改 TSX 與 `contracts/notices.ts`。
- **Risks / follow-up**:
  - CSP `style-src 'self'`／`img-src 'self'`／`script-src 'none'`（`src/app.ts:22-40`）：不可 inline style、外部字型（含玉山銀行網站使用的網路字型）、外部圖檔、JS 互動；logo 需放 `public/` 自有素材，且不可使用玉山銀行商標或圖檔（`project.md` Forbidden：repo 只放本專案虛構內容）。
  - 改 markup 時須守住 `test/web/app.test.ts` 第 23、32、77、117 行的結構假設（見上方第 7 點），否則要一併更新測試。
  - 優先級顏色改版需維持文字對比（WCAG AA 4.5:1）並保留文字標示，不只靠顏色。
  - `public/style.css` 受 Prettier 檢查，提交前要 `npm run format:check`。
