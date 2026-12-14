/**
 * TriageRules（C5、BR1.1～BR2.1）：純函式，不讀系統時間、不依來源分支（NFR7.1）。
 */
import type { IsoDate, Priority } from "../contracts/domain";
import type { DueDateInput, PriorityInput, TriageRules } from "../contracts/triage";
import { addDays } from "../dates";

/** 各優先級的修補天數（日曆日，BR2.1）。 */
export const dueDays: Readonly<Record<Priority, number>> = {
  P1: 3,
  P2: 14,
  P3: 60,
  P4: 180,
};

export function computePriority({
  severity,
  exposure,
  exploitAvailable,
}: PriorityInput): Priority | null {
  // BR1.1：任一分級欄位缺值 → 待分級。
  if (severity === null || exposure === "unknown" || exploitAvailable === "unknown") {
    return null;
  }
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

export function computeDueDate({ discoveredOn, priority }: DueDateInput): IsoDate | null {
  if (priority === null) return null;
  return addDays(discoveredOn, dueDays[priority]);
}

export const triageRules: TriageRules = { computePriority, computeDueDate };
