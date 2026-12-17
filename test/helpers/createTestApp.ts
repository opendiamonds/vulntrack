import type { Hono } from "hono";
import { createAnalysisAgentWeb } from "../../src/analysisAgent/web/createAnalysisAgentWeb";
import { createApp } from "../../src/app";
import type { AppDatabase, AppDeps } from "../../src/contracts/app";
import type { IsoDate } from "../../src/contracts/domain";
import type { VulnRegistry } from "../../src/contracts/registry";
import type { AppSettings } from "../../src/contracts/settings";
import { createVulnRegistry } from "../../src/registry/vulnRegistry";
import { createScanWeb, type ScanWeb } from "../../src/securityAgent/web/createScanWebDeps";
import { seedData } from "../../src/seed/seedData";
import { createSettings, fixedClock } from "../../src/settings";
import { createSocReportStore } from "../../src/soc/socReportStore";
import { sourceCatalog } from "../../src/sources/sourceCatalog";
import { createSkeletonSync } from "../../src/sync/skeletonSync";
import { createFakeAnalysisRunner, type FakeAnalysisRunner } from "../fakes/fakeAnalysisRunner";
import { createFakeGitHubClient, type FakeGitHubClient } from "../fakes/fakeGitHubClient";
import { createFakeLogger, type FakeLogger } from "../fakes/fakeLogger";
import { createTestDb } from "./createTestDb";

export const testToday = "2026-12-14";
export const testToken = "test-token-should-not-leak";

export interface TestAppOptions {
  settings?: AppSettings;
  client?: FakeGitHubClient;
  /** 預設載入種子資料。 */
  seed?: boolean;
  /** 包裝或替換登錄（例如讓它丟錯）。 */
  wrapRegistry?: (registry: VulnRegistry) => VulnRegistry;
  /** SOC 通報的上傳時間；預設固定為 testUploadedAt（Issue #18 NFR4）。 */
  socNow?: () => Date;
  /** 「今天」：同時決定 Clock 與種子資料的基準日；不給時為 testToday（Issue #19 Q2）。 */
  today?: IsoDate;
  /** 掃描的白名單帳號（逗號分隔）；預設 opendiamonds。 */
  allowedOwners?: string;
  /** 掃描編號產生器；預設 scan-1、scan-2…。 */
  newScanId?: () => string;
  /** 漏洞分析代理（261217-analysis-agent NFR4）；預設關閉、假 runner 立即回答。 */
  analysisAgent?: TestAnalysisAgentOptions;
}

export interface TestAnalysisAgentOptions {
  /** 預設 false；options.settings 有給時以它的 analysisAgentEnabled() 為準。 */
  enabled?: boolean;
  runner?: FakeAnalysisRunner;
  timeoutMs?: number;
  /** 提問時間；預設固定為 2026-12-14 09:30（本機時間）。 */
  now?: () => Date;
  /** 問題編號；預設 q-1、q-2…。 */
  newId?: () => string;
}

/** SOC 通報預設的上傳時間（固定值，讓結果可重現）。 */
export const testUploadedAt = "2026-12-14T01:00:00.000Z";

export interface TestApp {
  app: Hono;
  deps: AppDeps;
  db: AppDatabase;
  client: FakeGitHubClient;
  logger: FakeLogger;
  scanWeb: ScanWeb;
  /** 注入給漏洞分析代理的假 runner。 */
  analysisRunner: FakeAnalysisRunner;
}

/** 記憶體資料庫、固定 Clock（預設 2026-12-14）、假 client、假 logger、測試用設定 → createApp。 */
export function createTestApp(options: TestAppOptions = {}): TestApp {
  const db = createTestDb();
  const today = options.today ?? testToday;
  const clock = fixedClock(today);
  const settings =
    options.settings ??
    createSettings({
      token: testToken,
      repo: "test-owner/test-repo",
      analysisAgentEnabled: options.analysisAgent?.enabled ?? false,
    });
  const client = options.client ?? createFakeGitHubClient();
  const logger = createFakeLogger();
  const baseRegistry = createVulnRegistry({ db, sources: sourceCatalog });
  if (options.seed ?? true) {
    seedData(baseRegistry, today);
  }
  const registry = options.wrapRegistry?.(baseRegistry) ?? baseRegistry;
  const sync = createSkeletonSync({ settings, githubClient: client, registry, logger });
  let scanCounter = 0;
  const scanWeb = createScanWeb({
    db,
    registry,
    clock,
    logger,
    allowedOwners: options.allowedOwners ?? "opendiamonds",
    now: () => new Date("2026-12-14T05:30:00Z"),
    newId: options.newScanId ?? (() => `scan-${++scanCounter}`),
  });
  const agentOptions = options.analysisAgent ?? {};
  const analysisRunner = agentOptions.runner ?? createFakeAnalysisRunner();
  let questionCounter = 0;
  const analysisAgent = createAnalysisAgentWeb({
    settings,
    runner: analysisRunner,
    registry,
    clock,
    logger,
    now: agentOptions.now ?? (() => new Date(2026, 11, 14, 9, 30)),
    newId: agentOptions.newId ?? (() => `q-${++questionCounter}`),
    ...(agentOptions.timeoutMs !== undefined && { timeoutMs: agentOptions.timeoutMs }),
  });
  const deps: AppDeps = {
    db,
    clock,
    settings,
    githubClient: client,
    sync,
    registry,
    sources: sourceCatalog,
    logger,
    socReports: createSocReportStore({
      db,
      now: options.socNow ?? (() => new Date(testUploadedAt)),
    }),
    scans: scanWeb.deps,
    analysisAgent,
  };
  return { app: createApp(deps), deps, db, client, logger, scanWeb, analysisRunner };
}
