/**
 * StatusWorkflow（C6、FR3.1～FR3.4、BR6.1～BR9.3）：狀態流程規則的純函式。
 * 不讀時鐘、不存取資料庫與網路、不依漏洞來源分支（NFR1.1、NFR7.1），不寫 log（NFR2.4）。
 * 拒絕結果只帶代碼與欄位名，不帶理由或複測方式的文字（NFR2.4）。
 * checkEdit 由 261217-dev2-vuln-forms（Issue #12）新增：US6.2 AC6.2.4、AC6.2.5，US2.3 AC2.3.5，
 * FR4.1、functional-spec FS5～FS8、ADR-003、ADR-004。
 */
import type { TriState, VulnStatus } from "../contracts/domain";
import { failAll, ok, type Result, type StatusWorkflowReason } from "../contracts/result";
import type {
  AllowedTarget,
  AllowedTargetsInput,
  EditCheckInput,
  StatusWorkflow,
  TransitionInput,
} from "../contracts/statusWorkflow";
import { missingTriageFields } from "../triage/triageRules";

/**
 * 人（person）可做的轉換，共 7 組 (current → target)，目標依 vulnStatuses 順序（BR6.1、BR8.1）。
 * checkTransition 與 listAllowedTargets 都只讀這張表（NFR1.3）。
 */
export const personTransitions: Readonly<Record<VulnStatus, readonly VulnStatus[]>> = {
  new: ["in_progress", "risk_accepted"],
  in_progress: ["fixed", "risk_accepted"],
  fixed: ["closed", "risk_accepted"],
  closed: [],
  risk_accepted: ["in_progress"],
};

/** 同步（sync）只能從這些狀態改成已修復（BR6.2）。 */
export const syncFromStatuses: ReadonlySet<VulnStatus> = new Set<VulnStatus>([
  "new",
  "in_progress",
]);

/** 同步改成已修復時，寫入端一律使用的固定理由（BR9.1、Q8 A）。 */
export const syncFixedReason = "關聯 Issue 已由合併的 PR 關閉";

/** BR6.6：null 或只含空白字元（空格、Tab、換行、全形空白 U+3000）視為未填。 */
export function isBlank(text: string | null): boolean {
  return text === null || text.trim() === "";
}

/** BR7.2：人的變更不在表內時的單一原因。 */
function notInTableReason(current: VulnStatus, target: VulnStatus): StatusWorkflowReason {
  if (current === "new" && target === "closed") return "must_pass_in_progress_and_fixed";
  if (current === "new" && target === "fixed") return "must_be_in_progress_first";
  return "transition_not_allowed";
}

export function checkTransition(input: TransitionInput): Result<void, StatusWorkflowReason> {
  const { current, target, priority, reason, retestMethod, changedBy, triage } = input;

  // BR7.1：已關閉（含 target 也是 closed）優先於沒有改變。
  if (current === "closed") return failAll(["closed_locked"]);
  if (target === current) return failAll(["status_unchanged"]);

  // BR6.2、BR7.3：同步只允許新發現、處理中改成已修復；理由與複測方式不檢查。
  if (changedBy === "sync") {
    if (target === "fixed" && syncFromStatuses.has(current)) return ok(undefined);
    return failAll(["transition_not_allowed"]);
  }

  // BR7.2：不在表內只回一個原因，不檢查必填欄位。
  if (!personTransitions[current].includes(target)) {
    return failAll([notInTableReason(current, target)]);
  }

  // BR7.4：表內的變更收集全部違反；優先級相關在前、必填欄位在後。
  const reasons: StatusWorkflowReason[] = [];
  const fields: Record<string, StatusWorkflowReason> = {};

  if (target === "risk_accepted") {
    // BR6.4
    if (priority === "P1") {
      reasons.push("p1_cannot_accept_risk");
    } else if (priority === null) {
      reasons.push("untriaged_cannot_accept_risk");
      // NFR2.3：只有傳了 triage 時才標出缺值的分級欄位。
      if (triage !== undefined) {
        for (const field of missingTriageFields(triage)) {
          fields[field] = "untriaged_cannot_accept_risk";
        }
      }
    }
  }

  // BR6.4（接受風險）、BR6.5（risk_accepted → in_progress，重新開啟）。
  const needsReason =
    target === "risk_accepted" || (current === "risk_accepted" && target === "in_progress");
  if (needsReason && isBlank(reason)) {
    reasons.push("reason_required");
    fields.reason = "reason_required";
  }

  // BR6.3
  if (target === "closed" && isBlank(retestMethod)) {
    reasons.push("retest_method_required");
    fields.retestMethod = "retest_method_required";
  }

  // BR7.5
  const [first, ...rest] = reasons;
  if (first === undefined) return ok(undefined);
  return Object.keys(fields).length === 0
    ? failAll([first, ...rest])
    : failAll([first, ...rest], fields);
}

export function listAllowedTargets({ current, priority }: AllowedTargetsInput): AllowedTarget[] {
  // BR8.1：與 checkTransition 同一張表；只限同步的 new → fixed 不列。
  return personTransitions[current].map((target): AllowedTarget => {
    // BR8.2：必填欄位不影響清單，只有優先級會停用接受風險。
    if (target === "risk_accepted" && priority === "P1") {
      return { target, enabled: false, disabledReason: "p1_cannot_accept_risk" };
    }
    if (target === "risk_accepted" && priority === null) {
      return { target, enabled: false, disabledReason: "untriaged_cannot_accept_risk" };
    }
    return { target, enabled: true };
  });
}

/** 不能把已判斷的曝露／攻擊程式改回「未判斷」的狀態（FS6）。 */
export const noRevertStatuses: ReadonlySet<VulnStatus> = new Set<VulnStatus>([
  "fixed",
  "risk_accepted",
]);

/** 由「是／否」改成「未判斷」。 */
function isRevertedToUnknown(previous: TriState, next: TriState): boolean {
  return previous !== "unknown" && next === "unknown";
}

export function checkEdit(input: EditCheckInput): Result<void, StatusWorkflowReason> {
  const { current, priorityAfterEdit } = input;

  // FS5、ADR-004：已關閉只回一個原因，不再檢查其他。
  if (current === "closed") return failAll(["closed_locked"]);

  const reasons: StatusWorkflowReason[] = [];
  const fields: Record<string, StatusWorkflowReason> = {};

  // FS6：已修復、接受風險不能改回未判斷；兩欄都改回時原因只收一次、兩欄都標。
  if (noRevertStatuses.has(current)) {
    if (isRevertedToUnknown(input.previousExposure, input.exposure)) {
      fields.exposure = "cannot_revert_to_unknown";
    }
    if (isRevertedToUnknown(input.previousExploitAvailable, input.exploitAvailable)) {
      fields.exploitAvailable = "cannot_revert_to_unknown";
    }
    if (Object.keys(fields).length > 0) reasons.push("cannot_revert_to_unknown");
  }

  // FS7：接受風險的漏洞編輯後變 P1 → 拒絕；不帶 fields（畫面連到 #field-exposure）。
  if (current === "risk_accepted" && priorityAfterEdit === "P1") {
    reasons.push("accepted_risk_edit_would_be_p1");
  }

  // FS8：依上述順序全部列出。
  const [first, ...rest] = reasons;
  if (first === undefined) return ok(undefined);
  return Object.keys(fields).length === 0
    ? failAll([first, ...rest])
    : failAll([first, ...rest], fields);
}

export const statusWorkflow: StatusWorkflow = { checkTransition, listAllowedTargets, checkEdit };
