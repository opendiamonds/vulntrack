import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AppDatabase } from "../../src/contracts/app";
import type { VulnRegistry } from "../../src/contracts/registry";
import type { AppSettings } from "../../src/contracts/settings";
import { localDateOf } from "../../src/dates";
import { createVulnRegistry } from "../../src/registry/vulnRegistry";
import { createSettings } from "../../src/settings";
import { sourceCatalog } from "../../src/sources/sourceCatalog";
import { createSkeletonSync } from "../../src/sync/skeletonSync";
import {
  createFakeGitHubClient,
  fakeAlert,
  type FakeGitHubClient,
} from "../fakes/fakeGitHubClient";
import { createFakeLogger, type FakeLogger } from "../fakes/fakeLogger";
import { createTestDb } from "../helpers/createTestDb";

const today = "2026-12-14";
const configured = createSettings({
  token: "test-token-should-not-leak",
  repo: "test-owner/test-repo",
});

let db: AppDatabase;
let registry: VulnRegistry;
let client: FakeGitHubClient;
let logger: FakeLogger;

beforeEach(() => {
  db = createTestDb();
  registry = createVulnRegistry({ db, sources: sourceCatalog });
  client = createFakeGitHubClient();
  logger = createFakeLogger();
});

afterEach(() => {
  db.$client.close();
});

function syncWith(settings: AppSettings = configured) {
  return createSkeletonSync({ settings, githubClient: client, registry, logger });
}

function count(): number {
  return registry.list({ untriaged: false }, 1, today).total;
}

describe("skeletonSync", () => {
  it("client 回 1 則 → 新增 1 筆待分級漏洞，欄位依 BR6.5 對應", async () => {
    const alert = fakeAlert({ number: 7, severity: "critical", packageName: "jsonwebtoken" });
    client.responses.dependabotAlerts = { ok: true, value: [alert] };

    const result = await syncWith().run(today);

    expect(result).toEqual({
      ok: true,
      value: { added: 1, fixed: 0, securityAgentAccountUnset: true },
    });
    const [item] = registry.list({ untriaged: false }, 1, today).items;
    expect(item).toMatchObject({
      title: alert.summary,
      affectedSystem: "jsonwebtoken（package.json）",
      severity: "critical",
      exposure: "unknown",
      exploitAvailable: "unknown",
      discoveredOn: localDateOf(new Date(alert.createdAt)),
      source: "dependabot",
      sourceUrl: alert.url,
      sourceKey: alert.url,
      status: "new",
      priority: null,
      dueDate: null,
    });
    expect(logger.entries).toEqual([
      { level: "info", event: { event: "synced", added: 1, fixed: 0 } },
    ]);
  });

  it("只匯入第一則；再同步一次 → 新增 0 筆", async () => {
    client.responses.dependabotAlerts = {
      ok: true,
      value: [fakeAlert({ number: 1 }), fakeAlert({ number: 2 })],
    };
    const sync = syncWith();
    await sync.run(today);
    const second = await sync.run(today);
    expect(second.ok && second.value.added).toBe(0);
    expect(count()).toBe(1);
  });

  it("沒有警示 → 新增 0 筆", async () => {
    const result = await syncWith().run(today);
    expect(result.ok && result.value.added).toBe(0);
    expect(count()).toBe(0);
  });

  it("標題超過 200 字截斷；嚴重度不在四種之內為空", async () => {
    client.responses.dependabotAlerts = {
      ok: true,
      value: [fakeAlert({ summary: "漏".repeat(250), severity: "moderate" })],
    };
    await syncWith().run(today);
    const [item] = registry.list({ untriaged: false }, 1, today).items;
    expect(item?.title).toBe("漏".repeat(200));
    expect(item?.severity).toBeNull();
  });

  it("client 回 unauthorized → 不寫入且回傳該錯誤", async () => {
    client.responses.dependabotAlerts = { ok: false, reason: "unauthorized" };
    const result = await syncWith().run(today);
    expect(result).toEqual({ ok: false, reason: "unauthorized" });
    expect(count()).toBe(0);
    expect(logger.entries).toEqual([
      { level: "error", event: { event: "sync_failed", reason: "unauthorized" } },
    ]);
  });

  it("未設定 token 或 repo → github_not_configured，不呼叫 client", async () => {
    for (const settings of [
      createSettings({ token: undefined, repo: "test-owner/test-repo" }),
      createSettings({ token: "x", repo: "  " }),
    ]) {
      const result = await syncWith(settings).run(today);
      expect(result).toEqual({ ok: false, reason: "github_not_configured" });
    }
    expect(client.calls.listOpenDependabotAlerts).toBe(0);
    expect(logger.events()).toContainEqual({
      event: "sync_failed",
      reason: "github_not_configured",
    });
  });

  it("帳號名稱已設定時 securityAgentAccountUnset 為 false", async () => {
    const settings = createSettings({
      token: "x",
      repo: "test-owner/test-repo",
      securityAgentAccountName: "real-account",
    });
    const result = await syncWith(settings).run(today);
    expect(result.ok && result.value.securityAgentAccountUnset).toBe(false);
  });
});
