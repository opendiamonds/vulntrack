# Team-Level Rules

> This team's affirmed practices and corrections. Loaded after `org.md` as
> strict-additive guidance.
> Populated by the practices-discovery affirmation gate. Edit at the gate,
> not directly.

## Way of Working

- 我們以 `main` 為唯一主幹，採短生命週期分支開發（trunk-based，形狀接近 GitHub Flow）：不設 `develop`、`release/*` 等長期分支。
- 每個 Bolt（每項任務）從最新的 `main` 開一條短分支，命名 `unit/<slug>`；完成後 push 到 GitHub，開一個 Pull Request，PR 說明寫 `Closes #<Issue 編號>`，在 GitHub 上以 squash 合併，`main` 上每個 Bolt 對應一個提交（以 Bolt 的 slug 命名），合併後把本機 `main` 拉回最新。
- 每個 PR 一律以 squash 合併，文件 PR 也一樣；不使用一般 merge commit（Q2）。
- `main` 只透過 GitHub 私有 repo 上的 Pull Request 合併，不直接 push。直接 push 到 `main` 視為誤操作，另開 PR 把它改回來（例如 `78c898f`）；建議在 GitHub 上為 `main` 開啟分支保護，讓這條規則由平台把守（Q1）。
- 依賴別人尚未合併的分支時，PR 的 base 先設成那條分支（堆疊 PR），等它合併進 `main` 後再把 base 改回 `main`（Q3）。
- 每個 PR 至少一位組員審查；有測試的 PR 由 QA（D.C）審查（`docs/team-plan.md`、`docs/team-roles.md`）。
- 開 PR 前，我們在本機確認 `npm test` 全綠、`npx tsc --noEmit` 無型別錯誤（範圍含 `scripts/`），並已跑過 Prettier 與 ESLint（`npm run check` 一次串起四項）。這些都通過後即可合併，PR 不需要等待任何外部自動審查。
- AWS Security Agent 是用來測試各個應用系統漏洞的工具，它找到的漏洞是 VulnTrack 要管理的來源之一；它不是本專案 PR 的合併關卡，本專案的 PR 合併不必等它審查。
- 每位成員都可以在自己的 feature 分支上開獨立的 AI-DLC 工作（intent）並執行 `/aidlc`，只改自己那份工作的紀錄資料夾；主線那份工作（`261214-vulntrack-build`）仍由彥志推進，其他人不改它（Q4）。
- 共用的 AI-DLC 檔案（`aidlc/spaces/default/memory/`、`aidlc/spaces/default/codekb/`、`intents.json`）要先告知團隊再改；`intents.json` 合併衝突時保留雙方的列（Q4）。
- `docs/team-roles.md` 與根目錄 `CLAUDE.md` 以上述每人一份 intent 的規則為準，由 PO 開 PR 更新（Q4）。
- 分支命名：每項任務一條 `unit/<slug>` 分支（例如 `unit/skeleton`、`unit/priority-rules`、`unit/github-sync`），一個 PR。Construction 直接在這條 `unit/<slug>` 分支上寫程式；AI-DLC 不為我們的工作另建 `bolt-<id8>_<slug>` 分支或 worktree（第二輪 Q3、`docs/team-plan.md` §4）。
- 使用者要求的提交，一律落在當下所在的分支；只有使用者要求，或依上述 Bolt 流程時，才另開分支。
- AI-DLC 紀錄：每個人可以在自己的分支上建立自己的 AI-DLC 工作紀錄（intent），並隨自己的 PR 提交。這取代先前「只有彥志在主線上執行 `/aidlc`，其他人不修改 `aidlc/` 下的檔案」的約定（第二輪 Q1）。
- 檔案範圍：每個人只改自己負責的檔案（第二輪 Q8、`docs/team-roles.md`）：
  - 彥志：`package.json`、`src/server.ts`、`src/db/`、`src/views/layout.tsx`、`public/style.css`、列表與詳細頁路由。
  - 彥煒：`src/domain/`、`src/routes/vulns.ts`、表單與總覽的 `src/views/`。
  - 金泓：`src/github/`、`src/sync/`、`src/securityAgent/`、`src/config.ts`。
  - D.C：只寫測試與 `test/fixtures/` 的測試資料，不寫 `src/` 的產品程式碼。
