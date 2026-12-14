/**
 * 掃描用的外部依賴介面（A17、NFR3、ADR-005）。測試一律注入假實作，不執行真的 git 或 Claude Code。
 */
import type { TargetRepo } from "./targetUrl.js";
import type { ScanFailureKind } from "./types.js";

export interface CloneResult {
  /** 掃描到的 commit SHA */
  commit: string;
}

export interface RepoCloner {
  /** 把預設分支最新版本淺層 clone 到 destDir（destDir 已存在且為空）。 */
  clone(target: TargetRepo, destDir: string, signal: AbortSignal): Promise<CloneResult>;
}

/** runner 在執行過程中得知的 AWS 編號；成功、失敗、逾時都可能帶回（AC3.2.5、AC3.3.2）。 */
export interface RunnerReport {
  codeReviewId?: string;
  awsJobId?: string;
}

export interface RunnerOutput extends RunnerReport {
  /** 報告 JSON 文字（`{"codeReviewId":…,"codeReviewJobId":…,"findingsSummaries":[…]}`） */
  reportText: string;
}

export interface ScanRunner {
  /**
   * 對 repoDir 執行 AWS Security Agent 審查。codeReviewId 是平台記下的既有 code review
   * （第一次掃描為 null，由 plugin 建立）。
   */
  run(repoDir: string, codeReviewId: string | null, signal: AbortSignal): Promise<RunnerOutput>;
}

export type WorkspaceError = "cleanup_refused" | "cleanup_failed";

export type WorkspaceRemoveResult = { ok: true } | { ok: false; error: WorkspaceError };

export type WorkspaceRemoveAllResult =
  { ok: true; removed: number } | { ok: false; error: WorkspaceError };

/** 掃描工作目錄：建立與刪除（真實作用 fs，測試用假的）。 */
export interface ScanWorkspace {
  create(scanId: string): Promise<string>;
  /** 刪除一個工作目錄；路徑不在掃描根目錄之下時不刪，回報 cleanup_refused（AC3.3.3） */
  remove(dir: string): Promise<WorkspaceRemoveResult>;
  /** 清除掃描根目錄下所有殘留的工作目錄（平台啟動時，AC3.3.4） */
  removeAll(): Promise<WorkspaceRemoveAllResult>;
}

/** 依賴失敗時丟出，kind 決定畫面上的原因類別；reported 帶回失敗前已得知的 AWS 編號。 */
export class ScanStepError extends Error {
  constructor(
    readonly kind: Extract<
      ScanFailureKind,
      | "clone_failed"
      | "runner_missing"
      | "runner_failed"
      | "setup_missing"
      | "scan_failed"
      | "code_review_missing"
    >,
    message: string,
    readonly reported: RunnerReport = {},
  ) {
    super(message);
    this.name = "ScanStepError";
  }
}
