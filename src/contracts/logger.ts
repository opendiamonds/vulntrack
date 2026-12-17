/**
 * 紀錄事件（observability-design.md 第 1 節、NFR9.1）。
 * 事件是固定欄位的型別，沒有自由文字欄位：從型別上就放不進 token、處理人姓名、
 * 漏洞標題或匯入內容（NFR9.2）。後續 Unit 要記新事件時在這裡加一種，不加自由文字欄位。
 */
import type { GitHubErrorKind } from "./result";

export type LogEvent =
  | { event: "started"; url: string }
  | { event: "seeded"; count: number }
  | { event: "synced"; added: number; fixed: number }
  | { event: "sync_failed"; reason: GitHubErrorKind | "github_not_configured" }
  | { event: "app_error"; errorName: string; path: string }
  // SOC 通報（Issue #18 NFR3）：只記內部編號與筆數，不記通報內容或檔案原文。
  | { event: "soc_uploaded"; reportInternalId: number; advisories: number }
  | { event: "soc_duplicate"; reportInternalId: number }
  | { event: "soc_rejected"; reason: "missing_file" | "not_json" | "invalid" | "too_large" }
  // 掃描（261214-security-agent-scan U2）：只有編號、目標 repo、狀態與原因類別（AC3.3.5）。
  | {
      event: "scan_finished";
      scanId: string;
      targetRepo: string;
      status: string;
      reason: string | null;
    }
  | { event: "scans_interrupted"; count: number };

export interface Logger {
  info(event: LogEvent): void;
  error(event: LogEvent): void;
}
