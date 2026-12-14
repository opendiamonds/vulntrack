/**
 * C4 GitHubClient。U1 定義介面、測試用假 client 與開發用示範資料；U9 以 Octokit 實作。
 * token 與 repo 由建構時注入（C14），不出現在回傳值、錯誤或 log（NFR3）。
 * 每次呼叫逾時 10 秒（NFR5），HTTP 401／403／404 對應 unauthorized／forbidden／repo_not_found。
 */
import type { GitHubErrorKind, Result } from "./result";

/** 一則開啟中的 Dependabot 警示；外部資料，內容不受信任（ADR-003）。 */
export interface DependabotAlert {
  number: number;
  url: string;
  summary: string;
  /** GitHub 給的字串；critical／high／medium／low 以外的值視為未知。 */
  severity: string;
  packageName: string;
  manifestPath: string;
  /** ISO 8601 日期時間。 */
  createdAt: string;
}

export interface ReviewComment {
  id: number;
  url: string;
  author: string;
  body: string;
  pullRequestNumber: number;
  /** ISO 8601 日期時間。 */
  createdAt: string;
}

export interface IssueClosure {
  state: "open" | "closed";
  closedByMergedPr: boolean;
}

export interface CreateIssueInput {
  title: string;
  body: string;
  labels: string[];
}

export interface CreatedIssue {
  number: number;
  url: string;
}

export interface GitHubClient {
  /** 取回所有分頁，只回開啟中的警示。 */
  listOpenDependabotAlerts(): Promise<Result<DependabotAlert[], GitHubErrorKind>>;
  /** 取回所有分頁（U11 依帳號名稱篩選）。 */
  listPullRequestReviewComments(): Promise<Result<ReviewComment[], GitHubErrorKind>>;
  /** U12：Issue 是否被已合併的 PR 關閉。 */
  getIssueClosure(issueNumber: number): Promise<Result<IssueClosure, GitHubErrorKind>>;
  /** U13：label 隨建立 Issue 一起送出。 */
  createIssue(input: CreateIssueInput): Promise<Result<CreatedIssue, GitHubErrorKind>>;
}
