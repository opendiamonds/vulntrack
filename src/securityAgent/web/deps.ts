/**
 * 「掃描」頁需要的依賴（U2 u2-scan-web）。由 src/server.ts 組裝後放進 AppDeps.scans。
 */
import type { ScanQueries } from "../drizzle/scanStore";
import type { SystemUploadResult } from "../scanService";

export interface ScanWebDeps {
  /** 上傳報告到選定的系統：檢查報告後匯入（ScanService.uploadForSystem） */
  uploadForSystem(system: string, reportText: string): Promise<SystemUploadResult>;
  /** 可以選的系統：資料庫中已有漏洞的受影響系統，不重複、依名稱排序 */
  systems(): string[];
  queries: ScanQueries;
}
