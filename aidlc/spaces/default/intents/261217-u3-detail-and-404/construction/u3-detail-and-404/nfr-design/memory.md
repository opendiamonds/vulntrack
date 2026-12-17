<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

- 2026-12-17T04:00:00Z — NFR Requirements 審查實測 Hono：`app.all("/vulns/:id/*")` 也比對 `/vulns/:id` 本身。設計改以明確的六列註冊順序表處理（registerDetail 在萬用路由之前，U6／U7／U13 夾在中間），並以路由順序測試把守。萬用路由因此也接走 `POST /vulns/:id`，與 functional-spec W4 第 5 點字面不同，但 U7 合併前回 404 是安全的結果，記在 security-design 第 3 節。
- 2026-12-17T04:00:00Z — 外部連結比對不去除前導空白（瀏覽器會去掉再解讀 href），大小寫不分；回應審查次要意見。NFR9.4 改用假 logger 測試，不只靠 PR 審查。

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
