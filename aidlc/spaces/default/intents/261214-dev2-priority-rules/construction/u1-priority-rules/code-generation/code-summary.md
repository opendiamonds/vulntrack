# U1 u1-priority-rules 程式產生摘要（Issue #6）

> 依據：`code-generation-plan.md` Step 1～9（主路徑）、`functional-design/`（W1～W5、BR1.1～BR4.1）、`nfr-requirements/security-requirements.md`（NFR1.1～NFR8.3）、`nfr-design/security-design.md`（§2～§5）。
> 方法：test-after，每完成一層就寫並執行該層測試。分支：`unit/priority-rules`。未提交、未 push。

## 變更的檔案

| 檔案 | 變更 | 對應 |
|------|------|------|
| `src/contracts/result.ts` | 新增 `TriageReason = "invalid_date"`；既有值不變 | BR2.4、BR3.1 |
| `src/contracts/triage.ts` | 新增 `triageFields`、`TriageField`；`TriageRules.computeDueDate` 改回傳 `Result<IsoDate \| null, TriageReason>`；新增 `missingTriageFields` | BR1.6、BR2.4、NFR2.1 |
| `src/triage/triageRules.ts` | 新增 `missingTriageFields`；`computePriority` 的缺值判斷改用它；`computeDueDate` 先 `isIsoDate` 檢查，回傳結果物件 | W1～W3、BR1.1～BR2.5、NFR2.2、NFR7.1 |
| `src/triage/triageMessages.ts`（新檔） | `triageReasonMessages`、`triageFieldLabels`（皆 `satisfies`）、`formatMissingFields` | NFR8.1、NFR8.2、BR4.1 |
| `src/registry/vulnRegistry.ts`（彥志） | 取 `computeDueDate` 的結果；失敗時回傳既有的 `invalid_format`，不寫入 | W4 |
| `src/web/routes/list.tsx`（彥志） | 待分級列於標籤後加 `<span class="priority-missing" data-testid="missing-fields">缺：…</span>` | W5、BR4.1 |
| `test/triage/triageRules.test.ts` | 改寫：16 列表格、三種缺值與全缺、缺值清單順序與一致性、期限（含閏年、平年）、非法日期、來源中立 | NFR1.2、NFR1.3、NFR7.1 |
| `test/triage/triageMessages.test.ts`（新檔） | 原因訊息、欄位名稱、`formatMissingFields` 單欄／多欄／空清單 | NFR8.1、NFR8.2 |
| `test/web/listMissingFields.test.ts`（新檔） | `app.request("/")`：待分級列含「缺：嚴重度、是否對外曝露」，已分級列沒有 `missing-fields` | BR4.1、NFR8.2 |

不新增資料表、欄位或套件；`public/style.css` 未改。

## 主要決定

- `computePriority` 與 `missingTriageFields` 共用同一個缺值判斷（`isMissing` 對照表），保證「清單不為空 ⇔ 待分級」。
- `computeDueDate` 先檢查日期再看優先級，所以「待分級加非法日期」也回傳 `invalid_date`（BR2.4）。
- `VulnRegistry` 已在前面以 `isIsoDate` 擋下非法日期，`computeDueDate` 的失敗分支是第二道防線，沿用既有代碼 `invalid_format`，不新增 `VulnRegistryReason`。
- 列表頁沒有新增樣式，缺值文字沿用預設文字樣式。

## 測試結果

| 指令 | 結果 |
|------|------|
| `npx vitest run test/triage`（Step 1 基準，改動前） | 1 檔、21 個通過 |
| `npx vitest run test/triage`（Step 5） | 2 檔、48 個通過 |
| `npx vitest run test/registry`（Step 6） | 1 檔、14 個通過 |
| `npx vitest run test/web/listMissingFields.test.ts test/web/app.test.ts`（Step 8） | 2 檔、15 個通過 |
| `npm run check`（tsc、ESLint、Prettier、`npm test`） | 全部通過；18 檔、286 個測試通過 |

`grep` 檢查 `src/triage/` 沒有 `console.` 與 `any`。

## PR 說明草稿

```markdown
## 優先級與修補期限規則（U1）

Closes #6

- 補齊 FR2.1 的 16 列表格式測試與三種缺值測試。
- 新增 `missingTriageFields`，列表頁的待分級列顯示「缺：嚴重度、是否對外曝露」等缺值欄位。
- `computeDueDate` 對非法發現日期回傳 `{ ok: false, reason: "invalid_date" }`，不再丟出例外。

### 請彥志審閱

- `src/registry/vulnRegistry.ts`：改用 `computeDueDate` 的結果物件，失敗時回傳既有的 `invalid_format`。
- `src/web/routes/list.tsx`：待分級列加上缺值欄位文字。

### 審查檢查清單（security-design.md §5）

- [ ] `src/triage/` 沒有 `console.`、沒有引入 logger。
- [ ] 失敗結果只有 `ok`、`reason`、`fields`，沒有回傳輸入原文。
- [ ] 規則函式的參數不含 `source`。
- [ ] 沒有 `any`；`triageMessages.ts` 用 `satisfies` 檢查完整。
- [ ] `src/contracts/` 只新增型別，沒有改既有值。
- [ ] PR 標出彥志為 `VulnRegistry` 與列表頁的審閱者。

### 驗證

- `npm run check` 全部通過（286 個測試）。
```
