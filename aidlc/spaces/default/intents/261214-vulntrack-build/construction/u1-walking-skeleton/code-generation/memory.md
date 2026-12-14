<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-14 — 專案設定在 unit/project-init 分支，尚未併入 main；U1 從它開分支，PR 需等 project-init 先合併或一起合併。

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-14 — TriageRules 改用 C5 約定的物件參數（計畫寫逐個參數）；以契約為準。
- 2026-12-14 — 非種子指定 in_progress 回 invalid_format（C2 沒有更貼切的代碼）。

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-14 — AppSettings 完全不保存 token，只存「是否已設定」；U9 要從 server.ts 取 token 建 Octokit client。

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-14 — 本機 Node 是 v22，.nvmrc 是 24；需在 Node 24 再驗證一次。
