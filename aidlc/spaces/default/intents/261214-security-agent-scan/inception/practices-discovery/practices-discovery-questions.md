# Practices Discovery 問題

團隊已經定好的做法（`team.md`）這次沿用，不再重問。下面只問程式紀錄和實際做法對不上、需要你決定的地方。

## Q1 有人直接 push 到 `main`

`main` 上有一筆沒走 PR 的提交（`78c898f`「aaaaaa」，把 `team-roles.md` 的「金泓」改成「金泓TTT」）。之後怎麼處理？

A. 視為誤操作：規則維持「只透過 PR 合併」，這筆另開 PR 改回來，並建議在 GitHub 開啟分支保護（建議）
B. 視為誤操作：規則維持「只透過 PR 合併」，這筆保留不動
C. 放寬規則：小幅文件修改可以直接 push 到 `main`
X. Other (please specify)

[Answer]: A

## Q2 PR 的合併方式

團隊規則寫「squash 合併」，但 PR #1～#4 實際用的是一般 merge commit。之後以哪個為準？

A. 一律 squash 合併，文件 PR 也一樣（建議）
B. 程式 PR squash，文件 PR 可以用一般 merge
C. 不限定，由合併的人決定
X. Other (please specify)

[Answer]: A

## Q3 依賴別人還沒合併的分支

PR #5 的 base 是彥志還沒合併的 `unit/project-init`。依賴別人還沒合併的分支時，PR 怎麼開？

A. 可以：PR 的 base 先設成那條分支，等它合併進 `main` 後改回 `main`（建議）
B. 不可以：一律等上游合併進 `main` 後，再從 `main` 開分支
X. Other (please specify)

[Answer]: A

## Q4 誰可以改 `aidlc/` 底下的紀錄

你剛定了「每個人都能在自己的 feature 分支上開獨立的 AI-DLC 工作」，但 `docs/team-roles.md` 和根目錄的 `CLAUDE.md` 還寫著只有彥志能跑 `/aidlc`、其他人不改 `aidlc/`。以哪個為準？

A. 以新規則為準：每個人只改自己那份工作的紀錄，主線那份仍由彥志推進；由 PO 開 PR 更新 `team-roles.md` 和 `CLAUDE.md`（建議）
B. 維持舊規則：只有彥志能跑 `/aidlc`
X. Other (please specify)

[Answer]: A

## Q5 `scripts/` 沒有做型別檢查

`scripts/scan-once.ts` 不在 `tsconfig.json` 的檢查範圍，`npx tsc --noEmit` 不會檢查它。要納入嗎？

A. 納入：把 `scripts` 加進 `tsconfig.json` 的 `include`（建議）
B. 不納入：`scripts/` 只是開發用的腳本
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Q1：`78c898f` 視為誤操作；規則維持只透過 PR 合併，另開 PR 改回，並建議在 GitHub 開啟分支保護。
- Q2：PR 一律以 squash 合併，文件 PR 也一樣。
- Q3：依賴別人還沒合併的分支時，PR 的 base 先設成那條分支，等它合併進 `main` 後改回 `main`。
- Q4：以新規則為準：每個人只改自己那份 AI-DLC 工作的紀錄，主線那份仍由彥志推進；由 PO 開 PR 更新 `docs/team-roles.md` 與根目錄 `CLAUDE.md`。
- Q5：把 `scripts` 加進 `tsconfig.json` 的 `include`，讓型別檢查涵蓋 `scripts/`。
- 其餘做法沿用 `team.md` 已定的內容（Walking Skeleton、Testing Posture test-after、不部署、Code Style）。

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
