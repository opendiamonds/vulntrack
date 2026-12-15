<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-14T08:08:11Z — 掃描改在 `unit/security-agent-scan` 分支進行；PO 指示。`main` 只有文件、沒有程式，掃描模組只在這條分支上；先把最新 `main` 與本工作紀錄合併進來再掃。

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-14T08:08:11Z — 掃描發現 `ALLOWED_TOOLS` 仍可被濫用：`zip -TT` 可執行任意指令、`aws s3api put-object` 可傳到任意 bucket、`aws securityagent:*` 含刪除類指令；需在 NFR／安全設計階段收斂。
- 2026-12-14T08:08:11Z — A17（不允許任意 shell）與 FR4.9（15 分鐘逾時）尚未依技術驗證更新；finding 無 ID 時的後備去重鍵、候選漏洞的 scanId、掃描紀錄的報告摘要欄位尚未實作。
