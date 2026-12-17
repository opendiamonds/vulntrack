/**
 * SOC 通報的型別與儲存介面（Issue #18：FR2.3、FR3.2、FR3.3、FR4.1、FR5.1、NFR5）。
 * 通報本身的型別由 src/soc/socReport.ts 的 zod schema 推導，這裡只做型別匯入，不產生執行期依賴。
 * 只有 SocReportStore 的實作（src/soc/socReportStore.ts）讀寫 soc_reports 表。
 */
import type { z } from "zod";
import type { socAdvisorySchema, socReportSchema } from "../soc/socReport";
import type { IsoDate } from "./domain";

/** 一則通報項目（FR3.1）。 */
export type SocAdvisory = z.infer<typeof socAdvisorySchema>;

/** 一份驗證後的 SOC 通報（FR3.1）。 */
export type SocReport = z.infer<typeof socReportSchema>;

/** 已存入資料庫的通報（FR3.2）。 */
export interface StoredSocReport {
  /** 內部編號（`soc_reports.id`），用於網址 `/soc/<id>`。 */
  id: number;
  reportId: string;
  source: string;
  receivedOn: IsoDate;
  /** 上傳當下的伺服器時間（ISO 8601）。 */
  uploadedAt: string;
  report: SocReport;
}

/** `/soc` 列表用的欄位（FR2.3）。 */
export type SocReportSummary = Omit<StoredSocReport, "report">;

/** 存入結果：重複的 reportId 不新增，回既有那份的內部編號（FR3.3）。 */
export type SocReportSaveResult =
  { ok: true; id: number } | { ok: false; reason: "duplicate"; existingId: number };

export interface SocReportStore {
  save(report: SocReport): SocReportSaveResult;
  /** 查不到時回 undefined。 */
  findById(id: number): StoredSocReport | undefined;
  /** 依上傳時間新的在前、同時間依內部編號大的在前，最多 limit 筆（FR2.3）。 */
  listRecent(limit: number): SocReportSummary[];
}
