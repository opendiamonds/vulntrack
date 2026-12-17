import type { Hono } from "hono";
import { createApp } from "../../src/app";
import type { AppDatabase, AppDeps } from "../../src/contracts/app";
import type { IsoDate } from "../../src/contracts/domain";
import type { VulnRegistry } from "../../src/contracts/registry";
import type { AppSettings } from "../../src/contracts/settings";
import { createVulnRegistry } from "../../src/registry/vulnRegistry";
import { seedData } from "../../src/seed/seedData";
import { createSettings, fixedClock } from "../../src/settings";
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
  /** 「今天」：同時決定 Clock 與種子資料的基準日；不給時為 testToday（Issue #19 Q2）。 */
  today?: IsoDate;
}

export interface TestApp {
  app: Hono;
  deps: AppDeps;
  db: AppDatabase;
  client: FakeGitHubClient;
  logger: FakeLogger;
}

/** 記憶體資料庫、固定 Clock（預設 2026-12-14）、假 client、假 logger、測試用設定 → createApp。 */
export function createTestApp(options: TestAppOptions = {}): TestApp {
  const db = createTestDb();
  const today = options.today ?? testToday;
  const clock = fixedClock(today);
  const settings =
    options.settings ?? createSettings({ token: testToken, repo: "test-owner/test-repo" });
  const client = options.client ?? createFakeGitHubClient();
  const logger = createFakeLogger();
  const baseRegistry = createVulnRegistry({ db, sources: sourceCatalog });
  if (options.seed ?? true) {
    seedData(baseRegistry, today);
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
  };
  return { app: createApp(deps), deps, db, client, logger };
}
