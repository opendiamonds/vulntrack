/**
 * C10 GitHubSync。U1 為最小實作 skeletonSync；U10 換成正式實作，介面不變。
 * 先把所有 GitHub 資料取回到記憶體，任何一次呼叫失敗就結束、不寫入（ADR-004）。
 */
import type { IsoDate } from "./domain";
import type { GitHubErrorKind, GitHubSyncReason, Result } from "./result";

export interface SyncSummary {
  added: number;
  /** U1 固定為 0（U12 起才有意義）。 */
  fixed: number;
  securityAgentAccountUnset: boolean;
}

export type SyncFailureReason = GitHubErrorKind | "github_not_configured" | GitHubSyncReason;

export interface GitHubSync {
  run(today: IsoDate): Promise<Result<SyncSummary, SyncFailureReason>>;
}
