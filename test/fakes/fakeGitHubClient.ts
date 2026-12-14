import type {
  CreatedIssue,
  DependabotAlert,
  GitHubClient,
  IssueClosure,
  ReviewComment,
} from "../../src/contracts/github";
import type { GitHubErrorKind, Result } from "../../src/contracts/result";

/** 每個操作的回傳值，由測試設定（C4）。不連網路、不呼叫真的 GitHub。 */
export interface FakeGitHubResponses {
  dependabotAlerts: Result<DependabotAlert[], GitHubErrorKind>;
  reviewComments: Result<ReviewComment[], GitHubErrorKind>;
  issueClosure: Result<IssueClosure, GitHubErrorKind>;
  createdIssue: Result<CreatedIssue, GitHubErrorKind>;
}

export interface FakeGitHubClient extends GitHubClient {
  responses: FakeGitHubResponses;
  calls: {
    listOpenDependabotAlerts: number;
    listPullRequestReviewComments: number;
    getIssueClosure: number[];
    createIssue: number;
  };
}

export function fakeAlert(overrides: Partial<DependabotAlert> = {}): DependabotAlert {
  const number = overrides.number ?? 1;
  return {
    number,
    url: `https://github.com/test-owner/test-repo/security/dependabot/${number}`,
    summary: "測試套件的已知漏洞",
    severity: "critical",
    packageName: "test-package",
    manifestPath: "package.json",
    // 中午（UTC），在 UTC−11～UTC+11 的本機時區都是 2026-12-13。
    createdAt: "2026-12-13T12:00:00Z",
    ...overrides,
  };
}

export function createFakeGitHubClient(
  overrides: Partial<FakeGitHubResponses> = {},
): FakeGitHubClient {
  const client: FakeGitHubClient = {
    responses: {
      dependabotAlerts: { ok: true, value: [] },
      reviewComments: { ok: true, value: [] },
      issueClosure: { ok: true, value: { state: "open", closedByMergedPr: false } },
      createdIssue: { ok: true, value: { number: 1, url: "https://github.com/test/issues/1" } },
      ...overrides,
    },
    calls: {
      listOpenDependabotAlerts: 0,
      listPullRequestReviewComments: 0,
      getIssueClosure: [],
      createIssue: 0,
    },
    async listOpenDependabotAlerts() {
      client.calls.listOpenDependabotAlerts += 1;
      return client.responses.dependabotAlerts;
    },
    async listPullRequestReviewComments() {
      client.calls.listPullRequestReviewComments += 1;
      return client.responses.reviewComments;
    },
    async getIssueClosure(issueNumber: number) {
      client.calls.getIssueClosure.push(issueNumber);
      return client.responses.issueClosure;
    },
    async createIssue() {
      client.calls.createIssue += 1;
      return client.responses.createdIssue;
    },
  };
  return client;
}
