import { afterEach, describe, expect, it } from "vitest";
import type { VulnRegistry } from "../../../src/contracts/registry";
import { fail } from "../../../src/contracts/result";
import { scans, scanVulnerabilities } from "../../../src/securityAgent/drizzle/schema";
import {
  runningRecord,
  type NewVulnFromScan,
  type ScanRecord,
} from "../../../src/securityAgent/importer";
import { createTestApp, testToday, type TestApp } from "../../helpers/createTestApp";

let testApp: TestApp | undefined;

afterEach(() => {
  testApp?.db.$client.close();
  testApp = undefined;
});

function setup(wrapRegistry?: (registry: VulnRegistry) => VulnRegistry): TestApp {
  testApp = createTestApp({ seed: false, ...(wrapRegistry && { wrapRegistry }) });
  return testApp;
}

const startedAt = new Date("2026-12-14T05:30:00Z");

function newVuln(n: number, overrides: Partial<NewVulnFromScan> = {}): NewVulnFromScan {
  return {
    source: "AWS Security Agent",
    status: "新發現",
    severity: "High",
    exposure: "unknown",
    exploit: "unknown",
    title: `finding ${n}`,
    description: `檔案：routes/file${n}.ts:1`,
    affectedSystem: "opendiamonds/juice-shop",
    discoveredOn: "2026-12-13",
    dedupKey: `aws-security-agent:opendiamonds/juice-shop:f-${n}`,
    scanId: "scan-a",
    ...overrides,
  };
}

function completed(base: ScanRecord, createdCount: number): ScanRecord {
  return {
    ...base,
    status: "completed",
    finishedAt: startedAt,
    createdCount,
    severityCounts: { Critical: 0, High: createdCount, Medium: 0, Low: 0, unrated: 0 },
  };
}

describe("DrizzleScanStore", () => {
  it("finish 寫入漏洞（來源 AWS Security Agent、待分級）、對應列與紀錄", async () => {
    const { scanWeb, deps, db } = setup();
    const store = scanWeb.store;
    const running = runningRecord({
      scanId: "scan-a",
      method: "upload",
      targetRepo: "opendiamonds/juice-shop",
      startedAt,
    });
    await store.createRunning(running);
    expect(store.get("scan-a")?.status).toBe("running");

    const saved = await store.finish(completed(running, 2), [newVuln(1), newVuln(2)]);
    expect(saved.status).toBe("completed");

    const { items } = deps.registry.list({ untriaged: false }, 1, testToday);
    expect(items).toHaveLength(2);
    for (const vuln of items) {
      expect(vuln.source).toBe("aws_security_agent");
      expect(vuln.status).toBe("new");
      expect(vuln.severity).toBe("high");
      expect(vuln.affectedSystem).toBe("opendiamonds/juice-shop");
    }
    expect(db.select().from(scanVulnerabilities).all()).toHaveLength(2);

    const created = store.createdVulnerabilities("scan-a");
    expect(created.map((c) => c.vuln.title)).toEqual(["finding 1", "finding 2"]);
    expect(created[0]?.description).toBe("檔案：routes/file1.ts:1");

    const record = store.get("scan-a");
    expect(record?.status).toBe("completed");
    expect(record?.createdCount).toBe(2);
    expect(record?.severityCounts.High).toBe(2);
    expect(record?.startedAt.toISOString()).toBe(startedAt.toISOString());
  });

  it("findExistingDedupKeys 回傳已匯入過的去重鍵", async () => {
    const { scanWeb } = setup();
    const store = scanWeb.store;
    const running = runningRecord({
      scanId: "scan-a",
      method: "upload",
      targetRepo: "opendiamonds/juice-shop",
      startedAt,
    });
    await store.createRunning(running);
    await store.finish(completed(running, 1), [newVuln(1)]);

    const existing = await store.findExistingDedupKeys([newVuln(1).dedupKey, newVuln(2).dedupKey]);
    expect([...existing]).toEqual([newVuln(1).dedupKey]);
  });

  it("發現日晚於今天時改用今天（時區差）", async () => {
    const { scanWeb, deps } = setup();
    const store = scanWeb.store;
    const running = runningRecord({
      scanId: "scan-a",
      method: "upload",
      targetRepo: "opendiamonds/juice-shop",
      startedAt,
    });
    await store.createRunning(running);
    await store.finish(completed(running, 1), [newVuln(1, { discoveredOn: "2026-12-15" })]);
    const [vuln] = deps.registry.list({ untriaged: false }, 1, testToday).items;
    expect(vuln?.discoveredOn).toBe(testToday);
  });

  it("AC1.2.4：寫第 2 筆失敗時全部不寫入，紀錄改為失敗（other）", async () => {
    let calls = 0;
    const { scanWeb, deps, db } = setup((registry) => ({
      ...registry,
      create: (input, today, origin) => {
        calls += 1;
        return calls === 2 ? fail("invalid_source") : registry.create(input, today, origin);
      },
    }));
    const store = scanWeb.store;
    const running = runningRecord({
      scanId: "scan-a",
      method: "upload",
      targetRepo: "opendiamonds/juice-shop",
      startedAt,
    });
    await store.createRunning(running);

    const saved = await store.finish(completed(running, 3), [newVuln(1), newVuln(2), newVuln(3)]);
    expect(saved.status).toBe("failed");
    expect(saved.failureKind).toBe("other");
    expect(saved.createdCount).toBe(0);
    expect(deps.registry.isEmpty()).toBe(true);
    expect(db.select().from(scanVulnerabilities).all()).toHaveLength(0);
    expect(store.get("scan-a")?.status).toBe("failed");
  });

  it("markInterrupted 只把進行中的紀錄改為失敗（interrupted）", async () => {
    const { scanWeb } = setup();
    const store = scanWeb.store;
    const done = runningRecord({
      scanId: "scan-a",
      method: "upload",
      targetRepo: "a/b",
      startedAt,
    });
    await store.createRunning(done);
    await store.finish(completed(done, 0), []);
    await store.createRunning(
      runningRecord({ scanId: "scan-b", method: "auto", targetRepo: "a/b", startedAt }),
    );

    const now = new Date("2026-12-14T06:00:00Z");
    expect(await store.markInterrupted(now)).toBe(1);
    expect(store.get("scan-a")?.status).toBe("completed");
    const interrupted = store.get("scan-b");
    expect(interrupted?.status).toBe("failed");
    expect(interrupted?.failureKind).toBe("interrupted");
    expect(interrupted?.finishedAt?.toISOString()).toBe(now.toISOString());
  });

  it("list 新到舊；開始時間相同時依 scanId", async () => {
    const { scanWeb, db } = setup();
    const store = scanWeb.store;
    const later = new Date("2026-12-14T07:00:00Z");
    for (const [scanId, at] of [
      ["scan-c", startedAt],
      ["scan-b", startedAt],
      ["scan-a", later],
    ] as const) {
      await store.createRunning(
        runningRecord({ scanId, method: "upload", targetRepo: "a/b", startedAt: at }),
      );
    }
    expect((await store.list()).map((r) => r.scanId)).toEqual(["scan-a", "scan-b", "scan-c"]);
    expect(db.select().from(scans).all()).toHaveLength(3);
  });

  it("get 找不到時回 undefined；沒有建立漏洞時 createdVulnerabilities 為空", () => {
    const { scanWeb } = setup();
    expect(scanWeb.store.get("missing")).toBeUndefined();
    expect(scanWeb.store.createdVulnerabilities("missing")).toEqual([]);
  });
});
