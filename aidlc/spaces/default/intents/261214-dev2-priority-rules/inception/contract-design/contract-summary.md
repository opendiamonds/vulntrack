# Dev 2 規則模組的契約摘要（Issue #6～#8）

> 來源：
> - `contract-design-questions.md`：Q1（A. 共用一個結果型別）、Q2（A. 只從 `index.ts` 匯入）、Q3（A. 新增的部分可以直接做）。
> - `units-generation/unit-of-work.md`、`unit-of-work-dependency.md`。
> - `domain-design/components.md`、`decisions.md` 的 ADR-002～ADR-005。
> - `requirements-analysis/requirements.md`。
>
> 整合方式：所有契約都是同一個 TypeScript 程式內的函式呼叫，以型別與函式簽名表示。沒有 HTTP、事件或資料庫契約。
> 名稱規則：下面的函式名稱與型別名稱都是契約。`Vuln`、`StatusChange` 的欄位名稱要等骨架 PR 定案（OQ5），這裡只透過 `Vuln['severity']` 之類的索引型別引用，不另外寫死。

## 契約一覽

| # | Provider Unit | Consumer | Mechanism | Owner |
|---|---------------|----------|-----------|-------|
| C1 | U1 u1-priority-rules | U2、U3、External: VulnWeb（彥志）、External: GitHubSync（金泓） | 共用型別：`RuleResult`、`RuleError` | U1（彥煒） |
| C2 | U1 u1-priority-rules | U2、U3、External: VulnWeb、External: GitHubSync | 函式呼叫：`classify`、`computeDueDate` | U1（彥煒） |
| C3 | U2 u2-overdue | External: VulnWeb、External: GitHubSync | 函式呼叫：`isOverdue` | U2（彥煒） |
| C4 | U3 u3-status-rules | External: VulnWeb、External: GitHubSync | 函式呼叫：`validateStatusChange`、`allowedNextStatuses` | U3（彥煒） |
| C5 | External: VulnData（彥志） | U1、U2、U3 | 共用型別，只用 `import type`：`Vuln`、`StatusChange` | VulnData（彥志） |

- 公開入口：組員一律從 `src/domain/index.ts` 匯入 C1～C4（Q2）。U2、U3 在 `src/domain/` 內部呼叫 U1 時，也只用 C1、C2 列出的函式與型別。
- `src/domain/` 內的檔案只能用 `import type` 取用 C5，不能匯入 `db`、`github`、`hono` 的執行期程式，也不能呼叫 `Date.now()` 或 `new Date()`（ADR-003）。

## C1 共用結果型別（U1 擁有）

```ts
// src/domain/result.ts（由 src/domain/index.ts 匯出）
/** 一個違反項目；field 是有問題的欄位識別字，沒有特定欄位時省略 */
export type RuleError = {
  field?: RuleField;
  message: string; // 繁體中文，可直接顯示給使用者（NFR8）
};

/** 所有規則函式可預期的失敗都以這個型別回傳，不丟例外（ADR-003） */
export type RuleResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: RuleError[] }; // 至少一項

/** 錯誤可以指向的欄位識別字 */
export type RuleField =
  | 'severity'
  | 'internetExposed'
  | 'exploitPublic'
  | 'discoveredOn'
  | 'today'
  | 'status'
  | 'reason'
  | 'retestMethod';
```

- `errors` 依拒絕判斷順序（A24）排列。只回報單一原因的情況，`errors` 只有一項。
- 日期一律是 `YYYY-MM-DD` 日曆日字串（主線 A4、A21）。

## C2 優先級與期限（U1 擁有）

```ts
// src/domain/priority.ts（由 src/domain/index.ts 匯出）
import type { Vuln } from '<共用型別檔，見 OQ-C1>';

export type Priority = 'P1' | 'P2' | 'P3' | 'P4';

export type ClassificationField = 'severity' | 'internetExposed' | 'exploitPublic';

/** 分級只讀這三個欄位；缺值或「未判斷」的表示方式依 OQ5 */
export type ClassificationInput = Pick<Vuln, ClassificationField>;

export type Classification =
  | { kind: 'classified'; priority: Priority }
  | { kind: 'pendingTriage'; missingFields: ClassificationField[] }; // 待分級，至少一項

/** FR2.1、FR2.4：16 種組合對照表；任一欄缺值就是待分級。這個函式不會失敗 */
export function classify(input: ClassificationInput): Classification;

/** 各優先級的天數：P1 3、P2 14、P3 60、P4 180 */
export const remediationDays: Readonly<Record<Priority, number>>;

/**
 * FR2.2：期限 = 發現日期 + 天數，以日曆日計算。
 * 待分級時 value 為 null（沒有期限）。
 * discoveredOn 不合法時回傳 { ok: false, errors: [{ field: 'discoveredOn', message: '發現日期不是有效的日期' }] }
 */
export function computeDueDate(
  discoveredOn: string,
  classification: Classification,
): RuleResult<string | null>;
```

## C3 逾期（U2 擁有）

```ts
// src/domain/overdue.ts（由 src/domain/index.ts 匯出）
import type { Vuln } from '<共用型別檔，見 OQ-C1>';

export type OverdueInput = {
  dueDate: string | null; // computeDueDate 的結果；null = 待分級
  status: Vuln['status'];
};

/**
 * FR2.3：today 晚於 dueDate，且狀態不是「已關閉」「接受風險」時為 true。
 * 期限當天不算逾期；dueDate 為 null 時為 false。
 * today 或 dueDate 不合法時的處理見 OQ-C3（在 U2 的 Functional Design 定案），以 RuleResult 的失敗回傳。
 */
export function isOverdue(input: OverdueInput, today: string): RuleResult<boolean>;
```

