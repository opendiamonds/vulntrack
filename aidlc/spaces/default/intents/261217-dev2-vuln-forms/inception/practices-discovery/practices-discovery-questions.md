# 團隊做法確認問題

這是重新確認。團隊之前已經確認過的做法（`aidlc/spaces/default/memory/team.md`）照舊沿用；下面只問程式碼和 git 紀錄跟那些做法對不上、我們無法自己判斷的地方。每題第一個選項是建議，也就是草稿目前採用的寫法。請在每題的 `[Answer]:` 後面填入選項字母。

## Q1. 匯入其他檔案時要不要寫 `.js`

團隊規則寫「相對匯入帶 `.js` 副檔名」（例如 `from "./layout.js"`），但實際程式裡 271 個相對匯入只有 45 個帶 `.js`，全部在 AWS Security Agent 掃描（`src/securityAgent/`、`scripts/`）那一塊；其他檔案，包括分級、狀態規則和網頁路由，都不帶（例如 `from "./layout"`）。兩種寫法目前都能正常執行。新的表單程式要照哪一種寫？

A. 跟著同一個資料夾既有的寫法：掃描相關檔案帶 `.js`，其他不帶；把規則改成這樣，不改動既有檔案（建議）
B. 維持原規則：新寫的程式一律帶 `.js`（表單程式會和旁邊的檔案寫法不同）
C. 統一成一律不帶 `.js`，另開一個 PR 把掃描相關檔案改掉
X. Other (please specify)

[Answer]: A

## Q2. 每個人負責的檔案位置要不要改成實際的資料夾

團隊規則列的位置（例如彥煒負責 `src/domain/`、`src/routes/vulns.ts`、`src/views/`）在程式裡都不存在。實際結構是：網頁路由在 `src/web/routes/`、共同版面在 `src/web/layout.tsx`、分級規則在 `src/triage/`、狀態規則在 `src/status/`、資料存取在 `src/registry/`、共用介面在 `src/contracts/`。草稿依職責改成：

- 彥志：`package.json`、`src/server.ts`、`src/app.ts`、`src/db/`、`src/seed/`、`src/registry/`、`src/web/layout.tsx`、`public/style.css`、列表與詳細頁路由（`src/web/routes/list.tsx`、`detail.tsx`、`vulnNotFound.tsx`）
- 彥煒：`src/triage/`、`src/status/`，以及新增與編輯表單、總覽頁在 `src/web/routes/` 下新增的檔案
- 金泓：`src/github/`、`src/sync/`、`src/sources/`、`src/securityAgent/`、`src/config.ts`、`src/web/routes/sync.ts`
- D.C：只寫測試與 `test/fixtures/`
- `src/contracts/` 是共用介面：改 `Vuln` 型別或 `GitHubClient` 介面前先和彥志、金泓說好，改其他介面檔在 PR 說明寫清楚影響到誰

A. 照上面的對應更新（建議）
B. 照上面的對應更新，但要調整其中幾項（請在 X 寫出要改哪些）
C. 維持原來的寫法，不更新
X. Other (please specify)

[Answer]: A

## Q3. 這次的表單工作要不要先做一條「走到底的最薄版本」

「走到底的最薄版本」（walking skeleton）是指先做出一個從畫面、伺服器到資料庫整條都能跑的最小版本，證明各部分接得起來，再開始做真正的功能。整個專案的這條最薄版本，彥志已經做完並合併進 `main`（PR #6）。團隊規則裡還留著一行專門寫給 AWS Security Agent 掃描工作的說明（等骨架合併、用堆疊 PR），現在已經過時。

A. 這次不另做，直接在 `main` 上既有的版本上開發表單；把那行過時的說明改成「骨架已合併，之後各人的工作不另做骨架」（建議）
B. 這次不另做，但那行說明保持原樣
C. 這次也先做一條只到表單的最薄版本，經人確認後才做完整功能
X. Other (please specify)

[Answer]: A

## Q4. PR 合併進 `main` 時要用哪一種合併方式

團隊規則寫「每個 PR 一律 squash 合併」（GitHub 上把整個 PR 壓成一個提交），但 `main` 上目前 15 個 PR 全部是用一般的合併（merge commit，例如 `307c514`），沒有一個是 squash。

A. 維持 squash 規則，從現在起照做；建議在 GitHub repo 設定只允許 squash 合併，讓平台把關（建議）
B. 改成接受一般的合併（merge commit），規則跟著實際做法改
C. 兩種都可以，由開 PR 的人決定
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Q1：新程式跟著同一個資料夾既有的匯入寫法（掃描相關檔案帶 `.js`，其他不帶），規則改成這樣，不改動既有檔案。
- Q2：每人負責的檔案位置照實際資料夾更新；`src/contracts/` 是共用介面。
- Q3：這次表單工作不另做最薄版本，直接在 `main` 既有版本上開發；過時的那行說明改成「骨架已合併，之後各人的工作不另做骨架」。
- Q4：維持每個 PR 一律 squash 合併，從現在起照做，建議在 GitHub 設定只允許 squash。
- 其餘 `team.md` 已確認的做法照舊沿用。

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
