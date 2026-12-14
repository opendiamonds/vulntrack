import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  InMemoryScanImportStore,
  importScanResult,
  runningRecord,
  type ScanRecord,
} from "../../src/securityAgent/importer.js";
import { toCandidates } from "../../src/securityAgent/mapping.js";
import { parseReport, type ReportFinding } from "../../src/securityAgent/report.js";
import type { TargetRepo } from "../../src/securityAgent/targetUrl.js";
import type { ScanFailure, ScanSuccess } from "../../src/securityAgent/types.js";

const fixture = (name: string) =>
  readFileSync(new URL(`../fixtures/security-agent/${name}`, import.meta.url), "utf8");

const TARGET: TargetRepo = {
  owner: "opendiamonds",
  repo: "juice-shop",
  url: "https://github.com/opendiamonds/juice-shop",
};
const AT = new Date(2026, 11, 14, 14, 5, 0);

let seq = 0;

function success(
  findings: readonly ReportFinding[],
  overrides: Partial<ScanSuccess> = {},
): ScanSuccess {
  const target = overrides.target ?? TARGET;
  return {
    status: "completed",
    scanId: `scan-${++seq}`,
    method: "upload",
    target,
    commit: null,
    startedAt: AT,
    finishedAt: AT,
    ...toCandidates(findings, target, AT),
    awsJobId: null,
    codeReviewId: null,
    detailsFailed: false,
    ...overrides,
  };
}

function fromFixture(name: string, overrides: Partial<ScanSuccess> = {}): ScanSuccess {
  const r = parseReport(fixture(name));
  if (!r.ok) throw new Error("fixture invalid");
  return success(r.findings, overrides);
}

function failure(overrides: Partial<ScanFailure> = {}): ScanFailure {
  return {
    status: "failed",
    scanId: `scan-${++seq}`,
    method: "auto",
    target: TARGET,
    commit: null,
    startedAt: AT,
    finishedAt: AT,
    failure: "clone_failed",
    awsJobId: null,
    codeReviewId: null,
    ...overrides,
  };
}

const finding = (id: string, riskLevel = "HIGH"): ReportFinding => ({
  findingId: id,
  name: `finding ${id}`,
  status: "ACTIVE",
  riskLevel,
  createdAt: "2026-12-14T06:00:00Z",
});

