<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-17T03:54:18Z — reasons 的建立方式選擇新增 failAll，而不是改 fail() 的簽名：fail() 被很多元件使用，新增函式對彥志的共用檔影響最小，非空陣列型別也保證 reason === reasons[0]。
- 2026-12-17T03:54:18Z — 零寬空白不另外處理，列為已知限制：BR6.6 列的字元 trim() 都涵蓋，表單端可用 zod 再擋。

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
