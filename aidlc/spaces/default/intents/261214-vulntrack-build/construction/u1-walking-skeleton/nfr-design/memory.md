<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-14 — 單機單程序，熔斷、重試、負載平衡、SLI／SLO、追蹤都不適用；各設計文件明寫不做的理由。

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-14 — 追溯工具只列出效能、資安、擴充性、可靠性的 NFR 編號；NFR2.x、NFR8.x、NFR9.x 未列入 upstream_ids，但已在 observability-design.md 與 logical-components.md 處理。

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-14 — 補欄位以 Drizzle schema 為唯一來源自寫 ensureSchema（Q1），不用 drizzle-kit push，換來「不刪不改」的保證，代價是 U1 多寫一個小模組。
- 2026-12-14 — 加 secureHeaders 與 script-src 'none' 的 CSP（Q2）；之後若要前端 script 需在 createApp 放寬。
- 2026-12-14 — Logger 事件用固定欄位型別（Q3），從型別上排除自由文字，token 不外流可被測試證明。
- 2026-12-14 — SQLite 開 WAL 與 foreign_keys；data/ 整個目錄進 .gitignore。

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
