---
name: agent-loop
description: >
  VulnTrack 的 PO → Dev → QA agent 循環，一次跑一輪：取一個 agent:ready 的 Issue
  （沒有就先派 PO agent 探索並開 Issue），由主對話以 /aidlc express 開發並開 PR，
  再派 QA agent 驗收。搭配 /loop（不帶間隔）可一直重複。PR 一律由人合併。
argument-hint: "[--issue <編號>] [--po-only] [--qa <PR 編號>]"
user-invocable: true
---

# Agent 循環（/agent-loop）

一次呼叫 = **一輪、一個 Issue**。持續執行請用 `/loop /agent-loop`（不帶間隔，自行排程）。
全程用繁體中文。三個角色：

| 角色 | 由誰擔任 | 定義 |
|---|---|---|
| PO | 子 agent `po-explorer` | `.claude/agents/po-explorer.md` |
| Dev | **主對話本身**（`/aidlc` 需要在主對話派出它自己的子 agent，子 agent 內無法再派） | 本檔「Dev 步驟」 |
| QA | 子 agent `qa-verifier` | `.claude/agents/qa-verifier.md` |

## 鐵則

- **絕不合併 PR**，也不直接 push 到 `main`。QA 通過後由人在 GitHub 上 squash 合併。
- 只處理帶 `agent-loop` 標籤的 Issue；**已指派給人**的 Issue（例如 #11、#12）與 `docs/team-plan.md` 中組員負責的任務一律不碰。
- 不觸發真正的 AWS Security Agent 掃描或 plugin 設定，不讀 `.env`，不在任何地方寫入 token、成員姓名或 email。
- 不改彥志的主線工作 `261214-vulntrack-build`，也不改別人 intent 的紀錄資料夾。
- 不 `stash`／`reset --hard`／`clean` 使用者的工作目錄；開始時工作目錄不乾淨（`data/` 以外）就停下回報。
- 同一個原 Issue 已經 QA 不通過 3 次，就加上 `agent:needs-human`、從佇列略過，並在回報中提醒人。

## 標籤

| 標籤 | 意義 |
|---|---|
| `agent-loop` | 由循環管理的 Issue |
| `agent:ready` | 等 Dev 開發 |
| `agent:in-dev` | Dev 開發中 |
| `agent:in-qa` | PR 已開，等 QA |
| `agent:qa-passed` | QA 通過，等人合併 |
| `agent:qa-failed` | QA 不通過，已開修正 Issue |
| `agent:fix` | QA 開的修正 Issue（修在原 PR 的分支） |
| `agent:needs-human` | 退回 3 次，需要人看 |

## 一輪的步驟

### 0. 準備

1. `git status --porcelain`（忽略 `data/`）必須乾淨；`git switch main && git pull --ff-only`。
2. 確認服務：`curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3000/`。不是 200 就在背景啟動 `GITHUB_TOKEN=demo-placeholder GITHUB_REPO=demo-account/juice-shop npm run dev`（假值，讓同步走錯誤路徑而不接真正的 GitHub）。服務是固定 3000 埠、讀目前工作目錄的程式，**換分支後要重新啟動**才會生效。
3. 有參數 `--po-only` 時只做步驟 1 後結束；`--qa <PR>` 時直接跳到步驟 3。

### 1. 選 Issue

依序取第一個符合的：

1. 已開的 agent PR 和 `main` 衝突（`gh pr list --label agent-loop --json number,mergeable`，`CONFLICTING`）→ 本輪只做「把 `main` 合併進該分支並解衝突、`npm run check`、push」，然後跳到步驟 3 重新 QA。
2. `gh issue list --label agent:fix --label agent:ready --state open`：最舊的修正 Issue。
3. `gh issue list --label agent-loop --label agent:ready --state open`：最舊的一般 Issue（`--issue <編號>` 可指定）。
4. 都沒有 → 用 Agent 工具派 `po-explorer`（brief：「探索 VulnTrack 並依你的定義開最多 3 個 Issue。Conversation language: 繁體中文」）。PO 開了 Issue 就取最舊的一個；**PO 開了 0 個且佇列是空的 → 循環結束**（見「結束」）。

