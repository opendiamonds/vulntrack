/**
 * soc_reports 資料表與 SocReportStore（Issue #18：FR2.3、FR3.2、FR3.3、NFR2、NFR4）。
 * 每個測試一個獨立的記憶體 SQLite；上傳時間以注入的 now 控制。
 */
import { afterEach, describe, expect, it } from "vitest";
import type { AppDatabase } from "../../src/contracts/app";
import type { SocReport } from "../../src/contracts/soc";
import { socReports } from "../../src/db/schema/index";
import { createSocReportStore } from "../../src/soc/socReportStore";
import { createTestDb } from "../helpers/createTestDb";

let db: AppDatabase | undefined;

afterEach(() => {
  db?.$client.close();
  db = undefined;
});

function row(reportId: string) {
  return {
    reportId,
    source: "SOC 每日通報",
    receivedOn: "2026-12-17",
    uploadedAt: "2026-12-17T01:00:00.000Z",
    reportJson: "{}",
  };
}

describe("soc_reports 資料表", () => {
  it("createTestDb() 建出 soc_reports，同一個 report_id 第二次 insert 被唯一索引擋下（FR3.2、FR3.3）", () => {
    db = createTestDb();
    const database = db;
    database.insert(socReports).values(row("SOC-20261217-01")).run();
    expect(() => database.insert(socReports).values(row("SOC-20261217-01")).run()).toThrow(
      /UNIQUE/,
    );
    expect(database.select().from(socReports).all()).toHaveLength(1);
  });
});

function sampleReport(reportId = "SOC-20261217-01"): SocReport {
  return {
    reportId,
    receivedOn: "2026-12-17",
    source: "SOC 每日通報",
    advisories: [
      {
        title: "Apache Struts 遠端執行漏洞遭大量利用",
        severity: "Critical",
        cveIds: ["CVE-2026-12345"],
        keywords: ["Struts", "排程主機"],
      },
    ],
  };
}

/** 每次呼叫往後一分鐘，讓上傳時間可預測。 */
function steppingClock(start = Date.UTC(2026, 11, 17, 1, 0, 0)): () => Date {
  let current = start;
  return () => {
    const value = new Date(current);
    current += 60_000;
    return value;
  };
}

describe("SocReportStore", () => {
  it("存入後用 findById 讀回，內容相同（FR3.2、FR4.1）", () => {
    db = createTestDb();
    const store = createSocReportStore({ db, now: () => new Date("2026-12-17T01:02:03.000Z") });
    const result = store.save(sampleReport());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(store.findById(result.id)).toEqual({
      id: result.id,
      reportId: "SOC-20261217-01",
      source: "SOC 每日通報",
      receivedOn: "2026-12-17",
      uploadedAt: "2026-12-17T01:02:03.000Z",
      report: sampleReport(),
    });
    expect(store.findById(result.id + 1)).toBeUndefined();
  });

  it("重複的 reportId 回 duplicate，existingId 是第一次的 id，且沒有新增第二筆（FR3.3）", () => {
    db = createTestDb();
    const store = createSocReportStore({ db, now: steppingClock() });
    const first = store.save(sampleReport());
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = store.save({ ...sampleReport(), source: "另一個來源" });
    expect(second).toEqual({ ok: false, reason: "duplicate", existingId: first.id });
    expect(db.select().from(socReports).all()).toHaveLength(1);
  });

  it("listRecent 最多回 20 筆，新的在前（FR2.3）", () => {
    db = createTestDb();
    const store = createSocReportStore({ db, now: steppingClock() });
    for (let index = 1; index <= 22; index += 1) {
      store.save(sampleReport(`SOC-${String(index).padStart(2, "0")}`));
    }
    const recent = store.listRecent(20);
    expect(recent).toHaveLength(20);
    expect(recent[0]?.reportId).toBe("SOC-22");
    expect(recent[19]?.reportId).toBe("SOC-03");
    expect(recent[0]).not.toHaveProperty("report");
  });

  it("上傳時間相同時依內部編號大的在前（FR2.3）", () => {
    db = createTestDb();
    const store = createSocReportStore({ db, now: () => new Date("2026-12-17T01:00:00.000Z") });
    store.save(sampleReport("SOC-A"));
    store.save(sampleReport("SOC-B"));
    expect(store.listRecent(20).map((summary) => summary.reportId)).toEqual(["SOC-B", "SOC-A"]);
  });
});
