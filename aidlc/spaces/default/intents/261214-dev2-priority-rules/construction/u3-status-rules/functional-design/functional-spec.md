# U3 u3-status-rules 的功能規格（Functional Design）

> 來源：`inception/units-generation/unit-of-work.md`（U3）、`inception/units-generation/unit-of-work-story-map.md`、`inception/user-stories/stories.md`（US4.3、US4.4、US4.5、US4.6、US4.7）、`inception/requirements-analysis/requirements.md`（FR3.1～FR3.4、NFR1、NFR2、NFR7、NFR8、A24、A25）、`inception/domain-design/components.md`（StatusRules）、`inception/contract-design/contract-summary.md`（C4，名稱改以主線 C6 為準）、主線契約 C2、C6、`entities.md`、`rules.md`、`functional-design-questions.md` Q1～Q8。
>
> 這個 Unit 實作的故事：US4.3、US4.4、US4.5、US4.6（規則部分）、US4.7（`stories.md`）。

## 1. 範圍

- **包含**：`checkTransition`、`listAllowedTargets`、同步固定理由常數 `syncFixedReason`、原因代碼的繁中訊息對照，以及它們的測試。
- **不包含**：
  - 寫入狀態與 `StatusChange` 紀錄（主線 `VulnRegistry.changeStatus`、同步回寫 `markFixedBySync`）。依 Q4 B，紀錄內容（前後狀態、日期 = 今天、`changedBy`、理由或複測方式）由寫入端產生。
  - 改狀態的畫面與詳細頁（彥志）、同步偵測 PR 關閉（金泓）。
  - 主線 C6 的 `checkEdit`（#9）與 `canOpenIssue`（#15）（Q7）。

### 對已核准需求的調整（Q4 B、Q8 A）

需求 FR3.4 與假設 A25 原本寫「規則模組只產生紀錄的內容」、「同步理由由規則模組固定產生」。本設計改為：規則模組只決定允許或拒絕，並匯出 `syncFixedReason`；寫入端產生紀錄內容，且同步紀錄一律使用 `syncFixedReason`。AC4.6.1、AC4.6.2、AC4.6.3、AC4.6.6 與主線 AC4.2.1 的紀錄內容，改由寫入端驗收（`traceability.json` 標 N/A）。

## 2. 介面

放在主線 C6 指定的位置（Q1）：

- `src/contracts/statusWorkflow.ts`：`TransitionInput`、`AllowedTarget`、`StatusWorkflow` 介面（`checkTransition`、`listAllowedTargets`）。
- `src/status/statusWorkflow.ts`：實作、`syncFixedReason`、`statusWorkflow` 物件。
- `src/status/statusWorkflowMessages.ts`：`statusWorkflowMessages`（代碼 → 繁中訊息），寫法同 U1 的 `triageMessages`。
- `src/contracts/result.ts`（彥志的共用檔，開 PR 前先告知）：`StatusWorkflowReason` 新增 `status_unchanged`（Q3）；`Result` 失敗分支新增可選的 `reasons`（Q2 B）。

```ts
// 介面示意（不是實作）
interface TransitionInput {
  current: VulnStatus; target: VulnStatus; priority: Priority | null;
  reason: string | null; retestMethod: string | null; changedBy: ChangedBy;
  triage?: PriorityInput; // 新增：待分級時標出缺值欄位
}
checkTransition(input: TransitionInput): Result<void, StatusWorkflowReason>;
listAllowedTargets(input: { current: VulnStatus; priority: Priority | null }): AllowedTarget[];
const syncFixedReason = "關聯 Issue 已由合併的 PR 關閉";
```

`StatusWorkflow` 只呼叫 U1 的 `missingTriageFields`（有傳 `triage` 時），不呼叫資料庫、時鐘或網路（BR9.3）。

## 3. 狀態機

```mermaid
stateDiagram-v2
  [*] --> new
  new --> in_progress: person
  in_progress --> fixed: person 或 sync
  new --> fixed: 只限 sync
  fixed --> closed: person，必填複測方式
  new --> risk_accepted: person，P2-P4，必填理由
  in_progress --> risk_accepted: person，P2-P4，必填理由
  fixed --> risk_accepted: person，P2-P4，必填理由
  risk_accepted --> in_progress: person，必填理由
  closed --> [*]
```

<!-- Text fallback: new→in_progress（人）；in_progress→fixed（人或同步）；new→fixed（只限同步）；fixed→closed（人，必填複測方式）；new、in_progress、fixed→risk_accepted（人，P2～P4，必填理由）；risk_accepted→in_progress（人，必填理由）；closed 是終止狀態。 -->

## 4. 流程

### W8 檢查一次狀態變更（US4.3～US4.5、US4.7）

1. `current` 是 `closed` → 拒絕 `closed_locked`，只有一個原因（BR7.1）。
2. `target` 等於 `current` → 拒絕 `status_unchanged`，只有一個原因（BR7.1）。
3. `changedBy` 是 `sync`：
   - `target` 是 `fixed` 且 `current` 是 `new` 或 `in_progress` → 允許（BR6.2）；理由、複測方式不檢查。
   - 其他 → 拒絕 `transition_not_allowed`（BR7.3）。
4. `changedBy` 是 `person` 且轉換不在表內 → 只回一個原因：`new→closed` 為 `must_pass_in_progress_and_fixed`，`new→fixed` 為 `must_be_in_progress_first`，其他為 `transition_not_allowed`（BR7.2）。
5. 轉換在表內 → 收集全部違反（BR7.4）：
   - 目標 `risk_accepted`：`priority` 為 P1 → `p1_cannot_accept_risk`；為 `null` → `untriaged_cannot_accept_risk`（有 `triage` 時，缺值欄位各標在 `fields`）；理由未填 → `reason_required`（`fields.reason`）。
   - 目標 `closed`：複測方式未填 → `retest_method_required`（`fields.retestMethod`）。
   - `risk_accepted→in_progress`：理由未填 → `reason_required`。
   - 「未填」依 BR6.6。
