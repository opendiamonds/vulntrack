/**
 * C5 TriageRules：純函式，不碰資料庫、不讀系統時間、不依來源分支（NFR7.1）。
 * computePriority（FR2.1）、missingTriageFields（BR1.6）、computeDueDate（FR2.2、BR2.4）在 U1；
 * isOverdue（FR2.3、BR5.1～BR5.6）由 261214-dev2-priority-rules U2 實作。
 */
import type { IsoDate, Priority, Severity, TriState, VulnStatus } from "./domain";
import type { Result, TriageReason } from "./result";

export interface PriorityInput {
  severity: Severity | null;
  exposure: TriState;
  exploitAvailable: TriState;
}

export interface DueDateInput {
  discoveredOn: IsoDate;
  priority: Priority | null;
}

/** 逾期判斷的輸入；刻意不含 source，型別上拿不到來源（NFR7.1）。 */
export interface OverdueInput {
  dueDate: IsoDate | null;
  status: VulnStatus;
  today: IsoDate;
}

/** 分級欄位，依缺值清單的固定順序排列（BR1.6）。 */
export const triageFields = ["severity", "exposure", "exploitAvailable"] as const;
export type TriageField = (typeof triageFields)[number];

export interface TriageRules {
  /** 任一項未判斷或 severity 為空 → null（待分級）（FR2.1）。 */
  computePriority(input: PriorityInput): Priority | null;
  /** 依 triageFields 的順序列出缺值的分級欄位；三欄都有值時為空清單（BR1.6）。 */
  missingTriageFields(input: PriorityInput): TriageField[];
  /**
   * 發現日期 + 優先級天數；待分級為 ok(null)（FR2.2、BR2.5）。
   * 發現日期不合法時回傳 invalid_date，不丟例外（BR2.4）。
   */
  computeDueDate(input: DueDateInput): Result<IsoDate | null, TriageReason>;
  /**
   * 今天晚於期限且狀態不是 closed／risk_accepted 時逾期；期限當天不算、待分級不逾期
   * （FR2.3、BR5.1～BR5.5）。today 或非 null 的 dueDate 不合法時丟出 RangeError（BR5.6）。
   */
  isOverdue(input: OverdueInput): boolean;
}
