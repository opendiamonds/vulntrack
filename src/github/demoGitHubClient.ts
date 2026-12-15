/**
 * 開發用示範 GitHubClient（functional-spec.md 第 6 節）。U9 合併前 `npm run dev` 使用它；
 * 不連網路。三則警示全部虛構，網址指向設定的 repo 的 Dependabot 警示頁。
 * U9 合併後，src/server.ts 改用 Octokit client（只改建立 client 的那一行）。
 */
import type { DependabotAlert, GitHubClient } from "../contracts/github";
import { ok } from "../contracts/result";

export interface DemoGitHubClientOptions {
  /** 與 createSettings 同一份值；示範 client 不使用 token，也不保存它。 */
  token: string | undefined;
  repo: string | undefined;
  /** 啟動當下；建立時間以它往前推 1～3 天。 */
  now?: Date;
}

const millisecondsPerDay = 86_400_000;

export function createDemoGitHubClient({
  repo,
  now = new Date(),
}: DemoGitHubClientOptions): GitHubClient {
  const repoName = repo?.trim() ?? "";
  const alertUrl = (number: number): string =>
    `https://github.com/${repoName}/security/dependabot/${number}`;
  const daysAgo = (days: number): string =>
    new Date(now.getTime() - days * millisecondsPerDay).toISOString();

  const alerts: DependabotAlert[] = [
    {
      number: 1,
      url: alertUrl(1),
      summary: "jsonwebtoken 簽章驗證可被繞過",
      severity: "critical",
      packageName: "jsonwebtoken",
      manifestPath: "package.json",
      createdAt: daysAgo(1),
    },
    {
      number: 2,
      url: alertUrl(2),
      summary: "lodash 原型污染（Prototype Pollution）",
      severity: "high",
      packageName: "lodash",
      manifestPath: "package.json",
      createdAt: daysAgo(2),
    },
    {
      number: 3,
      url: alertUrl(3),
      summary: "sanitize-html 跨站腳本（XSS）",
      severity: "medium",
      packageName: "sanitize-html",
      manifestPath: "package.json",
      createdAt: daysAgo(3),
    },
  ];

  return {
    listOpenDependabotAlerts: async () => ok(alerts.map((alert) => ({ ...alert }))),
    listPullRequestReviewComments: async () => ok([]),
    getIssueClosure: async () => ok({ state: "open", closedByMergedPr: false }),
    createIssue: async () => ok({ number: 0, url: `https://github.com/${repoName}/issues` }),
  };
}