6. 沒有違反 → `{ ok: true }`；有違反 → `{ ok: false, reason: reasons[0], reasons, fields }`。

```mermaid
flowchart TD
  A["輸入"] --> B{"current 是 closed?"}
  B -- 是 --> R1["closed_locked"]
  B -- 否 --> C{"target 等於 current?"}
  C -- 是 --> R2["status_unchanged"]
  C -- 否 --> D{"changedBy 是 sync?"}
  D -- 是 --> E{"target 是 fixed 且 current 是 new 或 in_progress?"}
  E -- 是 --> OK["ok"]
  E -- 否 --> R3["transition_not_allowed"]
  D -- 否 --> F{"在 FR3.1 表內?"}
  F -- 否 --> R4["單一原因"]
  F -- 是 --> G["收集全部違反"]
  G --> H{"有違反?"}
  H -- 否 --> OK
  H -- 是 --> R5["reason 加 reasons 加 fields"]
```

<!-- Text fallback: 先看已關閉，再看沒有改變；同步只允許新發現或處理中改成已修復；人的變更不在表內回單一原因；表內則收集全部違反，沒有違反才允許。 -->

### W9 取得允許的下一步（AC4.7.5）

1. 依 `current` 取出表內（人）的目標，照 `vulnStatuses` 順序（BR8.1）；`closed` 回空清單。
2. 目標 `risk_accepted`：P1 → 停用，`p1_cannot_accept_risk`；待分級 → 停用，`untriaged_cannot_accept_risk`（BR8.2）。
3. 其他目標都可選；理由、複測方式等必填欄位不影響清單。
4. 一致性：清單中 `enabled: true` 的目標，只要填好必填欄位，`checkTransition`（person）一定允許；不在清單中或停用的目標，`checkTransition` 一定拒絕。

| current | 清單 |
|---------|------|
| `new` | `in_progress`、`risk_accepted`* |
| `in_progress` | `fixed`、`risk_accepted`* |
| `fixed` | `closed`、`risk_accepted`* |
| `risk_accepted` | `in_progress` |
| `closed` | （空） |

\* P1 或待分級時停用並附原因。

### W10 寫入端的約定（不在 U3 實作，Q4 B、Q8 A）

1. 寫入端先呼叫 `checkTransition`。
2. 拒絕：不寫狀態也不寫紀錄（BR7.5、AC4.6.4）；畫面依 `statusWorkflowMessages[reason]` 顯示訊息，依 `fields` 標欄位；同步則略過那筆。
3. 允許：在同一個交易寫入新狀態與一筆 `StatusChange`，日期為今天；人的變更寫入所填的理由或複測方式，`changedBy = person`；同步寫入 `reason = syncFixedReason`、`changedBy = sync`（BR9.1）。

## 5. 業務規則摘要（衍生自 `rules.md`）

| 群組 | 內容 |
|------|------|
| BR6.x | 轉換表與每列的條件、空白視為未填 |
| BR7.x | 拒絕判斷順序：已關閉／沒有改變 → 同步限制／不在表內 → 表內條件一次回報 |
| BR8.x | 允許的下一步清單與停用原因 |
| BR9.x | 同步固定理由常數、繁中訊息、純函式 |

## 6. 實體關係（衍生自 `entities.md`）

```mermaid
erDiagram
  TransitionInput ||--|| TransitionResult : "checkTransition"
  AllowedTarget }o--|| VulnStatus : "target"
  StatusChange }o--|| Vulnerability : "寫入端產生"
```

<!-- Text fallback: 一個 TransitionInput 對應一個 TransitionResult；每個 AllowedTarget 指向一個狀態；StatusChange 由寫入端產生，屬於一筆漏洞。 -->

## 7. 錯誤處理

| 情況 | 結果 |
|------|------|
| 被規則拒絕 | 回傳 `Result` 失敗，不丟例外 |
| 違反型別的輸入（例如不在列舉內的狀態） | 程式錯誤，交給呼叫端的一般錯誤處理（主線 C2 約定） |
| log | U3 不寫 log，也不把理由、複測方式的內容放進任何訊息 |

## 8. 測試要點（test-after，Minimal）

- FR3.1 每一列允許的轉換各一個（含接受風險三個起點，AC4.4.8、AC4.7.6）；同步 `new→fixed`、`in_progress→fixed`。
- 單一原因：已關閉改任何狀態（AC4.3.5）、`in_progress→in_progress`（AC4.7.3）、`new→closed`（AC4.3.4）、人的 `new→fixed`（AC4.7.2）、其他不在表內（AC4.7.4）。
- 同步：目標不是已修復、從 `fixed`／`closed`／`risk_accepted` 改已修復（Q5）。
- 表內條件：P1（AC4.4.1）、P1 又沒填理由兩個原因都在 `reasons`（AC4.4.6）、待分級並標出缺值欄位（AC4.4.5）、理由或複測方式空白與只含空白（含全形空白、換行）（AC4.3.2、AC4.3.3、AC4.4.3、AC4.4.7、AC4.5.2、AC4.5.3）。
- `listAllowedTargets` 每個狀態一例，加上 P1、待分級的停用；並以測試比對清單與 `checkTransition` 一致。
- 訊息對照涵蓋每個代碼；`syncFixedReason` 等於「關聯 Issue 已由合併的 PR 關閉」。
- 加一個假來源的漏洞跑同一組測試，不需修改（NFR7）。
