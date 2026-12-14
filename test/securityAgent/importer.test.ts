import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { InMemoryScanImportStore, importScanResult } from "../../src/securityAgent/importer.js";
import { ScanService } from "../../src/securityAgent/scanService.js";

const fixture = (name: string) =>
  readFileSync(new URL(`../fixtures/security-agent/${name}`, import.meta.url), "utf8");

const URL_OK = "https://github.com/opendiamonds/juice-shop";

function uploadService() {
  let n = 0;
  return new ScanService({
    enabled: false,
    allowedOwners: ["opendiamonds"],
    cloner: { clone: async () => ({ commit: "x" }) },
    runner: { run: async () => "" },
    workspace: { create: async () => "/fake", remove: async () => undefined },
    now: () => new Date(2026, 11, 14, 14, 5, 0),
    newId: () => `scan-${++n}`,
  });
}

function upload(svc: ScanService, name: string) {
  const r = svc.upload(URL_OK, fixture(name));
  if (!r.ok) throw new Error(`upload failed: ${r.reason}`);
  return r.result;
}

describe("importScanResult（FR4.9、FR4.11）", () => {
  it("建立待分級漏洞並留下掃描紀錄（AC1.7.1）", async () => {
    const store = new InMemoryScanImportStore();
    const record = await importScanResult(
      upload(uploadService(), "list-findings-three.json"),
      store,
    );
    expect(record).toMatchObject({
      method: "upload",
      target: "opendiamonds/juice-shop",
      status: "completed",
      findingCount: 3,
      createdCount: 3,
      skippedCount: 0,
    });
    expect(store.vulns.map((v) => v.severity)).toEqual(["Critical", "Medium", "Low"]);
    expect(
      store.vulns.every((v) => v.status === "新發現" && v.source === "AWS Security Agent"),
    ).toBe(true);
  });

  it("同一份報告再匯入一次不重複建立（AC1.6.2）", async () => {
    const store = new InMemoryScanImportStore();
    const svc = uploadService();
    await importScanResult(upload(svc, "list-findings-three.json"), store);
    const second = await importScanResult(upload(svc, "list-findings-three.json"), store);
    expect(second).toMatchObject({ createdCount: 0, skippedCount: 3 });
    expect(store.vulns).toHaveLength(3);
    expect(store.records).toHaveLength(2);
  });

  it("只匯入新的 finding，已存在的略過", async () => {
    const store = new InMemoryScanImportStore();
    const svc = uploadService();
    await importScanResult(upload(svc, "list-findings-juice-shop.json"), store);
    const second = await importScanResult(upload(svc, "list-findings-three.json"), store);
    expect(second).toMatchObject({ createdCount: 3, skippedCount: 0 });
    expect(store.vulns).toHaveLength(4);
  });

  it("失敗的掃描只留紀錄，不寫入任何漏洞（AC1.6.4）", async () => {
    const store = new InMemoryScanImportStore();
    const at = new Date(2026, 11, 14, 14, 5, 0);
    const record = await importScanResult(
      {
        status: "failed",
        scanId: "scan-9",
        method: "auto",
        target: { owner: "opendiamonds", repo: "juice-shop", url: URL_OK },
        startedAt: at,
        finishedAt: at,
        failure: "timeout",
      },
      store,
    );
    expect(record).toMatchObject({ status: "failed", failure: "timeout", createdCount: 0 });
    expect(store.vulns).toEqual([]);
    expect(store.records).toHaveLength(1);
  });
});
