/**
 * C14 AppSettings 與 Clock。
 * github() 只回 repo 名稱；token 只交給 GitHubClient 建構，不外露（NFR3.2）。
 */
import type { IsoDate } from "./domain";
import type { Result } from "./result";

export interface Clock {
  /** 本機今天（YYYY-MM-DD）；測試注入固定日期（NFR1.3）。 */
  today(): IsoDate;
}

export interface GitHubSettings {
  /** owner/name 格式。 */
  repo: string;
}

export interface SecurityAgentAccount {
  name: string;
  isPlaceholder: boolean;
}

export interface SecurityAgentReviewSettings {
  targetDir: string;
}

export interface AppSettings {
  github(): Result<GitHubSettings, "github_not_configured">;
  securityAgentAccount(): SecurityAgentAccount;
  /** 預設關閉（U16 實驗功能）。 */
  securityAgentReview(): Result<SecurityAgentReviewSettings, "security_agent_review_disabled">;
  /** 漏洞分析代理是否啟用；預設關閉，只有 ANALYSIS_AGENT_ENABLED=true 時開啟（261217-analysis-agent FR1.1）。 */
  analysisAgentEnabled(): boolean;
}
