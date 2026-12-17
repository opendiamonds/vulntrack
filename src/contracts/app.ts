/**
 * C14 組裝處的依賴型別。createApp(deps) 的所有路由只從 deps 取服務，不自己建立。
 * 後續 Unit 只新增欄位，不改既有欄位（NFR7.4）；logger 依 observability-design.md 新增。
 */
import type Database from "better-sqlite3";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import type { AnalysisAgentWebDeps } from "../analysisAgent/web/createAnalysisAgentWeb";
import type { ScanWebDeps } from "../securityAgent/web/deps";
import type { GitHubClient } from "./github";
import type { Logger } from "./logger";
import type { VulnRegistry } from "./registry";
import type { AppSettings, Clock } from "./settings";
import type { SocReportStore } from "./soc";
import type { SourceCatalog } from "./sources";
import type { GitHubSync } from "./sync";

/** 一個程序只開一個 better-sqlite3 連線；`$client` 是底層連線（建表與關閉用）。 */
export type AppDatabase = BetterSQLite3Database & { $client: Database.Database };

export interface AppDeps {
  db: AppDatabase;
  clock: Clock;
  settings: AppSettings;
  githubClient: GitHubClient;
  sync: GitHubSync;
  registry: VulnRegistry;
  sources: SourceCatalog;
  logger: Logger;
  /** SOC 通報（Issue #18 FR3.2）。 */
  socReports: SocReportStore;
  /** 「掃描」頁：上傳 AWS Security Agent 報告與掃描紀錄（261214-security-agent-scan U2） */
  scans: ScanWebDeps;
  /** 「漏洞分析代理」頁（261217-analysis-agent；Issue #20）。 */
  analysisAgent: AnalysisAgentWebDeps;
}
