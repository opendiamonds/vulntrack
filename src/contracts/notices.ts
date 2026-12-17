/**
 * 結果訊息代碼與中文訊息（C2、C15、functional-spec.md 第 5 節）。
 * 畫面只依代碼查這裡預先寫好的訊息；重導網址只放代碼與非負整數（NFR4.4）。
 * 每個 Unit 加的 notice 代碼要同時加進 interaction-spec.md 的代碼表與這裡。
 * created、updated 由 261217-dev2-vuln-forms（Issue #12，主線 U7）新增，只在詳細頁顯示
 * （US6.1、US6.2、FS12）；主線 interaction-spec.md 的代碼表待彥志補上。
 */
import type { GitHubErrorKind } from "./result";

export const noticeCodes = ["sync", "no_token", "sync_error", "created", "updated"] as const;
export type NoticeCode = (typeof noticeCodes)[number];

/** 詳細頁只認的通知代碼（C2）：新增成功、編輯成功。 */
export const detailNoticeCodes = ["created", "updated"] as const;
export type DetailNoticeCode = (typeof detailNoticeCodes)[number];

/** 網址上 reason 參數的允許值（沿用 interaction-spec.md 的寫法）。 */
export const reasonInUrlValues = ["401", "403", "404", "timeout", "other"] as const;
export type ReasonInUrl = (typeof reasonInUrlValues)[number];

/** GitHubErrorKind → 網址 reason 的對照；只在這一處定義（C2）。 */
export const gitHubErrorKindInUrl: Readonly<Record<GitHubErrorKind, ReasonInUrl>> = {
  unauthorized: "401",
  forbidden: "403",
  repo_not_found: "404",
  timeout: "timeout",
  other: "other",
};

export type NoticeRedirect =
  | { notice: "sync"; added: number; fixed: number; securityAgentAccountUnset: boolean }
  | { notice: "no_token" }
  | { notice: "sync_error"; reason: GitHubErrorKind }
  | { notice: "created" }
  | { notice: "updated" };

function assertNonNegativeInteger(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError("重導網址的數字參數必須是非負整數");
  }
  return value;
}

/** 組出重導回列表的網址（例如 `/?notice=sync&added=1&fixed=0`）。 */
export function buildNoticeUrl(redirect: NoticeRedirect, path = "/"): string {
  const params = new URLSearchParams();
  params.set("notice", redirect.notice);
  switch (redirect.notice) {
    case "sync":
      params.set("added", String(assertNonNegativeInteger(redirect.added)));
      params.set("fixed", String(assertNonNegativeInteger(redirect.fixed)));
      if (redirect.securityAgentAccountUnset) {
        params.set("sa_unset", "1");
      }
      break;
    case "sync_error":
      params.set("reason", gitHubErrorKindInUrl[redirect.reason]);
      break;
    case "no_token":
    case "created":
    case "updated":
      break;
  }
  return `${path}?${params.toString()}`;
}

/** 列表頁查詢參數中與訊息有關的部分（已經過 zod 驗證，不合法的值為 undefined）。 */
export interface NoticeQuery {
  notice?: NoticeCode;
  added?: number;
  fixed?: number;
  reason?: ReasonInUrl;
  saUnset?: true;
}

export const noticeTexts = {
  syncDone: (added: number, fixed: number) =>
    `同步完成：本次新增 ${added} 筆、自動改成已修復 ${fixed} 筆`,
  securityAgentAccountUnset:
    "尚未設定 AWS Security Agent 帳號名稱，這次沒有匯入 AWS Security Agent 的審查意見",
  noToken: "尚未設定 GitHub token 或 repo",
  syncError: "GitHub 同步失敗：請確認 token",
  created: "已新增漏洞",
  updated: "已儲存變更",
} as const;

/**
 * 詳細頁的 ?notice= 解析（C2、FS12、W5）：只認 created、updated；
 * 其他值（含列表用的 sync 等）與缺值一律回 undefined，不報錯。
 */
export function parseDetailNotice(raw: string | undefined): DetailNoticeCode | undefined {
  return detailNoticeCodes.find((code) => code === raw);
}

/** 詳細頁通知代碼 → 要顯示的訊息行；沒有代碼時回空陣列。 */
export function detailNoticeMessages(code: DetailNoticeCode | undefined): string[] {
  switch (code) {
    case "created":
      return [noticeTexts.created];
    case "updated":
      return [noticeTexts.updated];
    case undefined:
      return [];
  }
}

/** 依代碼回傳要顯示的訊息行；未知代碼或參數不合法時回空陣列（BR7.1）。 */
export function noticeMessages(query: NoticeQuery): string[] {
  switch (query.notice) {
    case "sync": {
      if (query.added === undefined || query.fixed === undefined) {
        return [];
      }
      const lines = [noticeTexts.syncDone(query.added, query.fixed)];
      if (query.saUnset === true) {
        lines.push(noticeTexts.securityAgentAccountUnset);
      }
      return lines;
    }
    case "no_token":
      return [noticeTexts.noToken];
    case "sync_error":
      return [noticeTexts.syncError];
    // created、updated 只在詳細頁顯示（detailNoticeMessages）；列表頁忽略，與加入前相同。
    case "created":
    case "updated":
    case undefined:
      return [];
  }
}
