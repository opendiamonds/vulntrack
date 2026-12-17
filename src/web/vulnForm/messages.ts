/**
 * 表單的欄位名稱與「欄位 × 原因代碼 → 繁中訊息」對照（Issue #12：US6.1 AC6.1.3、AC6.1.10，
 * US6.2 AC6.2.2、AC6.2.4，US2.3 AC2.3.5；frontend-components.md「欄位與錯誤訊息」、NFR6.1）。
 * 登錄與規則層只回代碼；這裡把代碼轉成錯誤摘要與欄位旁的文字，規則原因的文字沿用
 * statusWorkflowMessages.ts。
 */
import type { IsoDate } from "../../contracts/domain";
import type { StatusWorkflowReason, ValidationReason } from "../../contracts/result";
import { statusWorkflowMessages } from "../../status/statusWorkflowMessages";
import { formFields, type FieldErrorCode, type FieldErrors, type FormField } from "./schema";

export const fieldLabels: Readonly<Record<FormField, string>> = {
  title: "標題",
  affectedSystem: "受影響系統",
  severity: "嚴重度",
  exposure: "對外曝露",
  exploitAvailable: "已有公開攻擊程式",
  discoveredOn: "發現日期",
  assignee: "處理人",
  source: "來源",
  sourceUrl: "來源連結",
};

const validationMessages: Readonly<Record<FormField, Partial<Record<ValidationReason, string>>>> = {
  title: { required: "請填寫標題", out_of_range: "標題最多 200 字" },
  affectedSystem: { required: "請填寫受影響系統", out_of_range: "受影響系統最多 100 字" },
  severity: { required: "請選擇嚴重度", invalid_format: "嚴重度的值不正確" },
  exposure: { required: "請選擇是否對外曝露", invalid_format: "對外曝露的值不正確" },
  exploitAvailable: {
    required: "請選擇是否已有公開攻擊程式",
    invalid_format: "已有公開攻擊程式的值不正確",
  },
  discoveredOn: {
    required: "請填寫發現日期",
    invalid_format: "請填寫有效的日期（YYYY-MM-DD）",
  },
  assignee: { out_of_range: "處理人最多 100 字" },
  source: { required: "請選擇來源", invalid_format: "來源的值不正確" },
  sourceUrl: {
    invalid_format: "請填寫 http:// 或 https:// 開頭的網址",
    out_of_range: "來源連結最多 2000 字",
  },
};

/** 欄位旁的錯誤文字（不含前綴 ✕）。 */
export function fieldErrorMessage(field: FormField, code: FieldErrorCode, today: IsoDate): string {
  switch (code) {
    case "discovered_after_today":
      return `不能晚於今天（${today}）`;
    case "cannot_revert_to_unknown":
      return statusWorkflowMessages.cannot_revert_to_unknown;
    default:
      return validationMessages[field][code] ?? `${fieldLabels[field]}的值不正確`;
  }
}

/** 錯誤摘要的一項；target 為連結目標欄位，沒有時為純文字。 */
export interface SummaryItem {
  label: string;
  message: string;
  target?: FormField;
}

/** 畫面要用的錯誤：摘要清單與欄位旁的文字。 */
export interface FormErrorView {
  summary: SummaryItem[];
  fieldMessages: Partial<Record<FormField, string>>;
}

/** 接受風險變 P1 的摘要標籤與連結目標（interaction-spec 錯誤摘要）。 */
export const priorityLabel = "優先級";
export const acceptedRiskP1Target: FormField = "exposure";

/**
 * 組出錯誤畫面（FS8）：欄位原因依表單由上到下；再接「不可改回未判斷」（每個被改回的欄位一項）、
 * 「接受風險變 P1」（連到對外曝露）。closed_locked 不在這裡（S3-closed 另外顯示）。
 */
export function buildErrorView(
  fieldErrors: FieldErrors,
  ruleReasons: readonly StatusWorkflowReason[],
  today: IsoDate,
): FormErrorView {
  const summary: SummaryItem[] = [];
  const revertItems: SummaryItem[] = [];
  const fieldMessages: Partial<Record<FormField, string>> = {};
  for (const field of formFields) {
    const code = fieldErrors[field];
    if (code === undefined) continue;
    const message = fieldErrorMessage(field, code, today);
    fieldMessages[field] = message;
    const item = { label: fieldLabels[field], message, target: field };
    if (code === "cannot_revert_to_unknown") revertItems.push(item);
    else summary.push(item);
  }
  summary.push(...revertItems);
  if (ruleReasons.includes("accepted_risk_edit_would_be_p1")) {
    summary.push({
      label: priorityLabel,
      message: statusWorkflowMessages.accepted_risk_edit_would_be_p1,
      target: acceptedRiskP1Target,
    });
  }
  return { summary, fieldMessages };
}

/** 已關閉不能編輯（S3-closed；FS5、AC6.2.5）。 */
export const closedLockedMessage = "已關閉的漏洞不能編輯";
