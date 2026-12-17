/**
 * isOverdue 測試（FR2.3、BR5.1～BR5.6、US2.4 AC2.4.1～AC2.4.4、US2.5 AC2.5.1／AC2.5.3、
 * NFR1.1、NFR1.2、NFR2.2、NFR2.3、NFR7.1）。
 */
import { describe, expect, it } from "vitest";
import type { IsoDate, SourceCode, VulnStatus, Vulnerability } from "../../src/contracts/domain";
import type { OverdueInput } from "../../src/contracts/triage";
import { computeDueDate, isOverdue, triageRules } from "../../src/triage/triageRules";

/** 已過期限的一組基準輸入；錯誤路徑的測試只改受測欄位。 */
const pastDue: OverdueInput = { dueDate: "2026-12-04", status: "new", today: "2026-12-05" };

/** 取出 isOverdue 丟出的錯誤；沒有丟錯時讓測試失敗。 */
function thrownBy(input: OverdueInput): unknown {
  try {
    isOverdue(input);
  } catch (error) {
    return error;
  }
  throw new Error("isOverdue 沒有丟出錯誤");
}

describe("AC2.4.1：P1 期限邊界，與 U1 computeDueDate 串接（BR5.3、AC2.5.1）", () => {
  const dueResult = computeDueDate({ discoveredOn: "2026-12-01", priority: "P1" });
  const dueDate: IsoDate | null = dueResult.ok ? dueResult.value : null;

  it("P1 發現日 2026-12-01 的期限是 2026-12-04", () => {
    expect(dueResult).toEqual({ ok: true, value: "2026-12-04" });
  });

  it("今天是期限當天（D+3）→ 不逾期", () => {
    expect(isOverdue({ dueDate, status: "new", today: "2026-12-04" })).toBe(false);
  });

  it("今天是期限隔天（D+4）→ 逾期", () => {
    expect(isOverdue({ dueDate, status: "new", today: "2026-12-05" })).toBe(true);
  });
});

describe("AC2.4.2、AC2.4.3：已關閉、接受風險不逾期（BR5.2）", () => {
  it.each<VulnStatus>(["closed", "risk_accepted"])("已過期限，狀態 %s → false", (status) => {
    expect(isOverdue({ ...pastDue, status })).toBe(false);
  });
});

describe("AC2.4.4：待分級（dueDate 為 null）不逾期（BR5.1）", () => {
  it.each<VulnStatus>(["new", "in_progress", "fixed", "closed", "risk_accepted"])(
    "狀態 %s、dueDate 為 null → false",
    (status) => {
      expect(isOverdue({ dueDate: null, status, today: "2026-12-05" })).toBe(false);
    },
  );
});

describe("其餘狀態依日期判斷（BR5.3）", () => {
  it.each<VulnStatus>(["new", "in_progress", "fixed"])("已過期限，狀態 %s → true", (status) => {
    expect(isOverdue({ ...pastDue, status })).toBe(true);
  });

  it("今天早於期限 → false", () => {
    expect(isOverdue({ ...pastDue, today: "2026-12-01" })).toBe(false);
  });
});

describe("日曆日邊界（BR5.4）", () => {
  it.each([
    { name: "跨月", dueDate: "2026-01-31", today: "2026-02-01", expected: true },
    { name: "跨年", dueDate: "2026-12-31", today: "2027-01-01", expected: true },
    { name: "閏年 2/29 隔天", dueDate: "2028-02-29", today: "2028-03-01", expected: true },
    { name: "閏年 2/29 當天", dueDate: "2028-02-29", today: "2028-02-29", expected: false },
  ])("$name：期限 $dueDate、今天 $today → $expected", ({ dueDate, today, expected }) => {
    expect(isOverdue({ dueDate, status: "in_progress", today })).toBe(expected);
  });
});

describe("不合法日期丟出 RangeError（BR5.6、NFR2.2、NFR2.3）", () => {
  it.each(["2026-02-30", "2026/12/01"])("today 為 %s → invalid today，訊息不含輸入", (today) => {
    const error = thrownBy({ ...pastDue, today });
    expect(error).toBeInstanceOf(RangeError);
    expect((error as RangeError).message).toBe("invalid today");
    expect((error as RangeError).message).not.toContain(today);
  });

  it.each(["2026-02-30", "2026/12/04"])(
    "dueDate 為 %s → invalid dueDate，訊息不含輸入",
    (dueDate) => {
      const error = thrownBy({ ...pastDue, dueDate });
      expect(error).toBeInstanceOf(RangeError);
      expect((error as RangeError).message).toBe("invalid dueDate");
      expect((error as RangeError).message).not.toContain(dueDate);
    },
  );

  it("dueDate 為 null 但 today 不合法 → 仍丟出 invalid today", () => {
    expect(() => isOverdue({ dueDate: null, status: "new", today: "2026-02-30" })).toThrow(
      new RangeError("invalid today"),
    );
  });

  it.each<VulnStatus>(["closed", "risk_accepted"])(
    "狀態 %s 但 dueDate 不合法 → 仍丟出 invalid dueDate（先驗日期、後看狀態）",
    (status) => {
      expect(() => isOverdue({ ...pastDue, status, dueDate: "2026-13-01" })).toThrow(
        new RangeError("invalid dueDate"),
      );
    },
  );
});

describe("來源中立與一致性（NFR7.1、AC2.5.1、AC2.5.3、BR5.5）", () => {
  const sources: SourceCode[] = ["manual", "dependabot", "aws_security_agent"];

  function vulnFrom(
    source: SourceCode,
    dueDate: IsoDate | null,
    status: VulnStatus,
  ): Vulnerability {
    return {
      id: 1,
      title: "來源中立測試",
      affectedSystem: "測試系統",
      severity: "critical",
      exposure: "yes",
      exploitAvailable: "yes",
      discoveredOn: "2026-12-01",
      assignee: null,
      source,
      sourceUrl: null,
      sourceKey: null,
      status,
      priority: "P1",
      dueDate,
      issueNumber: null,
      issueUrl: null,
      createdAt: "2026-12-01T00:00:00.000Z",
    };
  }

  it.each([
    { dueDate: "2026-12-04", status: "new", today: "2026-12-05", expected: true },
    { dueDate: "2026-12-04", status: "closed", today: "2026-12-05", expected: false },
    { dueDate: null, status: "in_progress", today: "2026-12-05", expected: false },
  ] satisfies (OverdueInput & { expected: boolean })[])(
    "三種來源結果都是 $expected：期限 $dueDate、狀態 $status",
    ({ dueDate, status, today, expected }) => {
      const results = sources.map((source) => {
        const vuln = vulnFrom(source, dueDate, status);
        return isOverdue({ dueDate: vuln.dueDate, status: vuln.status, today });
      });
      expect(results).toEqual([expected, expected, expected]);
    },
  );

  it("同一組輸入呼叫兩次結果相同", () => {
    expect(isOverdue(pastDue)).toBe(isOverdue(pastDue));
    expect(isOverdue({ ...pastDue, today: "2026-12-04" })).toBe(
      isOverdue({ ...pastDue, today: "2026-12-04" }),
    );
  });

  it("triageRules.isOverdue 與具名匯出是同一個函式", () => {
    expect(triageRules.isOverdue).toBe(isOverdue);
  });
});
