<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-14 — 本專案不部署，可靠性解讀為「資料不被骨架弄壞、預期錯誤不變成 500、測試可重現」，不設 SLA／SLO。

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-14 — CSRF 不檢查（Q1 C），記為已接受的風險；之後在 createApp 一處加檢查即可。
- 2026-12-14 — NFR10 的 1 秒驗收留給 U4／U8（Q2 A），U1 只建索引。
- 2026-12-14 — 讀 .env 用 Node 24 內建 process.loadEnvFile，不另裝 dotenv。

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-14 — U9 合併前要把 .env.example 的假 token 說明換成真 fine-grained token 的設定方式。
