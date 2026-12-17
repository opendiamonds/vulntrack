/**
 * SOC 通報資料表（Issue #18：FR3.2、FR3.3、FR2.3）。
 * 存驗證後的通報 JSON；盤點結果不存，每次開啟結果頁時重新計算（FR4.2）。
 * reportId 的唯一性以 uniqueIndex 處理（ensureSchema 不支援 CHECK 與帶 WHERE 的索引）。
 */
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const socReports = sqliteTable(
  "soc_reports",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    reportId: text("report_id").notNull(),
    source: text("source").notNull(),
    /** YYYY-MM-DD。 */
    receivedOn: text("received_on").notNull(),
    /** 上傳當下的伺服器時間（ISO 8601）。 */
    uploadedAt: text("uploaded_at").notNull(),
    /** 驗證後的通報 JSON。 */
    reportJson: text("report_json").notNull(),
  },
  (table) => [uniqueIndex("soc_reports_report_id_unique").on(table.reportId)],
);

export type SocReportRow = typeof socReports.$inferSelect;
export type NewSocReportRow = typeof socReports.$inferInsert;
