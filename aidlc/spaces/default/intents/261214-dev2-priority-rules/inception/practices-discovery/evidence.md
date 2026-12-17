# 實務探索證據

> 階段：practices-discovery（re-run），greenfield，scope `workshop`，Depth Standard，Test Strategy Minimal，Guard Policy off。發起人：彥煒（`git config user.email` 對到 `docs/team-roles.md` 的 Dev 2：分級與狀態規則，Issue #6～#10），初始需求「請依照我的角色dev2進行開發」。本輪 Lead（`aidlc-pipeline-deploy-agent`）單獨作業（collaborators off），沒有支援代理的貢獻檔。本檔記錄 Lead 檢視的來源、推論、訪談決定（第二輪 Q1～Q8），以及仍未解的不確定性。`team-practices.md` 中「Q1～Q8」指上一輪 `261214-vulntrack-build` 的訪談，「第二輪 Qn」指本輪。

## 檢視過的來源

| 來源 | 看到什麼 | 用在哪裡 |
|---|---|---|
| `aidlc/spaces/default/memory/team.md` | 五個區段都已確認（上一輪 Q1～Q8）：trunk-based、PR squash 合併、skeleton on、test-after、不部署、Prettier + ESLint | 本輪的基準，人保留的內容原文沿用 |
| `aidlc/spaces/default/memory/project.md` | 已蓋章 10 條 ALWAYS、9 條 NEVER；`## Corrections` 有 AWS Security Agent 不是 PR 關卡的修正 | 避免 `discovered-rules.md` 重複 |
| `aidlc/spaces/default/memory/org.md` | 框架預設（trunk-based、squash、合併即部署 staging） | 只作對照；被 `team.md` 取代 |
| `aidlc/spaces/default/memory/phases/inception.md` | Inception 階段的需求品質、架構、故事與可追溯性守則 | 確認新增項目都有標明出處 |
| `aidlc/spaces/default/intents/261214-vulntrack-build/inception/practices-discovery/` | 上一輪的四個產出與訪談檔（Q1～Q8、摘要確認） | 證據來源，答案標記沿用 |
| `vision.md` | §5 必測清單（含「測試能指定今天」與逾期邊界）、§7 技術限制 | Dev 2 規則模組的測試要求 |
| `CLAUDE.md` | 「一律遵守」：繁體中文；只有主線推進者在主線上執行 `/aidlc`，其他人不修改 `aidlc/` 下的檔案；每項任務一條分支、一個 PR；開 PR 前 `npm test`、`npx tsc --noEmit`、Prettier、ESLint 都要通過 | 第二輪 Q1、Q7 的背景 |
| `docs/team-roles.md` | 四位成員的職責與主要檔案、相依；分支 `unit/<slug>`、`Closes #`、組員審查；共用 `Vuln` 型別與 `GitHubClient` 介面的協調規則；「AI-DLC 紀錄」舊約定 | 第二輪 Q1、Q3、Q4、Q8；檔案範圍逐條比對 |
| `docs/team-plan.md` | §4 分支命名 `unit/<slug>`；§5 Issue #6～#10 與其相依（#6 依賴 #1） | 第二輪 Q2、Q3、Q6 |
| git 狀態 | 目前分支 `unit/priority-rules`，與 `main`、`origin/main` 同在 `369cb2f`；`main` 上沒有 `package.json`、`src/`；工作區有未提交的 `intents.json` 修改與新的 `261214-dev2-priority-rules/`、`intents/audit/` | 證實 greenfield；第二輪 Q1、Q2 的背景 |
| `origin/unit/project-init`（`68eb3df`，彥志，`Closes #1`） | 專案初始化（`package.json` 指令、`.nvmrc`、`tsconfig.json`、ESLint、Prettier、Vitest 設定）。**尚未合併進 `main`**，基底是 `f1698ac` | 第二輪 Q2 的相依 |
| `origin/unit/security-agent-scan`（`43f4c23`、`9394a6b`） | 疊在 `unit/project-init` 之上；`src/securityAgent/`、`test/securityAgent/`、`test/fixtures/` 的擺放方式 | 第二輪 Q2 選項 A 的前例（人最後未採用） |
| `aidlc/spaces/default/intents/261214-vulntrack-build/aidlc-state.md` | 主線 intent 目前在 domain-design（進行中），units-generation、delivery-planning 尚未完成 | 正式 Unit 切分與 Bolt 順序還沒有 |

檔案範圍比對：`team-practices.md` 寫入的四人檔案範圍，與 `docs/team-roles.md` 各角色「主要檔案」逐字相符；D.C 的範圍取自其「準備假 GitHub 資料（`test/fixtures/`）」與「不寫 `src/` 的產品程式碼（測試與測試資料除外）」。

## 訪談決定（第二輪）

