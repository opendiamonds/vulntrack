/**
 * 盤點純函式 inventorySocReport（Issue #18：FR5.1～FR5.3、FR4.3～FR4.5；AC4～AC7、Q1）。
 * 直接傳入漏洞陣列，不用資料庫。
 */
import { describe, expect, it } from "vitest";
import type { Vulnerability } from "../../src/contracts/domain";
import type { SocAdvisory, SocReport } from "../../src/contracts/soc";
import { inventorySocReport } from "../../src/soc/inventory";

function vuln(overrides: Partial<Vulnerability> & Pick<Vulnerability, "id">): Vulnerability {
  return {
    title: "無關的漏洞",
    affectedSystem: "官網",
    severity: "high",
    exposure: "unknown",
    exploitAvailable: "unknown",
    discoveredOn: "2026-12-01",
    assignee: null,
    source: "manual",
    sourceUrl: null,
    sourceKey: null,
    status: "new",
    priority: "P2",
    dueDate: "2026-12-31",
    issueNumber: null,
    issueUrl: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

const strutsAdvisory: SocAdvisory = {
  title: "Apache Struts 遠端執行漏洞遭大量利用",
  severity: "Critical",
  cveIds: ["CVE-2026-12345"],
  keywords: ["Struts"],
};

function report(...advisories: SocAdvisory[]): SocReport {
  return { reportId: "SOC-20261217-01", receivedOn: "2026-12-17", source: "SOC", advisories };
}

describe("inventorySocReport", () => {
  it("AC4：標題含 Struts 的新發現與標題含 CVE 的處理中漏洞都列出，筆數 2，受影響系統正確", () => {
    const result = inventorySocReport(report(strutsAdvisory), [
      vuln({ id: 1, title: "Struts 2 元件過舊", affectedSystem: "排程主機" }),
      vuln({
        id: 2,
        title: "CVE-2026-12345 尚未修補",
        affectedSystem: "會員系統",
        status: "in_progress",
        priority: "P1",
      }),
      vuln({ id: 3 }),
    ]);
    const [item] = result.advisories;
    expect(item?.count).toBe(2);
    // P1 排在 P2 前面（排序同列表頁）。
    expect(item?.vulns.map((v) => v.id)).toEqual([2, 1]);
    expect(item?.affectedSystems).toEqual(["會員系統", "排程主機"].sort());
    expect(result.distinctVulnCount).toBe(2);
    expect(result.affectedSystems).toEqual(item?.affectedSystems);
    expect(result.needsReviewCount).toBe(0);
  });

  it("AC5：已關閉與接受風險的漏洞符合比對詞也不列出", () => {
    const result = inventorySocReport(report(strutsAdvisory), [
      vuln({ id: 1, title: "Struts 漏洞", status: "closed" }),
      vuln({ id: 2, title: "Struts 漏洞", status: "risk_accepted" }),
      vuln({ id: 3, title: "Struts 漏洞", status: "fixed" }),
    ]);
    expect(result.advisories[0]?.vulns.map((v) => v.id)).toEqual([3]);
    expect(result.distinctVulnCount).toBe(1);
  });

  it("AC6：比對詞 struts 對到標題 Struts（不分大小寫）", () => {
    const result = inventorySocReport(
      report({ title: "小寫比對詞", cveIds: [], keywords: ["struts"] }),
      [vuln({ id: 1, title: "Apache Struts 遠端執行" })],
    );
    expect(result.advisories[0]?.count).toBe(1);
  });

  it("比對受影響系統欄位", () => {
    const result = inventorySocReport(
      report({ title: "排程主機遭攻擊", cveIds: [], keywords: ["排程主機"] }),
      [vuln({ id: 1, title: "套件過舊", affectedSystem: "內部排程主機" }), vuln({ id: 2 })],
    );
    expect(result.advisories[0]?.vulns.map((v) => v.id)).toEqual([1]);
    expect(result.advisories[0]?.affectedSystems).toEqual(["內部排程主機"]);
  });

  it("AC7：沒有相關漏洞的項目計入 needsReviewCount", () => {
    const result = inventorySocReport(
      report(strutsAdvisory, { title: "其他元件", cveIds: [], keywords: ["Log4j"] }),
      [vuln({ id: 1, title: "Struts 漏洞" })],
    );
    expect(result.advisories[1]?.count).toBe(0);
    expect(result.advisories[1]?.affectedSystems).toEqual([]);
    expect(result.needsReviewCount).toBe(1);
  });

  it("Q1：同一筆漏洞符合兩則項目時兩則都列出，整份通報不重複筆數只算一次", () => {
    const result = inventorySocReport(
      report(strutsAdvisory, { title: "排程主機", cveIds: [], keywords: ["排程主機"] }),
      [vuln({ id: 7, title: "Struts 漏洞", affectedSystem: "排程主機" })],
    );
    expect(result.advisories.map((item) => item.count)).toEqual([1, 1]);
    expect(result.distinctVulnCount).toBe(1);
    expect(result.affectedSystems).toEqual(["排程主機"]);
  });

  it("空的漏洞清單：每則項目都是 0 筆，全部需人工確認", () => {
    const result = inventorySocReport(report(strutsAdvisory), []);
    expect(result.advisories[0]?.count).toBe(0);
    expect(result.distinctVulnCount).toBe(0);
    expect(result.affectedSystems).toEqual([]);
    expect(result.needsReviewCount).toBe(1);
  });
});
