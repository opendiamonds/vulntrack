/**
 * 組裝「掃描」頁的依賴（U2 u2-scan-web）。src/server.ts 與測試共用。
 * 目前只接上傳報告（US1.7，選擇系統後上傳）；自動掃描（US1.6）的路由還沒做，ScanService 一律以停用狀態建立，
 * 所以 cloner、runner、workspace 不會被呼叫。
 */
import type { AppDatabase } from "../../contracts/app";
import type { Logger } from "../../contracts/logger";
import type { VulnRegistry } from "../../contracts/registry";
import type { Clock } from "../../contracts/settings";
import { ClaudeCodeRunner, FsScanWorkspace, GitCloner } from "../adapters";
import { InMemoryCodeReviewRegistry } from "../codeReviewRegistry";
import { DrizzleScanStore } from "../drizzle/scanStore";
import { ScanService } from "../scanService";
import { parseAllowedOwners } from "../targetUrl";
import type { ScanWebDeps } from "./deps";

export interface ScanWebOptions {
  db: AppDatabase;
  registry: VulnRegistry;
  clock: Clock;
  logger: Logger;
  /** .env 的 SECURITY_AGENT_ALLOWED_OWNERS（逗號分隔）；自動掃描用，上傳報告不檢查 */
  allowedOwners: string | undefined;
  now?: () => Date;
  newId?: () => string;
}

export interface ScanWeb {
  deps: ScanWebDeps;
  store: DrizzleScanStore;
}

/** 資料庫中已有漏洞的受影響系統（不重複，依名稱排序）。漏洞只經由 VulnRegistry 讀取（ADR-002）。 */
export function listSystems(registry: VulnRegistry, clock: Clock): string[] {
  const names = new Set(
    registry.list({ untriaged: false }, 1, clock.today()).items.map((v) => v.affectedSystem),
  );
  return [...names].sort((a, b) => a.localeCompare(b, "zh-Hant"));
}

export function createScanWeb(options: ScanWebOptions): ScanWeb {
  const store = new DrizzleScanStore({
    db: options.db,
    registry: options.registry,
    clock: options.clock,
  });
  const allowedOwners = parseAllowedOwners(options.allowedOwners);
  const service = new ScanService({
    enabled: false,
    allowedOwners,
    agentSpaceId: "",
    cloner: new GitCloner(),
    runner: new ClaudeCodeRunner({ pluginDir: "", agentSpaceId: "" }),
    workspace: new FsScanWorkspace(),
    store,
    codeReviews: new InMemoryCodeReviewRegistry({ agentSpaceId: "" }),
    log: (entry) => options.logger.info({ event: "scan_finished", ...entry }),
    ...(options.now !== undefined && { now: options.now }),
    ...(options.newId !== undefined && { newId: options.newId }),
  });
  return {
    store,
    deps: {
      uploadForSystem: (system, reportText) => service.uploadForSystem(system, reportText),
      systems: () => listSystems(options.registry, options.clock),
      queries: store,
    },
  };
}
