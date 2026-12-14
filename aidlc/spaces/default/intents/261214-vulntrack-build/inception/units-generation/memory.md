<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

- 2026-12-14T08:06:35Z — R-02 逾期篩選歸屬定為「U4 組條件、U5 提供判斷」，U4 因此依賴 U5；U2、U9 沒有直接對應故事，在 story map 另列理由。

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-14T08:06:35Z — 審查第 1 輪 NOT-READY（advisory）：4 項 Major 都是依賴或 VulnRegistry 操作歸屬缺漏（U7→U6、U5↔U3、U13→U6、VulnRegistry 查重與批次寫入等操作未分配到 U8/U10/U12），留待人在核准關卡決定是否修改。