### 2. Dev 步驟（主對話）

1. `gh issue edit <N> --remove-label agent:ready --add-label agent:in-dev`。
2. 分支：
   - 一般 Issue：從最新 `main` 開 `unit/agent-<N>-<英文短 slug>`。
   - 修正 Issue：切到原 PR 的分支（`gh pr view <PR> --json headRefName`），先 `git pull`。
3. 開 AI-DLC 工作：用 Skill 工具執行 `aidlc`，args 為 `--scope express 實作 GitHub Issue #<N>：<標題>。驗收標準：<逐條貼上 Issue 的 AC>`。修正 Issue 沿用原 Issue 的 intent 時改用 `--stage code-generation` 重做。
4. **關卡全自動**（使用者已明確要求「關掉檢查，全自動」，PR 合併由人把關）：
   - intent 建立後立刻執行 `aidlc engine config set guard-policy off --message <id>`，`<id>` 用使用者啟動這次循環那則訊息的編號；把指令印出的那一行原文告訴使用者。
   - 每個階段的核准關卡：以使用者這項事先授權記錄 `approved`，`--reason` 寫 `'agent-loop：使用者事先授權全自動，PR 合併由人把關'`。問答階段的問題依 Issue 的驗收標準與既有慣例自行作答，答案寫進問題檔；**不要**停下來等人。
   - 若某個檢查仍然擋下（例如需要人在場的檢查），停止本輪、把 Issue 改回 `agent:ready`，向使用者回報是哪一項並問要不要關掉；不要自己繞過。
5. 開發遵守 `team.md`／`project.md`：test-after、每個 AC 至少一個測試、HTTP 用 `app.request()`、頁面網址用 `rootPrefix(c.req.path)` 的相對路徑、使用者可見文字繁中。
6. `npm run check` 全過後提交（訊息結尾附 `Co-Authored-By` 行），`git push -u origin <分支>`。
7. 開 PR（修正 Issue 則沿用原 PR，只在 PR 說明補 `Closes #<修正 Issue>`）：
   - `gh pr create --base main --title '<標題>' --body-file <檔案>`，說明含 `Closes #<N>`、做了什麼、每條 AC 對應的測試、「由 agent-loop 產生，等 QA 驗收後由人合併」，結尾附 `🤖 Generated with [Claude Code](https://claude.com/claude-code)`。
   - `gh pr edit <PR> --add-label agent-loop`；`gh issue edit <N> --remove-label agent:in-dev --add-label agent:in-qa`。

### 3. QA

1. 工作目錄停在 PR 分支；停掉舊的服務、在背景重新啟動（同步驟 0 的指令），確認 200。
2. 用 Agent 工具派 `qa-verifier`，brief 寫明：Issue 編號、PR 編號、分支名稱、修正 Issue 編號（若有）、`Conversation language: 繁體中文`。
3. 等它回報，不要自己替它驗收。

### 4. 收尾

1. `git switch main`，停掉服務後以 `main` 重新啟動。
2. 回報本輪（繁中、精簡）：Issue、PR 網址、QA 結果、等人合併的 PR 清單（`gh pr list --label agent-loop --state open`）。
3. 在 `/loop` 中：佇列還有 `agent:ready` 或 PO 還能找到需求 → 用 ScheduleWakeup 以短間隔（約 60–120 秒）排下一輪；否則結束。

## 結束

以下任一情況就停止循環（`/loop` 中呼叫 ScheduleWakeup 的 `stop: true`），並告訴使用者原因：

- PO 本輪開 0 個 Issue，且沒有 `agent:ready` 的 Issue；
- 使用者說停；
- 遇到需要人決定的檢查、權限被拒、`gh` 未登入、工作目錄不乾淨等無法自行處理的狀況。
