# 證據（Practices Discovery：261214-security-agent-scan）

> 起草者：`aidlc-pipeline-deploy-agent`（lead）。Collaborators 關閉，本次無支援審查；內容已由人類訪談（`practices-discovery-questions.md`，Q1～Q5 皆選 A，彙整確認為 `Looks correct`）定案。
> 類型：Brownfield、重跑；基準為 `aidlc/spaces/default/memory/team.md`（主線工作 `261214-vulntrack-build` 已確認）與 `project.md`。

## 檢視過的來源

| 來源 | 看到的內容 | 用在 |
|------|-----------|------|
| `git log --graph --all`、`git branch -a` | `origin/main` 上 PR #1～#4 皆為 merge commit（非 squash）；`docs/po-updates` 重複用於 PR #2～#4；`origin/main` 頂端 `78c898f`「aaaaaa」（作者 `participant@example.com`，只改 `docs/team-roles.md` 一行）直接接在 PR #4 合併之後，沒有對應 PR；本機 `main` 落後 `origin/main`（停在 `0136cd3`） | Way of Working |
| `gh pr list` | PR #5（`unit/security-agent-scan`）OPEN，base 為 `unit/project-init`（堆疊在彥志的專案初始化分支上），不是 `main`；`unit/project-init` 尚無 PR、未合併 | Way of Working、Walking Skeleton |
| 目前分支提交 | `68eb3df`（彥志，專案初始化）→ `43f4c23`、`9394a6b`、`d24e0e5`、`ccbbf24`（掃描模組）→ `e888a81` 把 `intent/security-agent-scan` 合併進本分支；實作與測試同提交加入 | Testing Posture |
| `package.json` | 只有 npm scripts：`test`（vitest run）、`typecheck`、`lint`、`format(:check)`、`check`（四項串接）；尚無 `dev` script；依賴只有 `zod`，Hono／Drizzle／better-sqlite3／Octokit 未安裝 | Testing Posture、Deployment |
| `tsconfig.json` | `strict` 等嚴格旗標；`jsxImportSource: "hono/jsx"`；`include: ["src","test","*.config.ts"]` 不含 `scripts/` | Code Style、Testing Posture |
| `eslint.config.js` | typescript-eslint recommended + eslint-config-prettier；`no-explicit-any: error`、`no-unused-vars`（`^_` 例外）；忽略 `aidlc/`、`.claude/`、`docs/` | Code Style |
| `.prettierrc.json`、`.prettierignore` | `printWidth: 100`；忽略 `*.md`、`docs/`、`aidlc/` | Code Style |
| `vitest.config.ts` | node 環境；`src/**`、`test/**` 的 `*.test.ts(x)`；`passWithNoTests: true`；無覆蓋率設定 | Testing Posture |
| `.gitignore`、`.env.example` | `.env`、`data/*.db`、`data/scans/`、`coverage/` 已忽略；`SECURITY_AGENT_ENABLED=false` 預設關閉 | Deployment |
| 無 CI 設定 | repo 無 `.github/workflows/` 等 CI 檔（與「不建 CI」一致） | Testing Posture、Deployment |
| `CLAUDE.md`（根目錄） | 每項任務一條分支一個 PR；開 PR 前四項檢查；只有主線推進者在主線上跑 `/aidlc` | Way of Working |
| `docs/team-roles.md`、`docs/team-plan.md` | 分支命名 `unit/<slug>`；PR 寫 `Closes #<編號>`；每個 PR 至少一位組員審查、有測試的 PR 由 QA 審查；「除了彥志，其他人不要修改 `aidlc/` 下的檔案」；骨架（#2）由 Dev 1 先做、其他人等它合併 | Way of Working、Walking Skeleton |
| `codekb/vulntrack/{code-structure,technology-stack,dependencies,code-quality-assessment,architecture,business-overview}.md` | 結果型別、port／adapter 注入、一檔對一模組測試、繁中訊息；無 CI、無覆蓋率工具；`scripts/` 不在型別檢查範圍；骨架相關檔案尚未存在 | 全部五節 |
| `memory/project.md` | 新的 Way of Working 規則（2026-12-14）：每人可在自己的 feature 分支開獨立 intent，只改自己的紀錄；主線仍由彥志推進 | Way of Working |