- 改共用的 `Vuln` 型別或 `GitHubClient` 介面前，先和彥志、金泓協調（第二輪 Q8、`docs/team-roles.md`）。
- **Integration branch**: main
- **Changes reach main**: by pull request

## Walking Skeleton

- 本專案一律先做一條從頭走到尾的最薄端到端切片（skeleton on），人確認後才做其他功能。
- 切片內容：`npm run dev` 啟動 Hono 伺服器 → 開 `http://127.0.0.1:3000` 看到一頁繁體中文的漏洞列表，顯示 SQLite 的種子資料 → 按「同步 GitHub」，經由注入的假 GitHub client 匯入一筆「待分級」漏洞並出現在列表中；同時至少有一個走過 `app.request()` 的測試。
- 驗證指令：`npm test && npx tsc --noEmit`，再由人（PO）開啟頁面確認畫面與同步結果。
- 驗證通過並經人核准骨架檢查點後，才進行後續 Unit。
- 骨架由彥志在主線工作中負責；本工作（AWS Security Agent 掃描）不另做骨架，而是接在主線骨架之上：純領域模組（`src/securityAgent/`）可先做並以假 cloner／runner／workspace 測試，HTTP 路由、Drizzle store 與畫面等在骨架合併進 `main` 並經 PO 核准骨架檢查點後才接上；在那之前本分支的 PR 以堆疊 PR 方式開在上游分支上（Q3）。

## Testing Posture

- **Methodology**: test-after
- **Methodology evidence**: `team.md` 已確認 test-after（主線實務訪談 Q7）；本分支的提交中測試與實作同一個提交加入（例如 `43f4c23`），`test/securityAgent/` 一檔對一模組，與「每完成一層就寫並執行該層測試」一致，未見先寫測試的跡象；本次訪談未改變方法，人確認其餘做法沿用 `team.md`。Dev 2（分級與狀態規則）第二輪 Q6 人再次選 A，維持 test-after；Issue #6 要求的表格式測試同樣在規則實作完成後撰寫。
- **Ordering**: 每完成一個可測試的程式層（例如優先級與逾期規則、狀態流程、同步服務、網址驗證、報告解析、finding 對應與去重、掃描流程、匯入、adapter、HTTP 路由），就立即為該層撰寫並執行測試，全部通過後才進到下一層。
- 覆蓋率：不設行覆蓋率門檻（專案也未安裝覆蓋率工具）；以 `vision.md` §5 必測清單為最低要求（四個優先級各至少一例、逾期邊界、P1 不可接受風險、同步去重、Issue 不重開、PR 關閉回寫、無 token 與 API 錯誤處理、404）；掃描功能另需涵蓋白名單、去重、掃描失敗只留紀錄、逾時，以及每一種失敗分類；既有測試一律保持全綠。
- 測試框架：Vitest，以 `npm test` 執行；HTTP 以 Hono 的 `app.request()` 測試。
- 測試隔離：一律使用假的 GitHub client 與假的 cloner／runner／workspace，不呼叫真正的 GitHub、git、Claude Code 或 AWS；每個測試使用獨立的記憶體 SQLite（或記憶體 store）；「今天」、ID、逾時可注入，讓結果可重現；需要檔案系統時用暫存目錄。
- 需要真實外部程式的驗證（`scripts/scan-once.ts`）只作開發時的手動檢查，不放進 `npm test`；但 `scripts/` 納入型別檢查：把 `scripts` 加進 `tsconfig.json` 的 `include`，讓 `npx tsc --noEmit` 也檢查它（Q5）。
- 品質關卡：開 PR 前在本機執行 `npm test`（全綠）與 `npx tsc --noEmit`（無錯誤）；本專案不建 CI，關卡在本機把守。
- 範圍與策略：scope 為 `workshop`、Test Strategy 為 Minimal；兩者都不降低上述必測清單的要求。

