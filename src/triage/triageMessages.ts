/**
 * TriageRules 的繁中訊息對照（NFR8.1、NFR8.2、BR3.1、BR4.1）。
 * 呼叫端依英文代碼判斷，中文只用來顯示。
 */
import type { TriageReason } from "../contracts/result";
import type { TriageField } from "../contracts/triage";

/** 失敗原因代碼 → 繁中訊息（BR2.4、BR3.1）。 */
export const triageReasonMessages = {
  invalid_date: "發現日期不是有效的日期",
} satisfies Record<TriageReason, string>;

/** 分級欄位 → 繁中名稱（NFR8.2）。 */
export const triageFieldLabels = {
  severity: "嚴重度",
  exposure: "是否對外曝露",
  exploitAvailable: "是否已有公開攻擊程式",
} satisfies Record<TriageField, string>;

/** BR4.1：「缺：」加上以「、」相接的中文欄位名稱；空清單回傳空字串。 */
export function formatMissingFields(fields: readonly TriageField[]): string {
  if (fields.length === 0) return "";
  return `缺：${fields.map((field) => triageFieldLabels[field]).join("、")}`;
}