## 推論

- 分支策略仍是 trunk-based（`main` 為主幹、短分支、PR 合併）；證據未顯示改變的意圖，偏差屬執行面而非策略改變。
- 部署姿態不變：本機執行、無 CI/CD、無雲端；本功能多了一個以環境變數開關的實驗功能與外部程式依賴。
- 測試方法仍為 test-after；本分支的測試與注入方式符合 `team.md` 的隔離要求，並延伸到 cloner／runner／workspace。
- 硬性規則：`project.md` 已涵蓋人所說的禁用與必用項目；本次證據未見新的人為硬性規則，故 `discovered-rules.md` 兩節皆為 `None.`。

## 訪談決定（`practices-discovery-questions.md`）

| 題號 | 證據顯示的落差 | 人的決定 | 反映在 |
|------|---------------|---------|--------|
| Q1 | `origin/main` 上的 `78c898f`「aaaaaa」直接 push，未走 PR | A：視為誤操作；規則維持只透過 PR 合併，另開 PR 改回，並建議在 GitHub 為 `main` 開啟分支保護 | Way of Working、Deployment（回復方式） |
| Q2 | `team.md` 寫 squash，但 PR #1～#4 是 merge commit | A：每個 PR 一律 squash 合併，文件 PR 也一樣 | Way of Working、Deployment |
| Q3 | PR #5 的 base 是尚未合併的 `unit/project-init` | A：依賴未合併分支時，PR 的 base 先設成那條分支，上游合併進 `main` 後改回 `main` | Way of Working、Walking Skeleton |
| Q4 | `docs/team-roles.md`、根目錄 `CLAUDE.md` 仍說只有彥志能改 `aidlc/`，與 `project.md` 的每人一份 intent 規則衝突 | A：以新規則為準；每人只改自己那份 intent 紀錄，主線 `261214-vulntrack-build` 仍由彥志推進；共用檔（`memory/`、`codekb/`、`intents.json`）先告知團隊再改，`intents.json` 衝突保留雙方的列；由 PO 開 PR 更新兩份文件 | Way of Working |
| Q5 | `tsconfig.json` 的 `include` 不含 `scripts/` | A：把 `scripts` 加進 `include`，讓 `npx tsc --noEmit` 涵蓋 `scripts/` | Testing Posture、Code Style |

- 彙整確認：其餘做法（Walking Skeleton、Testing Posture test-after、不部署、Code Style）沿用 `team.md`。
- 硬性規則：Q1 重申的「`main` 只透過 PR 合併」已在 `project.md` `## Mandated`，不重複；其餘決定屬團隊做法，`discovered-rules.md` 兩節維持 `None.`。

## 未解的不確定

- 本次未執行測試、lint、型別檢查（依指示），無法確認目前是否全綠。
- 骨架（彥志）的完成時間與 `Vuln` 型別、`GitHubClient` 介面的最終形狀未知，會影響本功能接上 HTTP 路由與 store 的時機。
- Q1～Q5 的決定尚待落實，屬後續工作而非本階段產出：另開 PR 改回 `78c898f`、在 GitHub 開啟 `main` 分支保護（是否開啟由 repo 擁有者決定）、`tsconfig.json` 加入 `scripts`（加入後 `scripts/scan-once.ts` 可能出現新的型別錯誤）、PO 更新 `docs/team-roles.md` 與根目錄 `CLAUDE.md`。
- `docs/po-updates` 分支被重複用於 PR #2～#4，與「每項任務一條分支」不一致；訪談未單獨詢問，視為沿用既有規則（每項任務一條分支、一個 PR）。
- 「共用檔先告知團隊」的告知管道（群組訊息、Issue 或 PR 說明）未指定，之後由團隊約定。
