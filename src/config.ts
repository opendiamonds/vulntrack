/**
 * 程式內的固定設定（不是機密；機密只放 .env）。
 */

/** AWS Security Agent 帳號名稱的佔位值；以它判斷「尚未設定」。 */
export const securityAgentAccountPlaceholder = "aws-security-agent-account-placeholder";

/**
 * AWS Security Agent 在 PR 留審查意見時使用的帳號名稱。
 * TODO(Issue #23)：確認正式帳號名稱後填入；在那之前同步結果會顯示「尚未設定」提示。
 */
export const securityAgentAccountName: string = securityAgentAccountPlaceholder;
