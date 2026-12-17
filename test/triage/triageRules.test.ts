/**
 * TriageRules 測試（FR2.1、FR2.2、BR1.1～BR2.5、AC2.1.1～AC2.1.9、AC2.2.1～AC2.2.5、
 * NFR1.2、NFR1.3、NFR2.2、NFR2.3、NFR7.1）。
 */
import { describe, expect, it } from "vitest";
import type {
  Priority,
  Severity,
  SourceCode,
  TriState,
  Vulnerability,
} from "../../src/contracts/domain";
import type { PriorityInput } from "../../src/contracts/triage";
import { computeDueDate, computePriority, missingTriageFields } from "../../src/triage/triageRules";

interface PriorityCase {
  row: number;
  severity: Severity;
  exposure: TriState;
  exploitAvailable: TriState;
  expected: Priority;
}

/** FR2.1 全組合對照表：嚴重度 4 種 × 曝露 是/否 × 攻擊程式 是/否，共 16 列（AC2.1.8）。 */
const priorityTable: PriorityCase[] = [
  { row: 1, severity: "critical", exposure: "yes", exploitAvailable: "yes", expected: "P1" },
  { row: 2, severity: "critical", exposure: "yes", exploitAvailable: "no", expected: "P2" },
  { row: 3, severity: "critical", exposure: "no", exploitAvailable: "yes", expected: "P2" },
  { row: 4, severity: "critical", exposure: "no", exploitAvailable: "no", expected: "P2" },
  { row: 5, severity: "high", exposure: "yes", exploitAvailable: "yes", expected: "P1" },
  { row: 6, severity: "high", exposure: "yes", exploitAvailable: "no", expected: "P2" },
  { row: 7, severity: "high", exposure: "no", exploitAvailable: "yes", expected: "P2" },
  { row: 8, severity: "high", exposure: "no", exploitAvailable: "no", expected: "P3" },
  { row: 9, severity: "medium", exposure: "yes", exploitAvailable: "yes", expected: "P3" },
  { row: 10, severity: "medium", exposure: "yes", exploitAvailable: "no", expected: "P3" },
  { row: 11, severity: "medium", exposure: "no", exploitAvailable: "yes", expected: "P4" },
  { row: 12, severity: "medium", exposure: "no", exploitAvailable: "no", expected: "P4" },
  { row: 13, severity: "low", exposure: "yes", exploitAvailable: "yes", expected: "P4" },
  { row: 14, severity: "low", exposure: "yes", exploitAvailable: "no", expected: "P4" },
  { row: 15, severity: "low", exposure: "no", exploitAvailable: "yes", expected: "P4" },
  { row: 16, severity: "low", exposure: "no", exploitAvailable: "no", expected: "P4" },
];

interface MissingCase {
  label: string;
  input: PriorityInput;
  missing: ReturnType<typeof missingTriageFields>;
}

/** BR1.1：三種缺值各一例，加上全缺（AC2.1.6）。 */
const missingCases: MissingCase[] = [
  {
    label: "嚴重度為空",
    input: { severity: null, exposure: "yes", exploitAvailable: "yes" },
    missing: ["severity"],
  },
  {
    label: "曝露未判斷",
    input: { severity: "critical", exposure: "unknown", exploitAvailable: "yes" },
    missing: ["exposure"],
  },
  {
    label: "攻擊程式未判斷",
    input: { severity: "critical", exposure: "yes", exploitAvailable: "unknown" },
    missing: ["exploitAvailable"],
  },
  {
    label: "三欄全缺",
    input: { severity: null, exposure: "unknown", exploitAvailable: "unknown" },
    missing: ["severity", "exposure", "exploitAvailable"],
  },
];

describe("computePriority", () => {
  it.each(priorityTable)(
    "第 $row 列：$severity／曝露 $exposure／攻擊程式 $exploitAvailable → $expected",
    ({ severity, exposure, exploitAvailable, expected }) => {
      expect(computePriority({ severity, exposure, exploitAvailable })).toBe(expected);
    },
  );

  it.each(missingCases)("AC2.1.6：$label → 待分級（null）", ({ input }) => {
    expect(computePriority(input)).toBeNull();
  });
});

describe("missingTriageFields", () => {
  it("三欄都有值時回傳空清單", () => {
    expect(
      missingTriageFields({ severity: "high", exposure: "no", exploitAvailable: "yes" }),
    ).toEqual([]);
  });

  it.each(missingCases)("BR1.6：$label → $missing", ({ input, missing }) => {
    expect(missingTriageFields(input)).toEqual(missing);
  });

  it("兩欄缺值時仍依固定順序：嚴重度在前、攻擊程式在後", () => {
    expect(
      missingTriageFields({ severity: null, exposure: "no", exploitAvailable: "unknown" }),
    ).toEqual(["severity", "exploitAvailable"]);
  });

  it("清單不為空 ⇔ computePriority 為 null（16 列與缺值列）", () => {
    const inputs: PriorityInput[] = [
      ...priorityTable.map(({ severity, exposure, exploitAvailable }) => ({
        severity,
        exposure,
        exploitAvailable,
      })),
      ...missingCases.map(({ input }) => input),
    ];
    for (const input of inputs) {
      expect(missingTriageFields(input).length > 0).toBe(computePriority(input) === null);
    }
  });
});