describe("importScanResult（FR2.4、FR2.7、FR3.2）", () => {
  it("建立待分級漏洞、連回掃描編號，並留下掃描紀錄", async () => {
    const store = new InMemoryScanImportStore();
    const result = fromFixture("list-findings-three.json");
    const record = await importScanResult(result, store);
    expect(record).toMatchObject({
      scanId: result.scanId,
      method: "upload",
      targetRepo: "opendiamonds/juice-shop",
      commit: null,
      status: "completed",
      failureKind: null,
      createdCount: 3,
      skippedExistingCount: 0,
      skippedMissingIdCount: 0,
      severityCounts: { Critical: 1, High: 0, Medium: 1, Low: 1, unrated: 0 },
    });
    expect(store.vulns.map((v) => v.severity)).toEqual(["Critical", "Medium", "Low"]);
    expect(store.vulns[0]).toMatchObject({
      source: "AWS Security Agent",
      status: "新發現",
      exposure: "unknown",
      exploit: "unknown",
      affectedSystem: "juice-shop",
      scanId: result.scanId,
      description: null,
    });
    expect(await store.list()).toEqual([record]);
  });

  it("同一份報告再匯入一次：0 筆新建立，全部計為已存在略過（AC1.2.1）", async () => {
    const store = new InMemoryScanImportStore();
    await importScanResult(fromFixture("list-findings-three.json"), store);
    const second = await importScanResult(fromFixture("list-findings-three.json"), store);
    expect(second).toMatchObject({ createdCount: 0, skippedExistingCount: 3 });
    expect(store.vulns).toHaveLength(3);
    expect(await store.list()).toHaveLength(2);
  });

  it("大小寫不同的目標網址視為同一個目標（AC1.2.2）", async () => {
    const store = new InMemoryScanImportStore();
    await importScanResult(fromFixture("list-findings-three.json"), store);
    const upper: TargetRepo = {
      owner: "OpenDiamonds",
      repo: "Juice-Shop",
      url: "https://github.com/OpenDiamonds/Juice-Shop",
    };
    const second = await importScanResult(
      fromFixture("list-findings-three.json", { target: upper }),
      store,
    );
    expect(second).toMatchObject({
      targetRepo: "opendiamonds/juice-shop",
      createdCount: 0,
      skippedExistingCount: 3,
    });
  });

  it("報告摘要：Critical 1、High 2，其中 1 筆已存在（AC2.1.3）", async () => {
    const store = new InMemoryScanImportStore();
    await importScanResult(success([finding("f-2")]), store);
    const record = await importScanResult(
      success([finding("f-1", "CRITICAL"), finding("f-2"), finding("f-3")]),
      store,
    );
    expect(record).toMatchObject({
      severityCounts: { Critical: 1, High: 2, Medium: 0, Low: 0, unrated: 0 },
      createdCount: 2,
      skippedExistingCount: 1,
      skippedMissingIdCount: 0,
    });
  });

  it("缺識別碼略過的筆數記在紀錄上（AC1.2.3）", async () => {
    const store = new InMemoryScanImportStore();
    const noId: ReportFinding = { name: "x", status: "ACTIVE", createdAt: "2026-12-14" };
    const record = await importScanResult(success([finding("f-1"), noId, finding("f-3")]), store);
    expect(record).toMatchObject({ createdCount: 2, skippedMissingIdCount: 1 });
  });

  it("寫入第 2 筆漏洞失敗：這次的漏洞全部不寫入，紀錄改為失敗（AC1.2.4，記憶體模擬）", async () => {
    const store = new InMemoryScanImportStore({ failOnVulnWrite: 2 });
    const result = fromFixture("list-findings-three.json");
    await store.createRunning(
      runningRecord({
        scanId: result.scanId,
        method: "upload",
        targetRepo: "opendiamonds/juice-shop",
        startedAt: AT,
      }),
    );
    const record = await importScanResult(result, store);
    expect(record).toMatchObject({ status: "failed", failureKind: "other", createdCount: 0 });
    expect(store.vulns).toEqual([]);
    expect(await store.list()).toEqual([record]);
  });

  it("逾時後上傳匯入 5 筆，再自動掃描得到同樣 5 筆：0 筆新建立（AC1.2.5）", async () => {
    const store = new InMemoryScanImportStore();
    const five = ["f-1", "f-2", "f-3", "f-4", "f-5"].map((id) => finding(id));
    await importScanResult(failure({ status: "timed_out", failure: "timeout" }), store);
    const uploaded = await importScanResult(success(five), store);
    expect(uploaded.createdCount).toBe(5);
    const auto = await importScanResult(
      success(five, { method: "auto", commit: "abc1234" }),
      store,
    );
    expect(auto).toMatchObject({ method: "auto", createdCount: 0, skippedExistingCount: 5 });
    expect(store.vulns).toHaveLength(5);
  });

  it("失敗的掃描只留原因類別，不寫入漏洞、不含原始錯誤內容（AC2.1.4）", async () => {
    const store = new InMemoryScanImportStore();
    const record = await importScanResult(
      failure({ failure: "runner_failed", awsJobId: "cj-1" }),
      store,
    );
    expect(record).toMatchObject({
      status: "failed",
      failureKind: "runner_failed",
      awsJobId: "cj-1",
      createdCount: 0,
    });
    expect(Object.keys(record).sort()).toEqual(
      [
        "awsJobId",
        "codeReviewId",
        "commit",
        "createdCount",
        "detailsFailed",
        "failureKind",
        "finishedAt",
        "method",
        "scanId",
        "severityCounts",
        "skippedExistingCount",
        "skippedMissingIdCount",
        "startedAt",
        "status",
        "targetRepo",
      ].sort(),
    );
    expect(store.vulns).toEqual([]);
  });

  it("逾時的掃描狀態為 timed_out，保留 AWS 掃描工作編號", async () => {
    const store = new InMemoryScanImportStore();
    const record = await importScanResult(
      failure({ status: "timed_out", failure: "timeout", awsJobId: "cj-9" }),
      store,
    );
    expect(record).toMatchObject({ status: "timed_out", failureKind: "timeout", awsJobId: "cj-9" });
  });

  it("細節取得失敗時仍為完成，並註明（AC3.2.2）", async () => {
    const store = new InMemoryScanImportStore();
    const record = await importScanResult(
      success([finding("f-1")], { detailsFailed: true }),
      store,
    );
    expect(record).toMatchObject({ status: "completed", detailsFailed: true, createdCount: 1 });
  });
});

describe("InMemoryScanImportStore", () => {
  const record = (scanId: string, startedAt: Date): ScanRecord =>
    runningRecord({ scanId, method: "auto", targetRepo: "opendiamonds/juice-shop", startedAt });

  it("列表新到舊，開始時間相同時依 scanId 排序（AC2.1.2）", async () => {
    const store = new InMemoryScanImportStore();
    await store.createRunning(record("scan-b", new Date(2026, 11, 14, 10)));
    await store.createRunning(record("scan-c", new Date(2026, 11, 14, 12)));
    await store.createRunning(record("scan-a", new Date(2026, 11, 14, 10)));
    expect((await store.list()).map((r) => r.scanId)).toEqual(["scan-c", "scan-a", "scan-b"]);
  });

  it("平台重啟：running 改為 failed／interrupted 並回傳筆數，其他紀錄不變（AC3.3.4）", async () => {
    const store = new InMemoryScanImportStore();
    const now = new Date(2026, 11, 14, 15);
    await store.createRunning(record("scan-1", AT));
    await importScanResult(success([finding("f-1")]), store);
    expect(await store.markInterrupted(now)).toBe(1);
    const all = await store.list();
    const interrupted = all.find((r) => r.scanId === "scan-1");
    const done = all.find((r) => r.scanId !== "scan-1");
    expect(interrupted).toMatchObject({
      scanId: "scan-1",
      status: "failed",
      failureKind: "interrupted",
      finishedAt: now,
    });
    expect(done?.status).toBe("completed");
    expect(await store.markInterrupted(now)).toBe(0);
  });

  it("同一個掃描編號不能建立兩次", async () => {
    const store = new InMemoryScanImportStore();
    await store.createRunning(record("scan-1", AT));
    await expect(store.createRunning(record("scan-1", AT))).rejects.toThrow();
  });
});