| 題目 | 答案 | 寫入結果 |
|---|---|---|
| Q1 AI-DLC 紀錄 | B：隨 PR 一起提交 | Way of Working 新增「每個人可以在自己的分支上建立自己的 AI-DLC 工作紀錄（intent），並隨自己的 PR 提交」，取代舊約定 |
| Q2 相依分支 | B：等 `unit/project-init` 合併進 `main` 後，從最新 `main` 開始。**原選 A（接在 `origin/unit/project-init` 上），在摘要確認時改為 B** | 與基準「每個 Bolt 從最新的 `main` 開短分支」一致，不新增條文 |
| Q3 分支命名與寫程式的位置 | A：直接在 `unit/<slug>` 上寫程式，並寫進團隊做法 | Way of Working 新增 `unit/<slug>` 命名，以及 AI-DLC 不另建 `bolt-<id8>_<slug>` 分支或 worktree |
| Q4 PR 審查規則 | B：不寫，維持現有寫法 | 不新增；保留「本機檢查通過即可合併，不需等待外部自動審查」 |
| Q5 其餘做法 | A：照 `team.md` 原文沿用 | Walking Skeleton、Deployment、Code Style 原文沿用；初稿新增的骨架負責人、設定檔位置、檔案歸屬說明都移除 |
| Q6 規則測試先後 | A：維持 test-after | `- **Methodology**: test-after` 與 Ordering 不變；Methodology evidence 補註 Issue #6 的表格式測試同樣後寫 |
| Q7 Prettier／ESLint 是否列為硬性規則 | B：維持一般做法 | 移除初稿的 ALWAYS；`discovered-rules.md` 兩個區段皆為 `None.` |
| Q8 檔案歸屬與共用介面 | A：寫進去 | Way of Working 新增四人的檔案範圍，以及「改共用的 `Vuln` 型別或 `GitHubClient` 介面前，先和彥志、金泓協調」 |
| 摘要確認 | `Looks correct`（Q2 已改為 B） | 依上表整合 |

初稿中其他標示「（新增，待確認）」而人未保留的項目（PR 說明 `Closes #`／組員審查、相依分支的待決條文、假 runner、表格式測試條文、`npm run check` 說明）一律移除。

## 推論

- **基準不變**：`team.md` 五個區段都是人確認過的，本輪只在 Way of Working 增列人明確同意的項目，其餘原文保留。
- **Q1 與現有文件不一致**：`CLAUDE.md`（「只有 AI-DLC 主線推進者在主線上執行 `/aidlc`；其他人不修改 `aidlc/` 下的檔案」）與 `docs/team-roles.md`（「AI-DLC 紀錄」一節及彥志的「AI-DLC 主線推進者」說明）**仍寫著舊規則**。本階段只產出四個階段檔，沒有修改這兩份文件；核准後 `team.md` 與這兩份文件會互相矛盾，需由人（或文件負責人）另行更新。
- **Q2 造成的阻塞**：Dev 2（彥煒）的 Construction 要等 `unit/project-init`（彥志，Issue #1）合併進 `main` 後才能開始；在那之前 `npm test`、`npx tsc --noEmit` 都無法在 `main` 上執行。合併後，`unit/priority-rules` 要從最新的 `main` 重新開（或確認它已在最新 `main` 上）。
- **Q3 對 AI-DLC 的影響**：Construction 時不呼叫 `aidlc engine worktree create`／`merge`；程式直接寫在目前的 `unit/<slug>` 分支，合併經 GitHub PR squash 完成，而不是 AI-DLC 在本機 squash 合進 `main`。

## 未解的不確定性

- `CLAUDE.md` 與 `docs/team-roles.md` 的 AI-DLC 紀錄舊規則尚未更新（見上）；在更新前，其他成員的 Claude Code 讀到的仍是舊約定。
- 本輪核准時 Step 7 會改寫共用的 `memory/team.md`；彥煒的 PR 提交 `aidlc/` 後，可能和彥志主線上的 `aidlc/` 變更衝突（尤其 `intents.json` 與 `memory/*.md`），合併時需人處理。
- 本 intent 的階段清單會重跑 requirements-analysis、user-stories、refined-mockups、domain-design 等，而主線 intent 已核准需求、故事與畫面；是否直接引用主線產出（`docs/team-roles.md` 允許閱讀）不屬於本階段範圍，建議 conductor 之後提醒人。
- `vision.md` §4 的未決問題「升級時期限從變更日或發現日起算」直接影響 Dev 2 的期限規則，留給 Requirements Analysis（或沿用主線 `requirements.md` 的決定）。
- `unit/project-init` 的基底比目前 `main` 舊（缺 `2d23155`、`a7f9ad8` 的文件更新），合併時可能需要處理；這是彥志的分支，本階段不處理。
