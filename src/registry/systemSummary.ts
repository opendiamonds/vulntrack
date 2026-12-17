/**
 * 受影響系統彙總的排序（261217-systems-summary FR3，Issue #15 AC3）。
 * 純函式：依 P1、P2、P3、P4、待分級數由多到少；全部相同時依系統名稱的 Unicode 碼位由小到大。
 */
import type { SystemSummary } from "../contracts/registry";

/** 依序比較的計數欄位，數字大的排前面。 */
const countKeys = ["p1", "p2", "p3", "p4", "untriaged"] as const;

/**
 * 依 Unicode 碼位比較，不用 localeCompare（結果不隨語系改變，[Q3]）。
 * 逐一比較碼位而非 UTF-16 code unit，讓 BMP 以外的字元也排在正確位置。
 */
export function compareCodePoints(a: string, b: string): number {
  const left = Array.from(a, (char) => char.codePointAt(0) ?? 0);
  const right = Array.from(b, (char) => char.codePointAt(0) ?? 0);
  const length = Math.min(left.length, right.length);
  for (let i = 0; i < length; i += 1) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return left.length - right.length;
}

export function compareSystemSummaries(a: SystemSummary, b: SystemSummary): number {
  for (const key of countKeys) {
    const diff = b[key] - a[key];
    if (diff !== 0) return diff;
  }
  return compareCodePoints(a.affectedSystem, b.affectedSystem);
}

/** 回傳排好序的新陣列，不改動輸入。 */
export function sortSystemSummaries(summaries: readonly SystemSummary[]): SystemSummary[] {
  return [...summaries].sort(compareSystemSummaries);
}
