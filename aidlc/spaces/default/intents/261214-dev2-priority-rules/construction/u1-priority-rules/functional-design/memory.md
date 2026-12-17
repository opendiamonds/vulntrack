<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-17T02:12:57Z — 把 `src/triage/` 視為 Dev 2 的 TriageRules 元件；`team.md` 寫的檔案範圍是 `src/domain/`，但骨架把規則放在 `src/triage/`，且 `src/contracts/domain.ts` 註明改分級列舉要經 Dev 2 同意，因此 U1 在 `src/triage/` 補程式，不另建 `src/domain/`。
- 2026-12-17T02:12:57Z — AC2.3.2 由 traceability 工具從 AC2.1.9 的文字帶出，視為同一條待分級補齊條件，對到 BR1.1。

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-17T02:12:57Z — 依 Q4 偏離本工作的 Contract Design C1、C2：不做 `classify`、`RuleResult`、`src/domain/index.ts`，改沿用 `main` 的 `computePriority`、`computeDueDate`、`Result`；對照表寫在 functional-spec.md §5。原因是骨架在契約定案後先合併，另做一套會重複。
- 2026-12-17T02:12:57Z — 既有問題檔在 Q1～Q3 之後補了 Q4～Q8，因為 `main` 的現況讓原本的三題不足以決定設計；沒有改寫或重排原本的題目。

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-17T02:12:57Z — Q8 選直接改 `computeDueDate` 的簽名（破壞性），而不是另加 `tryComputeDueDate`；換來單一介面，代價是要改彥志的 `VulnRegistry`，開工前要取得他同意。

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-17T02:12:57Z — 彥志是否同意 U1 的 PR 修改 `VulnRegistry`（Q8）與列表頁（Q6），要在 Code Generation 開工前確認。
