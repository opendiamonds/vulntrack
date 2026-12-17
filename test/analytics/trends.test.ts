/**
 * 漏洞趨勢純函式的單元測試（Issue #19：AC3、AC5、AC6、AC7、AC8；FR2.1、FR2.3、FR3.1～FR3.4、FR4.1、FR4.2、FR6.1）。
 * 直接傳入只含 discoveredOn、severity、source、status 的物件與「今天」，不用資料庫、不讀系統時間。
 */
import { describe, expect, it } from "vitest";
import {
  computeVulnTrends,
  defaultTrendWeeks,
  trendWeekOptions,
  type TrendVuln,
} from "../../src/analytics/trends";

const today = "2026-12-17";

function vuln(overrides: Partial<TrendVuln> & Pick<TrendVuln, "discoveredOn">): TrendVuln {
  return { severity: "medium", source: "manual", status: "new", ...overrides };
}

describe("computeVulnTrends：分段", () => {
  it("段數選項為 4、12、26，預設 12（FR2.2）", () => {
    expect(trendWeekOptions).toEqual([4, 12, 26]);
    expect(defaultTrendWeeks).toBe(12);
  });

  it.each([
    [4, "2026-11-20"],
    [12, "2026-09-25"],
    [26, "2026-06-19"],
  ] as const)("weeks=%i 有對應段數，最舊一段起日為 %s（FR2.1）", (weeks, oldestStart) => {
    const result = computeVulnTrends([], today, weeks);
    expect(result.weeks).toBe(weeks);
    expect(result.segments).toHaveLength(weeks);
    expect(result.segments.at(-1)?.startOn).toBe(oldestStart);
    expect(result.segments.map((segment) => segment.index)).toEqual(
      Array.from({ length: weeks }, (_, index) => index),
    );
  });

  it("第 0 段為 today-6～today，第 1 段為 today-13～today-7（FR2.1）", () => {
    const [first, second] = computeVulnTrends([], today, 12).segments;
    expect(first).toMatchObject({ index: 0, startOn: "2026-12-11", endOn: "2026-12-17" });
    expect(second).toMatchObject({ index: 1, startOn: "2026-12-04", endOn: "2026-12-10" });
  });
});

describe("computeVulnTrends：AC3 情境", () => {
  const result = computeVulnTrends(
    [
      vuln({ discoveredOn: "2026-12-17", severity: "high", status: "new" }),
      vuln({ discoveredOn: "2026-12-11", severity: "critical", status: "closed" }),
      vuln({ discoveredOn: "2026-12-10", severity: null, status: "new" }),
    ],
    today,
    12,
  );

  it("第 0 段含今天與起日 2026-12-11：新發現 2、Critical 1、High 1、仍未關閉 1", () => {
    const segment = result.segments[0];
    expect(segment?.total).toBe(2);
    expect(segment?.bySeverity).toEqual({ critical: 1, high: 1, medium: 0, low: 0, unknown: 0 });
    expect(segment?.stillOpen).toBe(1);
  });

  it("2026-12-10 屬於第 1 段：新發現 1、未定 1、仍未關閉 1", () => {
    const segment = result.segments[1];
    expect(segment?.total).toBe(1);
    expect(segment?.bySeverity.unknown).toBe(1);
    expect(segment?.stillOpen).toBe(1);
    expect(result.totalInRange).toBe(3);
  });
});

describe("computeVulnTrends：嚴重度、來源與仍未關閉（FR3.2～FR3.4）", () => {
  it("Critical、High、Medium、Low、未定每一欄各自計數，合計等於新發現", () => {
    const vulns = (["critical", "high", "high", "medium", "low", null] as const).map((severity) =>
      vuln({ discoveredOn: today, severity }),
    );
    const segment = computeVulnTrends(vulns, today, 4).segments[0];
    expect(segment?.bySeverity).toEqual({ critical: 1, high: 2, medium: 1, low: 1, unknown: 1 });
    expect(segment?.total).toBe(6);
  });

  it("手動、Dependabot、AWS Security Agent 每一欄各自計數，合計等於新發現", () => {
    const vulns = (["manual", "dependabot", "dependabot", "aws_security_agent"] as const).map(
      (source) => vuln({ discoveredOn: today, source }),
    );
    const segment = computeVulnTrends(vulns, today, 4).segments[0];
    expect(segment?.bySource).toEqual({ manual: 1, dependabot: 2, aws_security_agent: 1 });
    expect(segment?.total).toBe(4);
  });

  it("new、in_progress、fixed 算仍未關閉；closed、risk_accepted 不算", () => {
    const vulns = (["new", "in_progress", "fixed", "closed", "risk_accepted"] as const).map(
      (status) => vuln({ discoveredOn: today, status }),
    );
    const segment = computeVulnTrends(vulns, today, 4).segments[0];
    expect(segment?.total).toBe(5);
    expect(segment?.stillOpen).toBe(3);
  });
});

describe("computeVulnTrends：範圍外不計入（AC6、FR2.3）", () => {
  it("未來日期與早於最舊一段起日的漏洞不計入任何一段", () => {
    const result = computeVulnTrends(
      [
        vuln({ discoveredOn: "2026-12-18" }),
        vuln({ discoveredOn: "2026-09-24" }),
        vuln({ discoveredOn: "2026-09-25" }),
      ],
      today,
      12,
    );
    expect(result.totalInRange).toBe(1);
    expect(result.segments.at(-1)?.total).toBe(1);
    expect(result.segments[0]?.total).toBe(0);
  });
});

describe("computeVulnTrends：摘要（AC5、FR4.1、FR4.2）", () => {
  function withCounts(recent: number, previous: number): TrendVuln[] {
    return [
      ...Array.from({ length: recent }, () => vuln({ discoveredOn: "2026-11-20" })),
      ...Array.from({ length: previous }, () => vuln({ discoveredOn: "2026-11-19" })),
    ];
  }

  it("最近 4 週 5 筆、前 4 週 2 筆 → 增加 3", () => {
    expect(computeVulnTrends(withCounts(5, 2), today, 12).comparison).toEqual({
      recentTotal: 5,
      previousTotal: 2,
      difference: 3,
      direction: "up",
    });
  });

  it("最近 4 週較少 → 減少；相同 → 持平（weeks=26 也比較）", () => {
    expect(computeVulnTrends(withCounts(1, 4), today, 12).comparison).toMatchObject({
      difference: -3,
      direction: "down",
    });
    expect(computeVulnTrends(withCounts(2, 2), today, 26).comparison).toMatchObject({
      difference: 0,
      direction: "flat",
    });
  });

  it("weeks=4 時不比較，只有最近 4 週合計", () => {
    expect(computeVulnTrends(withCounts(5, 2), today, 4).comparison).toEqual({
      recentTotal: 5,
      previousTotal: null,
      difference: null,
      direction: null,
    });
  });

  it("空陣列時 totalInRange 為 0，每段皆為 0（AC7）", () => {
    const result = computeVulnTrends([], today, 12);
    expect(result.totalInRange).toBe(0);
    expect(result.today).toBe(today);
    expect(result.segments.every((segment) => segment.total === 0 && segment.stillOpen === 0)).toBe(
      true,
    );
  });
});
