/**
 * TriageRules（C5、FR2.1、FR2.2、BR1.1～BR2.5）：純函式，不讀系統時間、不依來源分支（NFR7.1），
 * 不寫 log（NFR2.3）。
 */
import type { IsoDate, Priority } from "../contracts/domain";
import { fail, ok, type Result, type TriageReason } from "../contracts/result";
import {
  triageFields,
  type DueDateInput,
  type PriorityInput,
  type TriageField,
  type TriageRules,
} from "../contracts/triage";
import { addDays, isIsoDate } from "../dates";

/** 各優先級的修補天數（日曆日，BR2.1）。 */
export const dueDays: Readonly<Record<Priority, number>> = {
  P1: 3,
  P2: 14,
  P3: 60,
  P4: 180,
};

/** 各分級欄位是否符合 BR1.1 的缺值定義。 */
const isMissing: Readonly<Record<TriageField, (input: PriorityInput) => boolean>> = {
  severity: (input) => input.severity === null,
  exposure: (input) => input.exposure === "unknown",
  exploitAvailable: (input) => input.exploitAvailable === "unknown",
};

/** BR1.6：依 triageFields 的固定順序列出缺值欄位。 */
export function missingTriageFields(input: PriorityInput): TriageField[] {
  return triageFields.filter((field) => isMissing[field](input));
}

export function computePriority(input: PriorityInput): Priority | null {
  // BR1.1：任一分級欄位缺值 → 待分級；與 missingTriageFields 共用同一個判斷（W1、W2 一致）。
  if (missingTriageFields(input).length > 0) return null;
  const { severity, exposure, exploitAvailable } = input;
  const exposed = exposure === "yes";
  const exploited = exploitAvailable === "yes";
  const criticalOrHigh = severity === "critical" || severity === "high";
  // BR1.2
  if (criticalOrHigh && exposed && exploited) return "P1";
  // BR1.3
  if (severity === "critical" || (severity === "high" && (exposed || exploited))) return "P2";
  // BR1.4
  if (severity === "high" || (severity === "medium" && exposed)) return "P3";
  // BR1.5
  return "P4";
}

export function computeDueDate({
  discoveredOn,
  priority,
}: DueDateInput): Result<IsoDate | null, TriageReason> {
  // BR2.4：先檢查日期，待分級加非法日期也回傳 invalid_date。
  if (!isIsoDate(discoveredOn)) {
    return fail("invalid_date", { discoveredOn: "invalid_date" });
  }
  // BR2.5
  if (priority === null) return ok(null);
  // BR2.2、BR2.3
  return ok(addDays(discoveredOn, dueDays[priority]));
}

export const triageRules: TriageRules = { computePriority, missingTriageFields, computeDueDate };
