/**
 * C6 StatusWorkflow：狀態流程規則（FR3.1～FR3.4，由 261214-dev2-priority-rules U3 實作）。
 * 純函式，不碰資料庫、時鐘與網路；只決定允許或拒絕，紀錄內容由寫入端產生（W10）。
 * 輸入刻意不含 source，型別上拿不到來源（NFR7.1）。
 * checkEdit 由 261217-dev2-vuln-forms（Issue #12，主線 U7）新增（US6.2、US2.3、FR4.1、ADR-003、ADR-004）；
 * canOpenIssue（#15）不在 U3 範圍（Q7）。
 */
import type { ChangedBy, Priority, TriState, VulnStatus } from "./domain";
import type { Result, StatusWorkflowReason } from "./result";
import type { PriorityInput } from "./triage";

/** 一次狀態變更的輸入（W8）。 */
export interface TransitionInput {
  current: VulnStatus;
  target: VulnStatus;
  /** 待分級為 null。 */
  priority: Priority | null;
  /** 接受風險、重新開啟時必填；只含空白視為未填（BR6.6）。 */
  reason: string | null;
  /** 改成已關閉時必填；只含空白視為未填（BR6.6）。 */
  retestMethod: string | null;
  changedBy: ChangedBy;
  /** 有傳時，待分級的缺值分級欄位會標在 fields（BR7.4、NFR2.3）。 */
  triage?: PriorityInput;
}

/** 取得允許的下一步的輸入（W9）。 */
export interface AllowedTargetsInput {
  current: VulnStatus;
  priority: Priority | null;
}

/** 狀態選單的一個選項；停用時附原因（BR8.2）。 */
export interface AllowedTarget {
  target: VulnStatus;
  enabled: boolean;
  disabledReason?: StatusWorkflowReason;
}

/**
 * 一次編輯的檢查輸入（C6 checkEdit，Issue #12）。
 * previous 兩欄是編輯前的值，用來判斷「改回未判斷」（ADR-003）。
 */
export interface EditCheckInput {
  current: VulnStatus;
  /** 依編輯後欄位重算的優先級；待分級為 null。 */
  priorityAfterEdit: Priority | null;
  /** 編輯後。 */
  exposure: TriState;
  /** 編輯後。 */
  exploitAvailable: TriState;
  /** 編輯前。 */
  previousExposure: TriState;
  /** 編輯前。 */
  previousExploitAvailable: TriState;
}

export interface StatusWorkflow {
  /** 允許 → ok(undefined)；拒絕 → reason、reasons（第一項等於 reason）與可選的 fields（BR7.1～BR7.5）。 */
  checkTransition(input: TransitionInput): Result<void, StatusWorkflowReason>;
  /** 人可選的下一步，依 vulnStatuses 順序；已關閉為空清單（BR8.1、BR8.2）。 */
  listAllowedTargets(input: AllowedTargetsInput): AllowedTarget[];
  /**
   * 編輯是否允許（FR4.1、ADR-004）：已關閉只回 closed_locked；
   * 否則依序收集 cannot_revert_to_unknown（fields 標出欄位）、accepted_risk_edit_would_be_p1。
   */
  checkEdit(input: EditCheckInput): Result<void, StatusWorkflowReason>;
}