## Guard Policy

<!-- Affirmed by the team. Mode: strict, relaxed, or off. Strict here holds for every intent, whatever one person asks in chat; relaxed or off here applies to every intent whose policy came from its scope, unless project.md or the person sets another; changing this line changes it. A section under the retired Change Control heading, written by an earlier release, is still read. -->

## Deployment

- 我們不部署：本專案只在本機執行，不上線、不部署到雲端、不使用 Docker、不建立 CI/CD。這取代 `org.md`「合併即部署到 staging、production 需人工核准」的預設。
- 執行方式：`npm install` 之後 `npm run dev`，服務位於 `http://127.0.0.1:3000`。
- 「發佈」等同於 PR 以 squash 合併進 `main`；驗收是在本機走完 `vision.md` §5 的端到端情境。
- AWS Security Agent 自動掃描是實驗功能，以 `.env` 的 `SECURITY_AGENT_ENABLED` 控制，預設 `false`；關閉時「上傳報告」仍可用，作為備案。啟用需要本機已安裝 git、Claude Code CLI、`aws-agents-for-devsecops` plugin 與 AWS 認證，並設定 `SECURITY_AGENT_SPACE_ID`、`SECURITY_AGENT_PLUGIN_DIR`、`SECURITY_AGENT_ALLOWED_OWNERS`。
- 回復方式：在 GitHub 上 revert 該 PR 後把本機 `main` 拉回最新；或刪除 `data/app.db` 後重新啟動，讓程式重建表格與種子資料；掃描暫存資料在 `data/scans/`（已列入 `.gitignore`），可直接刪除；把 `SECURITY_AGENT_ENABLED` 設回 `false` 即停用自動掃描。誤直接 push 到 `main` 的提交，同樣以另開 PR 改回的方式回復（Q1）。

## Code Style

- 格式化與 lint：Prettier（`.prettierrc.json`，`printWidth: 100`）負責格式；ESLint flat config 搭配 typescript-eslint 與 eslint-config-prettier 負責 lint，開啟 `@typescript-eslint/no-explicit-any` 與 `@typescript-eslint/no-unused-vars`（底線開頭的參數例外）；兩者在開 PR 前必跑，有錯誤就不開 PR。
- 語言與編譯：TypeScript `strict: true`（另開 `noUncheckedIndexedAccess`、`noImplicitOverride`、`noFallthroughCasesInSwitch`），ESM，相對匯入帶 `.js` 副檔名；型別檢查範圍包含 `src`、`test`、`scripts` 與 `*.config.ts`（Q5）；Node.js 24 LTS 寫在 `.nvmrc`，只用 npm。
- 命名：程式識別字用英文 camelCase，型別與類別用 PascalCase；使用者看得到的文字一律繁體中文。
- 錯誤處理：以結果型別（`{ ok: true, ... } | { ok: false, error }`）取代例外，錯誤代碼與繁中畫面訊息分開；整合邊界（子程序、檔案系統）的錯誤轉成明確的失敗分類，不靜默吞掉（刻意忽略的清理錯誤要看得出來）。
- 外部依賴以介面（port）注入，具體實作放在 adapter，讓測試可換成假的實作。
- 檔頭註解標註對應的需求編號（FR／AC／A17）。
- 型別與資料存取紀律：不使用 `any`；SQL 一律經 Drizzle ORM 或參數化查詢，不用字串拼接。
- 記錄（log）：不寫個資、token，也不寫完整的程式碼片段。
- 框架在提出程式風格建議前，先讀專案的 Prettier／ESLint 設定；設定已涵蓋的規則不再另提建議。
## Forbidden

<!-- Team-specific forbidden patterns -->

## Mandated

<!-- Team-specific mandates -->

## Corrections

<!-- Self-learning loop appends here. -->