## C4 狀態規則（U3 擁有）

```ts
// src/domain/status.ts（由 src/domain/index.ts 匯出）
import type { Vuln, StatusChange } from '<共用型別檔，見 OQ-C1>';

export type ChangeSource = 'user' | 'sync';

export type StatusChangeRequest = {
  vuln: Vuln;               // 目前的漏洞（含狀態與分級欄位）
  to: Vuln['status'];       // 目標狀態
  source: ChangeSource;
  reason?: string;          // 使用者來源才使用；同步來源傳入也忽略
  retestMethod?: string;
  today: string;            // 紀錄日期
};

/** 允許時回傳的紀錄內容；id 與寫入資料庫由呼叫端負責（ADR-002） */
export type StatusChangeDraft = Omit<StatusChange, 'id'>;

/**
 * FR3.1～FR3.4：
 * - 依主線 FR3.1 的六列轉換與 A24 的拒絕判斷順序驗證。
 * - 只有空白的理由或複測方式視為未填。
 * - source 為 'sync' 時，紀錄理由固定為「關聯 Issue 已由合併的 PR 關閉」。
 * - 同步要把「已修復」「已關閉」「接受風險」的漏洞改成已修復時，回傳一般拒絕（ADR-004）。
 */
export function validateStatusChange(req: StatusChangeRequest): RuleResult<StatusChangeDraft>;

/**
 * AC4.7.5、ADR-005：依目前狀態、變更來源與優先級回傳允許的目標狀態。
 * 與 validateStatusChange 使用同一張轉換表；必填欄位不影響這份清單。
 */
export function allowedNextStatuses(vuln: Vuln, source: ChangeSource): Vuln['status'][];
```

## C5 共用型別（VulnData，彥志擁有）

```yaml
# shared-schema：規則模組要求的最小形狀（欄位名稱以骨架 PR 定案為準，OQ5）
Vuln:
  owner: VulnData（彥志，骨架 PR）
  fields_read_by_rules:
    - severity          # Critical | High | Medium | Low，或缺值
    - internetExposed   # 是 | 否 | 未判斷
    - exploitPublic     # 是 | 否 | 未判斷
    - discoveredOn      # YYYY-MM-DD
    - status            # 新發現 | 處理中 | 已修復 | 已關閉 | 接受風險（表示方式依 OQ5）
StatusChange:
  owner: VulnData（彥志，骨架 PR）
  fields_written_by_rules:
    - vulnId
    - fromStatus
    - toStatus
    - changedOn         # = 傳入的 today
    - reason            # 可空
    - retestMethod      # 可空
    - changeSource      # user | sync（A25，骨架 PR 要包含這個欄位）
  fields_owned_by_caller:
    - id
```

## 契約擁有權規則

- **擁有者**：C1～C4 由彥煒（U1～U3）擁有，C5 由彥志擁有。
- **新增**（新函式、新匯出型別、新的可選欄位、`RuleField` 新增值）：可以直接做，在 PR 說明中列出。呼叫端遇到不認得的錯誤欄位或新增的可選欄位時，照常處理，不會壞掉（Q3）。
- **破壞性變更**（改名、刪除、改變既有參數或回傳形狀、改變錯誤訊息的意義）：先和彥志、金泓協調，並在同一個 PR 更新受影響的呼叫端，或約好一起更新（Q3、`team-practices.md`）。
- **C5 的變更**：由彥志主導。依團隊約定，改共用型別前先協調。規則模組只依賴上表列出的欄位。
- **匯入**：只從 `src/domain/index.ts` 匯入。沒有被匯出的檔案屬於內部，可以自由調整（Q2）。

## 錯誤、逾時與重試

- 規則都是純函式，沒有逾時，也不需要重試。
- 可預期的失敗以 `RuleResult` 的失敗回傳；只有程式錯誤（違反型別的輸入）才會變成例外，由呼叫端的一般錯誤處理接住。
- 呼叫端收到失敗時：表單與詳細頁顯示 `message`，並依 `field` 標出欄位；同步看到拒絕就略過、不寫紀錄（ADR-004），也不把輸入內容寫進 log。

## 待決問題

| Contract | Question | Blocks |
|----------|----------|--------|
| C5 | OQ5：`Vuln`、`StatusChange` 的欄位名稱，以及狀態、嚴重度、三態欄位的值怎麼表示（中文字串或英文代碼）；缺值和「未判斷」是不是同一個值 | U1、U2、U3 |
| C2～C5（OQ-C1） | 共用型別放在哪個檔案（例如 `src/types.ts`），要不含執行期程式，`import type` 才不會載入 `db` | U1、U2、U3 |
| C4（OQ-C2） | `allowedNextStatuses` 要不要同時回傳不可選的原因，讓畫面顯示成停用並附說明（Domain Design 審查 R-03）；如果要，屬於新增，可以直接加 | U3 |
| C3（OQ-C3） | `today` 不合法，或早於發現日時，`isOverdue` 怎麼回報 | U2 |
| C4（OQ-C4） | 同步來源要求改成「已修復」以外的狀態時怎麼處理；待分級又缺理由時，兩個原因是否一起回報（Domain Design 審查 R-02） | U3 |
