/**
 * 掃描的共用結果型別（設計審查 R-01、FR1.8、FR3.1、AC3.2.6、AC3.3.4）。
 * ScanService 與 importer 都從這裡匯入，兩者之間沒有型別循環。
 */
import type { VulnImportCandidate } from "./mapping.js";
import type { TargetRepo } from "./targetUrl.js";

/** 失敗原因類別；畫面只顯示對應的固定繁中訊息（NFR6）。 */
export const SCAN_FAILURE_KINDS = [
  "clone_failed",
  "runner_missing",
  "setup_missing",
  "scan_failed",
  "runner_failed",
  "code_review_missing",
  "timeout",
  "invalid_output",
  "interrupted",
  "other",
] as const;

export type ScanFailureKind = (typeof SCAN_FAILURE_KINDS)[number];

/** 一次掃描結束時的結果。 */
export type ScanOutcome = "completed" | "failed" | "timed_out";

/** 掃描紀錄的狀態：結果再加上「進行中」。 */
export type ScanStatus = "running" | ScanOutcome;

export type ScanMethod = "auto" | "upload";

export interface ScanSuccess {
  status: "completed";
  scanId: string;
  method: ScanMethod;
  target: TargetRepo;
  commit: string | null;
  startedAt: Date;
  finishedAt: Date;
  candidates: VulnImportCandidate[];
  /** 缺 findingId 而略過的 ACTIVE finding 數（AC1.2.3） */
  skippedMissingIdCount: number;
  /** AWS 掃描工作編號（拿得到時） */
  awsJobId: string | null;
  codeReviewId: string | null;
  /** plugin 回報細節取得失敗；仍以摘要匯入（AC3.2.2） */
  detailsFailed: boolean;
}

export interface ScanFailure {
  status: Exclude<ScanOutcome, "completed">;
  scanId: string;
  method: "auto";
  target: TargetRepo;
  commit: string | null;
  startedAt: Date;
  finishedAt: Date;
  failure: ScanFailureKind;
  awsJobId: string | null;
  codeReviewId: string | null;
}
