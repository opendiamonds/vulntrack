# U3 u3-status-rules 的技術選擇（NFR Requirements）

> 來源：`construction/u3-status-rules/functional-design/functional-spec.md` §2、`rules.md`、`inception/requirements-analysis/requirements.md`、`inception/contract-design/contract-summary.md`（C4，名稱改以主線 C6 為準）、團隊實務（`team.md`）、專案規則（`project.md`）。
>
> 技術棧由團隊固定。U3 沿用 U1、U2 的選擇，不新增套件。

| 項目 | 選擇 | 理由 | 來源 |
|------|------|------|------|
| 程式位置 | `src/contracts/statusWorkflow.ts`（介面）、`src/status/statusWorkflow.ts`（實作）、`src/status/statusWorkflowMessages.ts`（繁中訊息） | 主線契約 C6 指定介面檔；實作與訊息分檔，同 U1 的 `src/triage/` | functional-spec.md §2 |
| 結果型別 | 既有 `src/contracts/result.ts` 的 `Result`、`ok`、`fail`，失敗分支新增可選 `reasons` | Functional Design Q2 B | rules.md BR7.4 |
| 轉換表 | 以 `Record<VulnStatus, readonly VulnStatus[]>` 常數表示人的轉換，`checkTransition` 與 `listAllowedTargets` 共用 | 同一張表保證清單與驗證一致 | rules.md BR8.1 |
| 空白判斷 | `String.prototype.trim()`（含全形空白 U+3000、換行） | 內建函式已涵蓋 BR6.6 列的字元 | rules.md BR6.6 |
| 缺值欄位 | U1 的 `missingTriageFields` | 不重寫分級規則 | unit-of-work.md U3 |
| 語言與型別 | TypeScript strict、`noUncheckedIndexedAccess` | 團隊固定 | project.md Mandated |
| 測試 | Vitest 表格式測試（`it.each`），放在 `test/status/` | 團隊固定，與 U1、U2 同一套風格 | team.md Testing Posture |
| 品質關卡 | `npm run check` | 開 PR 前在本機執行 | team.md Way of Working |

## 不採用

- 狀態機套件（例如 XState）：只有五個狀態、六列轉換，常數表就夠了，也不在固定技術棧內。
- 這份工作契約 C4 的 `RuleResult`、`src/domain/`：Functional Design Q1 決定沿用主線。
