/**
 * StatusWorkflow 的繁中訊息對照（BR9.2、NFR8.1）。
 * 呼叫端依英文代碼判斷，中文只用來顯示；內容照 functional-design/rules.md 的代碼 → 訊息表。
 */
import type { StatusWorkflowReason } from "../contracts/result";

/** 失敗原因代碼 → 繁中訊息。 */
export const statusWorkflowMessages = {
  closed_locked: "已關閉的漏洞不能再變更狀態",
  status_unchanged: "狀態沒有改變",
  must_pass_in_progress_and_fixed: "需先經過「處理中」「已修復」才能關閉",
  must_be_in_progress_first: "需先改成「處理中」才能改成「已修復」",
  transition_not_allowed: "不允許這個狀態變更，請從允許的下一步中選擇",
  retest_method_required: "請填寫複測方式",
  reason_required: "請填寫理由",
  p1_cannot_accept_risk: "P1 漏洞不允許接受風險",
  untriaged_cannot_accept_risk: "待分級的漏洞要先補齊分級欄位，才能接受風險",
  // checkEdit 的代碼（Issue #12：AC6.2.4、AC2.3.5、FR4.2）。closed_locked 與改狀態共用，
  // 編輯頁另用表單訊息「已關閉的漏洞不能編輯」。
  accepted_risk_edit_would_be_p1: "P1 漏洞不允許接受風險，請先重新開啟",
  cannot_revert_to_unknown: "已修復或接受風險的漏洞不能改回未判斷",
} as const satisfies Record<StatusWorkflowReason, string>;
