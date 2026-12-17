/**
 * 掃描紀錄的資料表（U2 u2-scan-web：FR3.1、FR3.2、FR2.7、AC1.2.4）。
 * 漏洞本身仍存在主線的 vulnerabilities 表；scan_vulnerabilities 記下「哪次掃描建立了哪筆漏洞」
 * 與報告帶來的純文字說明，不需要改動主線漏洞表的欄位。
 * 時間存 ISO 8601 文字（UTC）；嚴重度計數拆成固定欄位，不存 JSON。
 */
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { vulnerabilities } from "../../db/schema/vulnerabilities";
import { SCAN_FAILURE_KINDS } from "../types";

export const scanMethods = ["auto", "upload"] as const;
export const scanStatuses = ["running", "completed", "failed", "timed_out"] as const;

export const scans = sqliteTable(
  "scans",
  {
    scanId: text("scan_id").primaryKey(),
    method: text("method", { enum: scanMethods }).notNull(),
    /** 正規化（小寫）的 owner/repo */
    targetRepo: text("target_repo").notNull(),
    commitSha: text("commit_sha"),
    startedAt: text("started_at").notNull(),
    finishedAt: text("finished_at"),
    status: text("status", { enum: scanStatuses }).notNull(),
    failureKind: text("failure_kind", { enum: SCAN_FAILURE_KINDS }),
    awsJobId: text("aws_job_id"),
    codeReviewId: text("code_review_id"),
    detailsFailed: integer("details_failed", { mode: "boolean" }).notNull().default(false),
    criticalCount: integer("critical_count").notNull().default(0),
    highCount: integer("high_count").notNull().default(0),
    mediumCount: integer("medium_count").notNull().default(0),
    lowCount: integer("low_count").notNull().default(0),
    unratedCount: integer("unrated_count").notNull().default(0),
    createdCount: integer("created_count").notNull().default(0),
    skippedExistingCount: integer("skipped_existing_count").notNull().default(0),
    skippedMissingIdCount: integer("skipped_missing_id_count").notNull().default(0),
  },
  (table) => [index("scans_started_at_idx").on(table.startedAt)],
);

export const scanVulnerabilities = sqliteTable(
  "scan_vulnerabilities",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    scanId: text("scan_id")
      .notNull()
      .references(() => scans.scanId),
    vulnerabilityId: integer("vulnerability_id")
      .notNull()
      .references(() => vulnerabilities.id),
    /** 報告帶來的純文字說明（檔案、行號、修補建議）；沒有時為 null */
    description: text("description"),
  },
  (table) => [
    // 一筆漏洞只會由一次掃描建立（FR2.7）。
    uniqueIndex("scan_vulnerabilities_vulnerability_id_unique").on(table.vulnerabilityId),
    index("scan_vulnerabilities_scan_id_idx").on(table.scanId),
  ],
);

export type ScanRow = typeof scans.$inferSelect;
