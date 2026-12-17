<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-17T04:08:00Z — 這條分支上沒有主線的 `src/contracts/statusWorkflow.ts`，依主線 C6 的形狀由 U3 新增；之後與主線合併時要比對形狀是否一致。
- 2026-12-17T04:08:00Z — team.md 寫相對匯入帶 `.js`，但 repo 既有程式（含 `src/triage/`）都不帶；照現有寫法，不帶 `.js`。

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-17T04:08:00Z — 測試數量由計畫估的約 40 個變成 185 個：`it.each` 每列算一個測試，涵蓋範圍與計畫相同。

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
