# U1 u1-priority-rules 的行為規格（Functional Design）

> 實作的故事（`inception/user-stories/stories.md`）：US2.1、US2.2、US2.5（優先級與期限的部分，逾期屬 U2）、主線 US2.3 的規則部分（AC2.1.9）。
> 其他依據：`inception/units-generation/unit-of-work.md`（U1）、`unit-of-work-story-map.md`、`inception/requirements-analysis/requirements.md`（FR2.1、FR2.2、FR2.4、NFR1、NFR2、NFR7、NFR8）、`inception/domain-design/components.md`（PriorityRules）、`inception/contract-design/contract-summary.md`（C1、C2、C5）、`functional-design-questions.md` Q1～Q8。
> 資料形狀的依據是 `entities.md`，規則的依據是 `rules.md`；本文件是流程的依據，並附兩者的衍生檢視。

## 1. 範圍與起點

- `main` 上已經有這個 Unit 的核心：彥志的骨架（`fd8f319`）在 `src/triage/triageRules.ts` 寫好了優先級與期限規則，介面在 `src/contracts/triage.ts`，`VulnRegistry` 寫入漏洞時呼叫它們，列表頁顯示算好的結果。
- 依 Q4，U1 沿用這份程式，只補不足的部分：
  1. 16 列對照表的每一列各有一個表格式測試，另加閏年測試（Q5 A）。
  2. 新增缺值欄位清單（Q5 B，BR1.6）。
  3. 期限規則改成回傳結果物件，非法發現日期回傳 `invalid_date`（Q5 C、Q8，BR2.4）。
  4. 列表頁的待分級列顯示缺哪些欄位（Q3、Q6，BR4.1）。
- 這個 Unit 沒有狀態機：它不擁有有生命週期的實體。狀態流程屬於 U3。

## 2. 流程

### W1 計算優先級（US2.1、AC2.1.1～AC2.1.9）

1. 呼叫端傳入 PriorityInput（嚴重度、是否對外曝露、是否已有公開攻擊程式）。
2. 依 BR1.1 檢查缺值。任一欄缺值 → 回傳 `null`（待分級），結束。
3. 依 BR1.2 → BR1.3 → BR1.4 → BR1.5 的順序比對，回傳第一個符合的優先級。
4. 這個函式不會失敗，介面維持 `main` 現在的 `computePriority`，回傳 `Priority | null`。

### W2 列出缺值欄位（AC2.1.6、AC2.1.9，供 U3 的 AC4.4.5 使用）

1. 呼叫端傳入 PriorityInput。
2. 依序檢查 `severity`、`exposure`、`exploitAvailable`，把符合 BR1.1 缺值定義的欄位加入清單（BR1.6）。
3. 回傳清單；三欄都有值時回傳空清單。W2 的清單不為空，若且唯若 W1 回傳 `null`，兩者一定一致。

### W3 計算期限（US2.2、AC2.2.1～AC2.2.5）

1. 呼叫端傳入 DueDateInput（發現日期、優先級）。
2. 檢查發現日期（BR2.4）。格式不是 `YYYY-MM-DD` 或日期不存在 → 回傳 `{ ok: false, reason: invalid_date, fields: { discoveredOn: invalid_date } }`，結束。不丟例外。
3. 優先級為 `null` → 回傳 `{ ok: true, value: null }`（BR2.5），結束。
4. 依 BR2.1 取得天數，以日曆日加到發現日期上（BR2.2、BR2.3），回傳 `{ ok: true, value: 期限 }`。
5. 優先級改變時，呼叫端用同一個發現日期重新呼叫，期限從發現日起算（AC2.2.2）。

介面變更（Q8）：`computeDueDate` 由回傳 `IsoDate | null` 改成回傳結果物件。這是共用介面的破壞性變更，在同一個 PR 更新 `VulnRegistry` 的呼叫，開工前先取得彥志同意。

### W4 寫入漏洞時算出優先級與期限（呼叫端：VulnRegistry，彥志）

1. `VulnRegistry` 先用自己的驗證擋下格式錯誤或晚於今天的發現日期（`main` 上已有）。
2. 呼叫 W1 取得優先級，再呼叫 W3 取得期限。
3. W3 回傳 `invalid_date` 時，`VulnRegistry` 以既有的欄位錯誤回應呼叫端（`invalid_format`），不寫入。正常情況下第 1 步已經擋下，這是第二道防線。
4. 成功時把優先級與期限一起存下（`main` 上的做法不變）。

### W5 列表頁顯示待分級的缺值欄位（BR4.1）

1. 列表頁顯示每一筆漏洞時，優先級為 `null` 的列照舊顯示「待分級」。
2. 另外呼叫 W2，把清單轉成中文名稱（嚴重度、是否對外曝露、是否已有公開攻擊程式），以「、」相接，顯示成「缺：嚴重度、是否對外曝露」。
3. 列表頁是彥志的檔案：經他同意後在 U1 的 PR 修改，PR 說明標出這部分由他審閱。

