# Code Generation Plan Approval

AI-DLC writes this file when it asks you to approve the plan. To answer here
instead of in chat, write your answer after `[Answer]:` and tell me in chat when you are done.

## Plan Approval

Approve the code plan for u1-priority-rules?

- Builds: 補齊優先級規則的缺值欄位清單、讓期限計算對非法日期回傳結果物件，並讓列表頁顯示待分級缺哪些欄位
- Touches: `src/contracts/result.ts`、`src/contracts/triage.ts`、`src/triage/triageRules.ts`、新檔 `src/triage/triageMessages.ts`、`src/registry/vulnRegistry.ts`、`src/web/routes/list.tsx`，以及 `test/triage/`...
- Tests: 約 30 個 Vitest 單元測試（16 列表格、期限邊界、非法日期、缺值清單、來源中立、訊息對照）加 1 個列表頁 `app.request()` 測試
- > 依據：`functional-design/`（W1～W5、BR1.1～BR4.1）、`nfr-requirements/security-requirements.md`（NFR1.1～NFR8.3）、`nfr-design/security-design.md`（§2～§5，主路徑）。
- > 路徑：人已確認彥志同意，走**主路徑**（`computeDueDate` 改回傳 `Result`，同一個 PR 改 `VulnRegistry` 與列表頁，PR 標出由彥志審閱）。

Full plan: aidlc/spaces/default/intents/261214-dev2-priority-rules/construction/u1-priority-rules/code-generation/code-generation-plan.md
Test instructions: aidlc/spaces/default/intents/261214-dev2-priority-rules/construction/u1-priority-rules/code-generation/unit-test-instructions.md

[Approval Fingerprint]: sha256:v3:78c34e546c1256ee096697bcf24f111f83011ac19a36b0b5344737f25dbdea08
[Planned Source]: 2aeea01722ca4890d97660a8fc7de1e9fad411aa87f1b42d6685e09665d0f543

- A. Approve Plan
- B. Request Changes
- C. I'll edit the files

[Answer]: A. Approve Plan
