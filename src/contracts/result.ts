/**
 * C2 結果物件與原因代碼。預期中的失敗回傳 { ok: false, reason }；
 * 只有程式錯誤（bug、資料庫壞掉）才 throw。各元件只能新增自己的代碼。
 */

/**
 * 失敗分支的 reasons 是可選的完整原因清單（第一項等於 reason），
 * 由 failAll 產生（261214-dev2-priority-rules U3，BR7.4、NFR2.2）；既有的 fail() 不帶這個欄位。
 */
export type Result<T, R> =
  { ok: true; value: T } | { ok: false; reason: R; reasons?: R[]; fields?: Record<string, R> };

export function ok<T>(value: T): { ok: true; value: T } {
  return { ok: true, value };
}

export function fail<R>(
  reason: R,
  fields?: Record<string, R>,
): { ok: false; reason: R; fields?: Record<string, R> } {
  return fields === undefined ? { ok: false, reason } : { ok: false, reason, fields };
}

/**
 * 一次回報多個原因（BR7.4、NFR2.2）：reason 取 reasons[0]；非空陣列型別保證至少一項。
 * fields 為 undefined 時結果不放 fields 鍵。
 */
export function failAll<R>(
  reasons: [R, ...R[]],
  fields?: Record<string, R>,
): { ok: false; reason: R; reasons: R[]; fields?: Record<string, R> } {
  const [reason] = reasons;
  const all: R[] = [...reasons];
  return fields === undefined
    ? { ok: false, reason, reasons: all }
    : { ok: false, reason, reasons: all, fields };
}

/** GitHubSync（C10）。 */
export type GitHubSyncReason = "sync_busy";

/** TriageRules（C5，U1）。 */
export type TriageReason = "invalid_date";

/**
 * StatusWorkflow（C6，由 261214-dev2-priority-rules U3 實作）。
 * status_unchanged 由 U3 新增（BR7.1）；accepted_risk_edit_would_be_p1、cannot_revert_to_unknown 屬 checkEdit（#9）。
 */
export type StatusWorkflowReason =
  | "transition_not_allowed"
  | "status_unchanged"
  | "must_pass_in_progress_and_fixed"
  | "must_be_in_progress_first"
  | "retest_method_required"
  | "reason_required"
  | "p1_cannot_accept_risk"
  | "untriaged_cannot_accept_risk"
  | "accepted_risk_edit_would_be_p1"
  | "closed_locked"
  | "cannot_revert_to_unknown";

/** VulnRegistry（C7）。 */
export type VulnRegistryReason =
  "not_found" | "discovered_after_today" | "invalid_source" | "source_not_editable";

/** IssueLauncher（C11，U13 實作）。 */
export type IssueLauncherReason =
  "untriaged" | "status_not_allowed" | "issue_exists" | "issue_busy" | "issue_unsaved";

/** AppSettings（C14）。 */
export type AppSettingsReason = "github_not_configured" | "security_agent_review_disabled";

/** GitHubClient 的錯誤種類（C4）。 */
export const gitHubErrorKinds = [
  "unauthorized",
  "forbidden",
  "repo_not_found",
  "timeout",
  "other",
] as const;
export type GitHubErrorKind = (typeof gitHubErrorKinds)[number];

/** SecurityAgentReview（C12，U16 實作）。 */
export type SecurityAgentReviewReason =
  "review_running" | "review_failed" | "review_timeout" | "review_output_invalid";

/** zod 驗證的欄位錯誤。 */
export type ValidationReason = "required" | "invalid_format" | "out_of_range";
