import type { Hono } from "hono";
import { createApp } from "../../src/app";
import type { AppDatabase, AppDeps } from "../../src/contracts/app";
import type { VulnRegistry } from "../../src/contracts/registry";
import type { AppSettings } from "../../src/contracts/settings";
import { createVulnRegistry } from "../../src/registry/vulnRegistry";
import { seedData } from "../../src/seed/seedData";
import { createSettings, fixedClock } from "../../src/settings";
import { createSocReportStore } from "../../src/soc/socReportStore";
import { sourceCatalog } from "../../src/sources/sourceCatalog";
import { createSkeletonSync } from "../../src/sync/skeletonSync";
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
}

/** SOC 通報預設的上傳時間（固定值，讓結果可重現）。 */
export const testUploadedAt = "2026-12-14T01:00:00.000Z";

export interface TestApp {
  app: Hono;
  deps: AppDeps;
  db: AppDatabase;
  client: FakeGitHubClient;
  logger: FakeLogger;
}

/** 記憶體資料庫、固定 Clock（2026-12-14）、假 client、假 logger、測試用設定 → createApp。 */
export function createTestApp(options: TestAppOptions = {}): TestApp {
  const db = createTestDb();
  const clock = fixedClock(testToday);
  const settings =
    options.settings ?? createSettings({ token: testToken, repo: "test-owner/test-repo" });
  const client = options.client ?? createFakeGitHubClient();
  const logger = createFakeLogger();
  const baseRegistry = createVulnRegistry({ db, sources: sourceCatalog });
  if (options.seed ?? true) {
    seedData(baseRegistry, testToday);
  }
  const registry = options.wrapRegistry?.(baseRegistry) ?? baseRegistry;
  const sync = createSkeletonSync({ settings, githubClient: client, registry, logger });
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
  };
  return { app: createApp(deps), deps, db, client, logger };
}
