<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-14T09:05:36Z — Dependabot 匯入的 sourceKey 取警示網址；`components.md` 資料擁有者說明「GitHub 來源用來源連結」，FR4.4 也以來源連結去重，所以不採 C9 範例中的「警示編號」。
- 2026-12-14T09:05:36Z — `VulnRegistry.create` 在 U1 接受任何 SourceCode 與 TriState；C7 的 NewVulnInput 寫的是表單形狀（manual／aws_security_agent、是／否），但 C10 要求骨架同步經 create 寫入 dependabot＋unknown，所以把表單限制留給 U7 的驗證層。
- 2026-12-14T09:05:36Z — port 3000 被占用時直接結束、不換 port；vision 與 FR8.1 固定 127.0.0.1:3000，換 port 會讓示範與 Issue 內的本機連結失效。沒有另外問人。

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-14T09:05:36Z — 骨架同步的 securityAgentAccountUnset 依 AppSettings 的佔位值判斷，而不是 C10 寫的「U10 版本固定 false、U11 起才有意義」；這樣 AC1.1.3 在 U1 就有交代，代價只有一個布林值。已在 functional-spec 第 11 節請 U10 保留此行為。
- 2026-12-14T09:05:36Z — 種子資料的「處理中」以 create 的種子專用初始狀態寫入，不經 StatusWorkflow（U6 才有），也不產生狀態變更紀錄；限制只有 SeedData 能指定、只能指定 in_progress。

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-14T09:05:36Z — existsBySourceKey 從 U10 提前到 U1（Q1 A），而不是讓假 client 每次回不同編號；骨架的行為因此與正式同步一致，U10 少做一件事。

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-14T09:05:36Z — 骨架同步的 affectedSystem 暫定「套件名稱（manifest 路徑）」，FR4.2 沒有規定；U10 的 DependabotConnector 要確認。
