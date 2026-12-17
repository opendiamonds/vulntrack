/**
 * SocReportStore：唯一讀寫 soc_reports 表的元件（Issue #18：FR2.3、FR3.2、FR3.3、FR4.1、NFR2）。
 * 只用 Drizzle 的查詢 API，不拼接 SQL。上傳時間由注入的 now 產生，測試可重現。
 */
import { desc, eq } from "drizzle-orm";
import type { AppDatabase } from "../contracts/app";
import type {
  SocReport,
  SocReportSaveResult,
  SocReportStore,
  SocReportSummary,
  StoredSocReport,
} from "../contracts/soc";
import { socReports, type SocReportRow } from "../db/schema/socReports";
import { socReportSchema } from "./socReport";

export interface SocReportStoreDeps {
  db: AppDatabase;
  now: () => Date;
}

function toSummary(row: SocReportRow): SocReportSummary {
  return {
    id: row.id,
    reportId: row.reportId,
    source: row.source,
    receivedOn: row.receivedOn,
    uploadedAt: row.uploadedAt,
  };
}

export function createSocReportStore({ db, now }: SocReportStoreDeps): SocReportStore {
  return {
    save(report: SocReport): SocReportSaveResult {
      // better-sqlite3 是同步的；查詢與新增放在同一個 transaction 裡。
      return db.transaction((tx): SocReportSaveResult => {
        const existing = tx
          .select({ id: socReports.id })
          .from(socReports)
          .where(eq(socReports.reportId, report.reportId))
          .get();
        if (existing !== undefined) {
          return { ok: false, reason: "duplicate", existingId: existing.id };
        }
        const inserted = tx
          .insert(socReports)
          .values({
            reportId: report.reportId,
            source: report.source,
            receivedOn: report.receivedOn,
            uploadedAt: now().toISOString(),
            reportJson: JSON.stringify(report),
          })
          .returning({ id: socReports.id })
          .get();
        return { ok: true, id: inserted.id };
      });
    },

    findById(id: number): StoredSocReport | undefined {
      const row = db.select().from(socReports).where(eq(socReports.id, id)).get();
      if (row === undefined) return undefined;
      // 存入前已驗證；讀出後解析失敗代表資料壞掉，屬於程式錯誤，直接丟出（由 app.onError 處理）。
      const report = socReportSchema.parse(JSON.parse(row.reportJson));
      return { ...toSummary(row), report };
    },

    listRecent(limit: number): SocReportSummary[] {
      return db
        .select()
        .from(socReports)
        .orderBy(desc(socReports.uploadedAt), desc(socReports.id))
        .limit(limit)
        .all()
        .map(toSummary);
    },
  };
}
