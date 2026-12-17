/**
 * 資料表註冊清單：ensureSchema 依這個順序建立與補齊資料表。
 * 後續 Unit 在自己的 schema 檔定義表，並在這裡註冊；父表排在子表前面（外鍵需要）。
 */
import type { SQLiteTable } from "drizzle-orm/sqlite-core";
import { socReports } from "./socReports";
import { scans, scanVulnerabilities } from "../../securityAgent/drizzle/schema";
import { vulnerabilities } from "./vulnerabilities";

export { socReports } from "./socReports";
export { vulnerabilities } from "./vulnerabilities";

export const registeredTables: readonly SQLiteTable[] = [
  vulnerabilities,
  // SOC 通報（Issue #18 FR3.2）。
  socReports,
  // 掃描紀錄（261214-security-agent-scan U2）；scan_vulnerabilities 參照 vulnerabilities 與 scans。
  scans,
  scanVulnerabilities,
];
