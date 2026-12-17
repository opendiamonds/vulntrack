# Code Generation Plan Approval

AI-DLC writes this file when it asks you to approve the plan. To answer here
instead of in chat, write your answer after `[Answer]:` and tell me in chat when you are done.

## Plan Approval

Approve the code plan for u2-overdue?

- Builds: 逾期判斷純函式 `isOverdue({ dueDate, status, today }): boolean`，簽名照主線契約 C5
- Touches: `src/contracts/triage.ts`、`src/triage/triageRules.ts`，新測試檔 `test/triage/isOverdue.test.ts`
- Tests: 約 20 個 Vitest 單元測試（AC2.4.1～AC2.4.4、各狀態、日期邊界、不合法日期、來源中立、與 U1 串接）
- > 依據：`functional-design/`（W6、W7、BR5.1～BR5.6）、`nfr-requirements/security-requirements.md`（NFR1.1～NFR8.1）、`nfr-design/security-design.md`（§2～§5）。
- > 方法：test-after（團隊 Testing Contract）：先實作規則層，再寫並執行該層測試，全綠才完成。
- Already changed before you approved (4 files): .env, data/app.db, data/app.db-shm, data/app.db-wal.

Full plan: aidlc/spaces/default/intents/261214-dev2-priority-rules/construction/u2-overdue/code-generation/code-generation-plan.md
Test instructions: aidlc/spaces/default/intents/261214-dev2-priority-rules/construction/u2-overdue/code-generation/unit-test-instructions.md

[Approval Fingerprint]: sha256:v3:f74f4c6da872d356a96bdf0b2ebed70cd156fbf419e0654c3c4d9bf8edd5da67
[Planned Source]: 4b63824d6c94dc1944c708d1a9d98290f609b71e35589e7d37f4ec41b9ae5aac

- A. Approve Plan
- B. Request Changes
- C. I'll edit the files

[Answer]: A. Approve Plan
