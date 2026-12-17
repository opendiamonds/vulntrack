# U1 u1-priority-rules 的技術選擇（NFR Requirements）

> 來源：`inception/requirements-analysis/requirements.md`（§4 限制、NFR1、NFR2）、團隊實務（`team.md` Code Style、Testing Posture）、專案規則（`project.md` Mandated、Forbidden）、`construction/u1-priority-rules/functional-design/functional-spec.md`、`rules.md`、`inception/contract-design/contract-summary.md`、`nfr-requirements-questions.md`。
>
> 技術棧由團隊實務固定，U1 不新增任何套件。下表只說明 U1 用到哪些既有選擇，以及為什麼。

| 項目 | 選擇 | 理由 | 來源 |
|------|------|------|------|
| 語言 | TypeScript（`strict: true`，含 `noUncheckedIndexedAccess`） | 團隊固定；型別能擋下不合法的分級值（Functional Design Q7） | project.md Mandated、NFR2 |
| 執行環境 | Node.js 24 LTS（`.nvmrc`），`tsx` 直接執行 | 團隊固定 | project.md Mandated |
| 程式位置 | `src/triage/triageRules.ts`（規則）、`src/triage/triageMessages.ts`（中文訊息，新檔）、`src/contracts/triage.ts`（介面）、`src/contracts/result.ts`（結果型別與原因代碼） | 沿用 `main` 的結構（Functional Design Q4）；訊息表只放 U1 的代碼（Q1） | functional-spec.md §5 |
| 日期計算 | 既有的 `src/dates.ts`（`isIsoDate`、`addDays`） | 已以 UTC 做純日曆日運算，跨月、跨年、閏年正確；不引入日期套件 | rules.md BR2.3、BR2.4 |
| 結果型別 | `src/contracts/result.ts` 的 `Result<T, R>`，新增 U1 的原因代碼型別 | 沿用 `main` 的「以結果型別取代例外，代碼與中文訊息分開」 | team.md Code Style、BR3.1 |
| 畫面 | Hono JSX 伺服器端渲染（列表頁 `src/web/routes/list.tsx`） | 團隊固定；不引入前端框架 | project.md Mandated、Forbidden |
| 測試 | Vitest；規則用表格式測試（`it.each`），列表頁用 `app.request()` | 團隊固定 | team.md Testing Posture |
| 品質關卡 | `npm test`、`npx tsc --noEmit`、Prettier、ESLint（`npm run check`） | 開 PR 前在本機執行 | team.md Way of Working |
| 套件管理 | npm | 團隊固定，不用 yarn 或 pnpm | project.md Forbidden |

## 不採用

- 日期套件（例如 date-fns、Luxon）：`src/dates.ts` 已足夠，多一個依賴沒有好處。
- 以例外表示非法日期：違反團隊的錯誤處理實務與 AC2.2.3。
- 另建 `src/domain/`：與 `main` 的 `src/triage/` 重複（Functional Design Q4）。
