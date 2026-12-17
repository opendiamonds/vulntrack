<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

- 2026-12-17T03:45:11Z — U3 是 ui 類 Unit，只產出 functional-spec、frontend-components、traceability；不寫 entities.md／rules.md。`getById` 屬於 VulnRegistry 的唯讀操作，在 functional-spec 中以工作流程描述，不另立業務規則編號。
- 2026-12-17T03:45:11Z — 依 Q4=B，萬用 404 路由必須在 app.ts 最後註冊（serveStatic 之前），且 U7 的 `GET /vulns/new` 要註冊在 `/vulns/:id` 之前；這兩點寫進 functional-spec 給後續 Unit。

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

- 2026-12-17T03:45:11Z — Q1 選 B（尚無紀錄），所以 S2-a 的「建立（新發現）」列不在 U3 做；AC6.3.1 的狀態變更紀錄與逾期一樣在追蹤表標 Deferred（Q5=B）給 U6／U5，詳細頁其餘欄位標 OK。

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
