# Practices Discovery 問題（Dev 2：分級與狀態規則）

這是團隊做法的重新確認。預設答案取自已確認的 `aidlc/spaces/default/memory/team.md`，以及 `CLAUDE.md`、`docs/team-roles.md`、`docs/team-plan.md`。

## Q1. [交付負責人] 這次在你分支上產生的 AI-DLC 紀錄要怎麼處理？

背景：`CLAUDE.md` 與 `docs/team-roles.md` 規定只有彥志在主線上執行 `/aidlc`，其他人不修改 `aidlc/` 下的檔案。這次是你在 `unit/priority-rules` 上執行，已經新增了這份工作的紀錄；這個階段核准後，還會改寫共用的 `memory/team.md` 與 `memory/project.md`。

A. 只留在本機，不提交 `aidlc/` 的變更（PR 只含程式碼與測試）
B. 隨 PR 一起提交，並把團隊規則改成「每個人可以在自己的分支上建立自己的 AI-DLC 工作紀錄」
C. 停掉這份工作，改由彥志在主線上推進 Dev 2 的部分
X. Other (please specify)

[Answer]: B

## Q2. [發佈工程師] 專案初始化（`unit/project-init`）還沒合併進 `main`，你的分支要怎麼接？

背景：`main` 還沒有 `package.json`，所以 `npm test`、`npx tsc --noEmit` 都跑不起來。團隊做法是每個 Bolt 從最新的 `main` 開短分支。

A. 把 `unit/priority-rules` 接在 `origin/unit/project-init` 上開發，等它合併後再 rebase 到 `main`（金泓的 `unit/security-agent-scan` 也是這樣做）
B. 等 `unit/project-init` 合併進 `main` 後才開始
C. 先在 `main` 上寫 `src/domain/` 的規則與測試，暫時不跑測試，合併後再補跑
X. Other (please specify)

[Answer]: B（原選 A，確認摘要時改為 B：等 project-init 合併）

## Q3. [發佈工程師] 分支命名與寫程式的位置

背景：`docs/team-plan.md` 規定分支命名為 `unit/<slug>`（例如 `unit/priority-rules`），但 `team.md` 沒有寫。AI-DLC 自己建的工作分支會叫 `bolt-<id8>_<slug>`。

A. 直接在 `unit/<slug>` 分支上寫程式，並把「分支命名 `unit/<slug>`」寫進團隊做法
B. 直接在 `unit/<slug>` 分支上寫程式，但不寫進團隊做法
C. 讓 AI-DLC 另建工作分支（`bolt-<id8>_<slug>`）
X. Other (please specify)

[Answer]: A

## Q4. [發佈工程師] PR 審查規則要不要寫進團隊做法？

背景：`docs/team-plan.md` 寫了 PR 說明要有 `Closes #<Issue>`、至少一位組員審查、有測試的 PR 由 QA（D.C）審。`team.md` 目前只寫「本機檢查都通過就可以合併，不必等外部自動審查」。

A. 寫進去（`Closes #`、至少一位組員審查、有測試的 PR 由 QA 審）
B. 不寫，維持目前 `team.md` 的寫法
X. Other (please specify)

[Answer]: B

## Q5. [發佈工程師] 其餘做法照舊嗎？

背景：要先做一條從頭走到尾的最薄切片嗎？walking skeleton 是一個能從頭跑到尾的最小版本，先做出來證明各部分接得起來，再加入真正的功能。`team.md` 目前是：要做骨架（由彥志負責）、不部署只在本機執行（`npm run dev`，`http://127.0.0.1:3000`）、Prettier + ESLint（禁止 `any`）、TypeScript strict、繁體中文介面。

A. 全部照 `team.md` 原文沿用
B. 有要改的地方（請說明）
X. Other (please specify)

[Answer]: A

## Q6. [品質工程師] 分級與期限規則的測試要先寫還是後寫？

背景：`team.md` 是後寫（test-after：每完成一層就寫並跑那一層的測試）。`docs/team-plan.md` 說 Issue #6 要「含表格式測試」，也就是用一張輸入/預期結果的表格一次測多個情況。

A. 維持後寫（test-after）
B. 規則模組先寫表格式測試再實作，其餘層後寫（custom）
C. 全部先寫測試（TDD）
X. Other (please specify)

[Answer]: A

## Q7. [開發者] 要不要把「開 PR 前 Prettier 與 ESLint 沒有錯誤」列為硬性規則？

背景：`CLAUDE.md` 的「一律遵守」有寫這條，但目前只在 `team.md` 的一般做法裡，`project.md` 的硬性規則沒有。

A. 列為硬性規則（ALWAYS）
B. 維持一般做法
X. Other (please specify)

[Answer]: B

## Q8. [開發者] 檔案歸屬與共用介面要不要寫進團隊做法？

背景：`docs/team-roles.md` 寫了 Dev 2 負責 `src/domain/`、`src/routes/vulns.ts`、表單與總覽的 `src/views/`；`Vuln` 型別與 `GitHubClient` 介面在骨架 PR 中一起定，之後不各自改動。

A. 寫進去（各自的檔案範圍，加上「改共用的 `Vuln` 型別或 `GitHubClient` 介面前要先和彥志、金泓協調」）
B. 只寫共用介面要先協調，不寫檔案範圍
C. 都不寫，留在 `docs/team-roles.md`
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- 你的 AI-DLC 紀錄隨 PR 一起提交；團隊規則改成「每個人可以在自己的分支上建立自己的 AI-DLC 工作紀錄」（Q1）
- 等 `unit/project-init` 合併進 `main` 後，再從最新的 `main` 開始開發（Q2）
- 直接在 `unit/<slug>` 分支上寫程式，並把分支命名 `unit/<slug>` 寫進團隊做法（Q3）
- PR 審查規則不寫進團隊做法，維持本機檢查通過就可合併（Q4）
- Walking Skeleton、Deployment、Code Style 全部照 `team.md` 原文沿用（Q5）
- 測試維持後寫（test-after）（Q6）
- Prettier 與 ESLint 維持一般做法，不列為硬性規則（Q7）
- 把各成員的檔案範圍，以及「改共用 `Vuln` 型別或 `GitHubClient` 介面前先和彥志、金泓協調」寫進團隊做法（Q8）

- Looks correct
- Request changes

[Answer]: Looks correct

## Requested Changes Feedback

What should change?

[Answer]: Q2 分支接法 → 等 project-init 合併
