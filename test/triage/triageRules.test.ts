import { describe, expect, it } from "vitest";
import type { Priority, Severity, TriState } from "../../src/contracts/domain";
import { computeDueDate, computePriority } from "../../src/triage/triageRules";

interface PriorityCase {
  ac: string;
  severity: Severity | null;
  exposure: TriState;
  exploitAvailable: TriState;
  expected: Priority | null;
}

const priorityCases: PriorityCase[] = [
  { ac: "AC2.1.1", severity: "critical", exposure: "yes", exploitAvailable: "yes", expected: "P1" },
  { ac: "AC2.1.2", severity: "high", exposure: "yes", exploitAvailable: "no", expected: "P2" },
  { ac: "AC2.1.3", severity: "critical", exposure: "no", exploitAvailable: "no", expected: "P2" },
  { ac: "AC2.1.4", severity: "high", exposure: "no", exploitAvailable: "no", expected: "P3" },
  { ac: "AC2.1.4", severity: "medium", exposure: "yes", exploitAvailable: "no", expected: "P3" },
  { ac: "AC2.1.5", severity: "medium", exposure: "no", exploitAvailable: "yes", expected: "P4" },
  { ac: "AC2.1.5", severity: "low", exposure: "yes", exploitAvailable: "yes", expected: "P4" },
  { ac: "AC2.1.7", severity: "high", exposure: "yes", exploitAvailable: "yes", expected: "P1" },
  { ac: "AC2.1.7", severity: "high", exposure: "no", exploitAvailable: "yes", expected: "P2" },
  { ac: "AC2.1.6", severity: null, exposure: "yes", exploitAvailable: "yes", expected: null },
  {
    ac: "AC2.1.6",
    severity: "critical",
    exposure: "unknown",
    exploitAvailable: "yes",
    expected: null,
  },
  {
    ac: "AC2.1.6",
    severity: "critical",
    exposure: "yes",
    exploitAvailable: "unknown",
    expected: null,
  },
];

describe("computePriority", () => {
  it.each(priorityCases)(
    "$ac：$severity／曝露 $exposure／攻擊程式 $exploitAvailable → $expected",
    ({ severity, exposure, exploitAvailable, expected }) => {
      expect(computePriority({ severity, exposure, exploitAvailable })).toBe(expected);
    },
  );
});

describe("computeDueDate", () => {
  it.each([
    { priority: "P1" as const, expected: "2026-12-04" },
    { priority: "P2" as const, expected: "2026-12-15" },
    { priority: "P3" as const, expected: "2027-01-30" },
    { priority: "P4" as const, expected: "2027-05-30" },
  ])("發現日 2026-12-01、$priority → $expected", ({ priority, expected }) => {
    expect(computeDueDate({ discoveredOn: "2026-12-01", priority })).toBe(expected);
  });

  it("待分級沒有期限", () => {
    expect(computeDueDate({ discoveredOn: "2026-12-01", priority: null })).toBeNull();
  });

  it("跨月：2026-01-30 + 3 天 → 2026-02-02", () => {
    expect(computeDueDate({ discoveredOn: "2026-01-30", priority: "P1" })).toBe("2026-02-02");
  });

  it("跨年：2026-12-30 + 3 天 → 2027-01-02", () => {
    expect(computeDueDate({ discoveredOn: "2026-12-30", priority: "P1" })).toBe("2027-01-02");
  });

  it("AC2.2.2：優先級改變仍從發現日起算", () => {
    expect(computeDueDate({ discoveredOn: "2026-12-01", priority: "P3" })).toBe("2027-01-30");
    expect(computeDueDate({ discoveredOn: "2026-12-01", priority: "P1" })).toBe("2026-12-04");
  });

  it("日期格式不合法時丟出錯誤", () => {
    expect(() => computeDueDate({ discoveredOn: "2026-02-30", priority: "P1" })).toThrow(
      RangeError,
    );
  });
});
