/**
 * 漏洞資料表（C3，U1 建立）。欄位對應 C1 Vulnerability；日期存 YYYY-MM-DD 文字（BR2.3）。
 * 後續 Unit 新增欄位時必須可為空或有常數預設值（ensureSchema 以 ADD COLUMN 補上）。
 */
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import {
  priorities,
  severities,
  sourceCodes,
  triStates,
  vulnStatuses,
} from "../../contracts/domain";

export const vulnerabilities = sqliteTable(
  "vulnerabilities",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    title: text("title").notNull(),
    affectedSystem: text("affected_system").notNull(),
    severity: text("severity", { enum: severities }),
    exposure: text("exposure", { enum: triStates }).notNull().default("unknown"),
    exploitAvailable: text("exploit_available", { enum: triStates }).notNull().default("unknown"),
    discoveredOn: text("discovered_on").notNull(),
    assignee: text("assignee"),
    source: text("source", { enum: sourceCodes }).notNull(),
    sourceUrl: text("source_url"),
    sourceKey: text("source_key"),
    status: text("status", { enum: vulnStatuses }).notNull().default("new"),
    priority: text("priority", { enum: priorities }),
    dueDate: text("due_date"),
    issueNumber: integer("issue_number"),
    issueUrl: text("issue_url"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    // (source, source_key) 唯一；source_key 為 NULL 的列不受限制（SQLite 的 NULL 彼此不相等）。
    uniqueIndex("vulnerabilities_source_source_key_unique").on(table.source, table.sourceKey),
    index("vulnerabilities_priority_idx").on(table.priority),
    index("vulnerabilities_due_date_idx").on(table.dueDate),
    index("vulnerabilities_status_idx").on(table.status),
    index("vulnerabilities_source_idx").on(table.source),
  ],
);

export type VulnerabilityRow = typeof vulnerabilities.$inferSelect;
export type NewVulnerabilityRow = typeof vulnerabilities.$inferInsert;