## 3. 錯誤處理

| 情況 | 代碼 | 中文訊息 | 處理 |
|------|------|----------|------|
| 發現日期格式錯誤或日期不存在 | `invalid_date` | 發現日期不是有效的日期 | W3 回傳失敗結果；呼叫端依代碼判斷，訊息只用來顯示（BR3.1） |
| 分級欄位缺值 | — | — | 不是錯誤：W1 回傳 `null`，W2 列出缺值欄位 |
| 違反型別的輸入（程式錯誤） | — | — | 由 `tsc` 擋下；執行期才發生時照一般程式錯誤處理（contract-summary.md「錯誤、逾時與重試」） |

- 空字串不會進入規則：表單的 zod 驗證會先擋下，或轉成 `null`（Q7）。
- 規則不寫 log，也不讀系統時鐘（BR3.2）。

## 4. 實體關係（衍生自 `entities.md`）

```mermaid
erDiagram
  Vulnerability ||--|| PriorityInput : "provides triage fields"
  Vulnerability ||--|| DueDateInput : "provides discoveredOn and priority"
  PriorityInput ||--o{ TriageField : "lists missing fields"
  DueDateInput ||--|| DueDateResult : "produces"
  DueDateResult ||--o| TriageReason : "fails with"
```

<!-- Text fallback: Vulnerability 提供 PriorityInput 的三個分級欄位，以及 DueDateInput 的發現日期與優先級；PriorityInput 可列出零到多個缺值的 TriageField；DueDateInput 產生一個 DueDateResult；DueDateResult 失敗時帶一個 TriageReason（invalid_date）。 -->

## 5. 與本工作 Contract Design 的差異（Q4）

| 本工作契約（`contract-summary.md`） | 改以 `main` 為準 | 說明 |
|------------------------------------|------------------|------|
| C1 `RuleResult<T>`、`RuleError { field?, message }` | `src/contracts/result.ts` 的 `Result<T, R>`，失敗為 `{ ok: false, reason, fields? }` | 依 Q1 帶固定代碼；新增 U1 的原因代碼型別，值為 `invalid_date` |
| C1 `RuleField` | `TriageField`：`severity`、`exposure`、`exploitAvailable` | 欄位名稱用 `main` 的 `Vulnerability` 屬性名 |
| C2 `classify` 回傳 `Classification` | `computePriority` 回傳 `Priority \| null`，另加缺值欄位清單函式 | 待分級以 `null` 表示（`src/contracts/domain.ts`），缺值欄位由 W2 提供 |
| C2 `remediationDays` | `main` 上的 `dueDays` | 名稱沿用 `main` |
| C2 `computeDueDate(discoveredOn, classification): RuleResult<string \| null>` | `computeDueDate({ discoveredOn, priority })` 回傳 `Result<IsoDate \| null, 原因代碼>` | 依 Q8 直接改 `main` 的簽名，同 PR 更新 `VulnRegistry` |
| 公開入口 `src/domain/index.ts` | `src/triage/triageRules.ts`、`src/contracts/triage.ts` | 不另建 `src/domain/` |
| C5 `Vuln`、`StatusChange` | `src/contracts/domain.ts` 的 `Vulnerability`、`StatusChange` | OQ5、OQ-C1 已由骨架定案 |

U2、U3 之後依這張對照表呼叫 U1。

## 6. 規則摘要（衍生自 `rules.md`）

| ID | 規則 |
|----|------|
| BR1.1 | 任一分級欄位缺值 → 待分級 |
| BR1.2～BR1.5 | 由上往下比對：P1 → P2 → P3 → P4 |
| BR1.6 | 缺值欄位依固定順序列出 |
| BR2.1～BR2.3 | 天數表；期限 = 發現日 + 天數；只用日曆日 |
| BR2.4 | 非法發現日期 → `invalid_date` |
| BR2.5 | 待分級沒有期限 |
| BR3.1 | 失敗帶固定英文代碼 |
| BR3.2 | 純函式，不依來源分支 |
| BR4.1 | 列表頁待分級列顯示缺哪些欄位 |

## 7. 測試要點（依團隊 test-after，每完成一層就測）

- FR2.1 的 16 列各一個表格式測試（AC2.1.8），以及三種缺值與 AC2.1.9 的補齊情境。
- 缺值欄位清單：單一欄、多欄、三欄都有值時為空清單，且順序固定。
- 期限：四級天數、跨月、跨年、閏年（2028-02-28 + 3 天 → 2028-03-02）、`2026-02-30` 與格式錯誤回傳 `invalid_date` 而不丟例外、待分級回傳 `null`。
- 介面一致（AC2.5.1、AC2.5.3）：同一組輸入用不同來源的漏洞呼叫，結果相同。
- 列表頁：用 `app.request()` 確認待分級列顯示「缺：」與正確的中文欄位名稱。
- 既有測試（`test/triage/triageRules.test.ts`、`VulnRegistry` 相關測試）配合新介面調整後全部通過。
