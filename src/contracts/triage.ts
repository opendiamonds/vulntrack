/**
 * C5 TriageRules：純函式，不碰資料庫、不讀系統時間、不依來源分支（NFR7.1）。
 * computePriority、computeDueDate 在 U1；isOverdue 由 U5 新增。
 */
import type { IsoDate, Priority, Severity, TriState } from "./domain";

export interface PriorityInput {
  severity: Severity | null;
  exposure: TriState;
  exploitAvailable: TriState;
}

export interface DueDateInput {
  discoveredOn: IsoDate;
  priority: Priority | null;
}

export interface TriageRules {
  /** 任一項未判斷或 severity 為空 → null（待分級）（FR2.1）。 */
  computePriority(input: PriorityInput): Priority | null;
  /** 發現日期 + 優先級天數；待分級為 null（FR2.2）。 */
  computeDueDate(input: DueDateInput): IsoDate | null;
}
