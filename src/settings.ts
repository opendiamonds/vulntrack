/**
 * AppSettings 與 Clock（C14）。
 *
 * token 的流向（NFR3.2）：src/server.ts 從 .env 讀出 { token, repo } 後，同一份值分別交給
 * createSettings 與 GitHubClient 的建立函式。AppSettings 只用 token 判斷「是否已設定」，
 * 不保存 token 本身，也沒有任何取 token 的方法；JSON.stringify 或紀錄時都印不出 token。
 */
import type { AppSettings, Clock } from "./contracts/settings";
import { fail, ok } from "./contracts/result";
import { securityAgentAccountName, securityAgentAccountPlaceholder } from "./config";
import { localDateOf } from "./dates";

export interface SettingsInput {
  token: string | undefined;
  repo: string | undefined;
  /** 預設取 src/config.ts 的值；測試可指定。 */
  securityAgentAccountName?: string;
  /** 漏洞分析代理是否啟用，預設 false（261217-analysis-agent FR1.1）。 */
  analysisAgentEnabled?: boolean;
}

export function createSettings({
  token,
  repo,
  securityAgentAccountName: accountName = securityAgentAccountName,
  analysisAgentEnabled = false,
}: SettingsInput): AppSettings {
  const trimmedRepo = repo?.trim() ?? "";
  // 只留下布林值；token 本身不存在任何物件屬性或閉包變數中。
  const configured = (token?.trim() ?? "") !== "" && trimmedRepo !== "";
  return {
    github: () => (configured ? ok({ repo: trimmedRepo }) : fail("github_not_configured")),
    securityAgentAccount: () => ({
      name: accountName,
      isPlaceholder: accountName === securityAgentAccountPlaceholder,
    }),
    securityAgentReview: () => fail("security_agent_review_disabled"),
    analysisAgentEnabled: () => analysisAgentEnabled,
  };
}

/** 正式執行時的 Clock：本機今天。 */
export const systemClock: Clock = {
  today: () => localDateOf(new Date()),
};

/** 固定日期的 Clock（測試與重現用）。 */
export function fixedClock(today: string): Clock {
  return { today: () => today };
}
