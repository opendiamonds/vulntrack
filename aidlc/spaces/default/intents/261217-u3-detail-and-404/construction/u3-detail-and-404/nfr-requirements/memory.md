<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

- 2026-12-17T04:20:00Z — U3 是 ui Unit，只產出效能、資安、技術棧與追蹤表；子編號接在 U1 已用的之後（例如 NFR4.5 起），避免與主線 U1 重號。沒有需要問人的 NFR：目標都能從 requirements.md 與 Functional Design 的回答推出。
- 2026-12-17T04:20:00Z — 把 Functional Design 審查的主要意見（萬用路由的註冊順序）落成 NFR1.12：獨立的 `registerVulnNotFound`，在 app.ts 最後、serveStatic 之前；其餘三個次要意見分別落在 NFR4.8（安全整數判斷方式）、NFR4.6（`javascript:` 測試）。

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
