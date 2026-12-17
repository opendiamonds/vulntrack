# 實務探索證據

- 工作：`261217-dev2-vuln-forms`（GitHub Issue #12，新增與編輯漏洞表單，彥煒／Dev 2）
- 分支：`unit/vuln-forms`；HEAD `307c51414ad4c586eb09f02271d1764072595bf2`
- 執行方式：重新執行，由 pipeline-deploy 主導者單獨起草與整合（本範圍沒有支援審查者）；只讀取，未執行任何測試或建置。
- 訪談：4 題，人全部選 A；之後人在核准關卡要求修改：本工作不改共用的 `team.md`。
- 基準：`aidlc/spaces/default/memory/team.md`（五個段落都已確認）與 `project.md`（Mandated／Forbidden 各已確認）。

## 檢視的來源

| 來源 | 內容 |
|------|------|
| `git log main --first-parent`（19 筆） | 15 筆是 GitHub「Merge pull request」一般 merge commit，0 筆 squash 提交；另有 2 筆直接 push 到 `main` 的提交（`78c898f` "aaaaaa"、`68ef836` "把名稱改回來"） |
| 分支名稱（來自 PR merge 訊息） | `unit/*`（例如 `unit/u1-walking-skeleton`、`unit/priority-rules`、`unit/overdue-status-rules`）、`docs/*`（`docs/po-updates`、`docs/po-report-progress`）、`chore/agent-loop`、`inception/po-artifacts` |
| `package.json` | `npm run check` 串起 typecheck、lint、format:check、test；`dev` 為 `tsx src/server.ts`；未安裝 `@octokit/rest`、沒有覆蓋率工具 |
| `tsconfig.json` | `strict` 與三個額外嚴格選項、`moduleResolution: Bundler`、`include` 含 `src`、`test`、`scripts`、`*.config.ts` |
| `.prettierrc.json`、`eslint.config.js` | `printWidth: 100`；`no-explicit-any`、`no-unused-vars`（`^_` 例外）為 error |
| `.nvmrc`、`.gitignore` | Node 24；`.env`、`data/*.db`、`data/scans/` 已忽略 |
| CI／部署設定 | 沒有 `.github/`、Dockerfile 或任何 CI/CD 設定，與「不部署、不建 CI」一致 |
| 原始碼匯入 | 271 個相對匯入中 45 個帶 `.js`，全部在 `src/securityAgent/`、`scripts/scan-once.ts` 與 `test/securityAgent/`；其餘不帶 |
| 目錄結構 | 實際為 `src/web/routes/*.tsx`、`src/web/layout.tsx`、`src/triage/`、`src/status/`、`src/registry/`、`src/contracts/`、`src/seed/`、`src/sources/`；`src/domain/`、`src/routes/vulns.ts`、`src/views/` 都不存在 |
| `test/` | `test/helpers/createTestApp.ts`、`createTestDb.ts`、`test/fakes/fakeGitHubClient.ts`；一個模組對一個測試檔 |
| codekb：`code-structure.md`、`technology-stack.md`、`dependencies.md`、`code-quality-assessment.md`、`architecture.md`、`business-overview.md` | 與上述一致；`code-quality-assessment.md` 已列出 `.js` 不一致（#3）、檔案位置不符（第 40 行）、`main` 上有一般 merge commit（#12）；`technology-stack.md` 記錄 `@octokit/rest` 尚未安裝，以 `demoGitHubClient.ts` 代替 |
| `docs/team-roles.md`、`docs/team-plan.md` | 角色與 Issue 對照；檔案位置仍是舊的 `src/domain/` 等；`team-roles.md` 仍寫「除了彥志，其他人不要修改 `aidlc/`」，已被 `team.md` 取代但文件尚未更新 |

## 推論

- **工作方式**：trunk-based、`unit/<slug>` 短分支、PR 合併進 `main`、`Closes #<n>`，都與歷史相符。合併方式與規則不符：規則是一律 squash，但 `main` 上的 PR 都是一般 merge commit。直接 push 到 `main` 除了 `team.md` 已記錄的 `78c898f`，另有 `68ef836`。文件與雜務 PR 使用 `docs/`、`chore/` 前綴。
- **檔案範圍**：`team.md` 的檔案位置（`src/domain/`、`src/routes/vulns.ts`、`src/views/` 等）與實際結構不符。各目錄的提交作者分不出歸屬（多筆以 "Workshop Participant" 提交），對應是依 `docs/team-roles.md` 的職責推定。
- **骨架**：主線骨架已合併（PR #6，`82f9074`）；`team.md` 裡專屬 AWS Security Agent 掃描工作的那行（堆疊 PR、等骨架合併）已過時。
- **測試**：test-after 與歷史相符（實作與測試同一提交），沒有改變。
- **部署**：沒有任何部署或 CI 設定，與「不部署、只在本機執行」一致。
- **程式風格**：除 `.js` 副檔名外，規則與設定檔、codekb 一致。
- **硬性規則**：沒有新的人述限制；沿用 `project.md` 既有的 10 條 Mandated、9 條 Forbidden。

## 訪談決定

人回答 Q1～Q4 皆選 A，並以「Looks correct」確認摘要。之後在核准關卡要求修改：**這次不改共用的 `aidlc/spaces/default/memory/team.md`**。因此 `team-practices.md` 的五個段落與現行 `team.md` 逐字相同，下列決定只用於本工作（`261217-dev2-vuln-forms`，Issue #12）：

- Q1 = A：本工作新寫的表單程式，相對匯入跟著所在資料夾既有的寫法（`src/web/routes/`、`src/triage/`、`src/status/` 等不帶 `.js`）；不改動既有檔案。
- Q2 = A：檔案範圍以實際資料夾為準。彥煒的新檔案放在 `src/web/routes/` 下，以及 `src/triage/`、`src/status/`；`src/contracts/` 是共用介面，改 `Vuln` 型別或 `GitHubClient` 介面前先和彥志、金泓說好。
- Q3 = A：本工作不另做骨架，直接接在 `main` 上既有的骨架之上開發。
- Q4 = A：本工作的 PR 以 squash 合併進 `main`。

## 之後要和團隊／PO 提出的事項

以下與現行 `team.md` 不符的地方，人選擇這次不改，留待和團隊或 PO 討論後再更新共用規則：

1. 檔案位置：`team.md` 列的 `src/domain/`、`src/routes/vulns.ts`、`src/views/`、`src/views/layout.tsx` 等不存在，實際是 `src/web/routes/`、`src/web/layout.tsx`、`src/triage/`、`src/status/`、`src/registry/`、`src/contracts/`（`docs/team-roles.md`、`docs/team-plan.md` 也一樣）。
2. Walking Skeleton 段落中專屬 AWS Security Agent 掃描工作的那行已過時（骨架已於 PR #6 合併）。
3. Code Style 的「相對匯入帶 `.js` 副檔名」與實際不符：271 個相對匯入只有 45 個帶 `.js`，全在 `src/securityAgent/`、`scripts/` 與其測試。
4. 合併方式：`team.md` 規定一律 squash，但 `main` 上 15 個 PR 全是一般 merge commit；可考慮在 GitHub repo 設定只允許 squash 合併、為 `main` 開分支保護（另有直接 push 的 `68ef836`）。

## 尚未解決的不確定處

- `@octokit/rest` 是 `project.md` 規定的固定技術棧，但尚未安裝（計畫在 GitHub 整合時由 Dev 3 加入）；與本工作無關，只記錄。
- `docs/team-roles.md` 的舊說法（只有彥志可改 `aidlc/`、舊檔案位置）待 PO 另開 PR 更新，不屬本工作範圍。