describe("computeDueDate", () => {
  it.each([
    { priority: "P1" as const, expected: "2026-12-04" },
    { priority: "P2" as const, expected: "2026-12-15" },
    { priority: "P3" as const, expected: "2027-01-30" },
    { priority: "P4" as const, expected: "2027-05-30" },
  ])("BR2.1：發現日 2026-12-01、$priority → $expected", ({ priority, expected }) => {
    expect(computeDueDate({ discoveredOn: "2026-12-01", priority })).toEqual({
      ok: true,
      value: expected,
    });
  });

  it("BR2.5：待分級沒有期限（ok(null)）", () => {
    expect(computeDueDate({ discoveredOn: "2026-12-01", priority: null })).toEqual({
      ok: true,
      value: null,
    });
  });

  it("跨月：2026-01-30 + 3 天 → 2026-02-02", () => {
    expect(computeDueDate({ discoveredOn: "2026-01-30", priority: "P1" })).toEqual({
      ok: true,
      value: "2026-02-02",
    });
  });

  it("跨年：2026-12-30 + 3 天 → 2027-01-02", () => {
    expect(computeDueDate({ discoveredOn: "2026-12-30", priority: "P1" })).toEqual({
      ok: true,
      value: "2027-01-02",
    });
  });

  it("閏年：2028-02-27 + 3 天 → 2028-03-01", () => {
    expect(computeDueDate({ discoveredOn: "2028-02-27", priority: "P1" })).toEqual({
      ok: true,
      value: "2028-03-01",
    });
  });

  it("平年：2027-02-27 + 3 天 → 2027-03-02", () => {
    expect(computeDueDate({ discoveredOn: "2027-02-27", priority: "P1" })).toEqual({
      ok: true,
      value: "2027-03-02",
    });
  });

  it("AC2.2.2：優先級改變仍從發現日起算", () => {
    expect(computeDueDate({ discoveredOn: "2026-12-01", priority: "P3" })).toEqual({
      ok: true,
      value: "2027-01-30",
    });
    expect(computeDueDate({ discoveredOn: "2026-12-01", priority: "P1" })).toEqual({
      ok: true,
      value: "2026-12-04",
    });
  });
});

describe("computeDueDate：非法發現日期（BR2.4、NFR2.2、NFR2.3）", () => {
  const invalidDate = {
    ok: false,
    reason: "invalid_date",
    fields: { discoveredOn: "invalid_date" },
  };

  it.each([
    { discoveredOn: "2026-02-30", label: "不存在的日期" },
    { discoveredOn: "2026/12/01", label: "格式不是 YYYY-MM-DD" },
  ])("$label（$discoveredOn）回傳 invalid_date，不丟例外", ({ discoveredOn }) => {
    let result: ReturnType<typeof computeDueDate> | undefined;
    expect(() => {
      result = computeDueDate({ discoveredOn, priority: "P2" });
    }).not.toThrow();
    expect(result).toEqual(invalidDate);
  });

  it("待分級加非法日期也回傳 invalid_date", () => {
    expect(computeDueDate({ discoveredOn: "2026-02-30", priority: null })).toEqual(invalidDate);
  });

  it("失敗結果的鍵只有 ok、reason、fields", () => {
    const result = computeDueDate({ discoveredOn: "2026-02-30", priority: "P1" });
    expect(Object.keys(result).sort()).toEqual(["fields", "ok", "reason"]);
  });
});

describe("來源中立（NFR7.1、BR3.2）", () => {
  const sources: SourceCode[] = ["manual", "dependabot", "aws_security_agent"];

  function vulnFrom(source: SourceCode, input: PriorityInput): Vulnerability {
    return {
      id: 1,
      title: "來源中立測試",
      affectedSystem: "測試系統",
      ...input,
      discoveredOn: "2026-12-01",
      assignee: null,
      source,
      sourceUrl: null,
      sourceKey: null,
      status: "new",
      priority: null,
      dueDate: null,
      issueNumber: null,
      issueUrl: null,
      createdAt: "2026-12-01T00:00:00.000Z",
    };
  }

  it.each([
    { severity: "high", exposure: "yes", exploitAvailable: "no" } as const,
    { severity: null, exposure: "unknown", exploitAvailable: "yes" } as const,
  ])("同一組分級欄位在三種來源的結果一致：$severity／$exposure／$exploitAvailable", (input) => {
    const results = sources.map((source) => {
      const { severity, exposure, exploitAvailable, discoveredOn } = vulnFrom(source, input);
      const priority = computePriority({ severity, exposure, exploitAvailable });
      return {
        priority,
        missing: missingTriageFields({ severity, exposure, exploitAvailable }),
        dueDate: computeDueDate({ discoveredOn, priority }),
      };
    });
    for (const result of results) {
      expect(result).toEqual(results[0]);
    }
  });
});
