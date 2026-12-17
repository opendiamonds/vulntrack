/**
 * StatusWorkflow 測試（FR3.1～FR3.4、BR6.1～BR9.1、US4.3～US4.7、
 * AC4.3.1～AC4.3.5、AC4.4.1～AC4.4.8、AC4.5.1～AC4.5.3、AC4.7.1～AC4.7.6、
 * NFR1.3、NFR2.2～NFR2.4、NFR7.1）。
 */
import { describe, expect, it } from "vitest";
import {
  vulnStatuses,
  type Priority,
  type SourceCode,
  type Vulnerability,
  type VulnStatus,
} from "../../src/contracts/domain";
import { failAll, type Result, type StatusWorkflowReason } from "../../src/contracts/result";
import type { TransitionInput } from "../../src/contracts/statusWorkflow";
import {
  checkTransition,
  isBlank,
  listAllowedTargets,
  statusWorkflow,
  syncFixedReason,
} from "../../src/status/statusWorkflow";

interface Rejection {
  reason: StatusWorkflowReason;
  reasons: StatusWorkflowReason[] | undefined;
  fields: Record<string, StatusWorkflowReason> | undefined;
}

/** 預設是人的變更、P3、理由與複測方式都已填。 */
function person(
  current: VulnStatus,
  target: VulnStatus,
  overrides: Partial<TransitionInput> = {},
): TransitionInput {
  return {
    current,
    target,
    priority: "P3",
    reason: "已與資安主管確認",
    retestMethod: "重新掃描確認已修補",
    changedBy: "person",
    ...overrides,
  };
}

function sync(current: VulnStatus, target: VulnStatus): TransitionInput {
  return {
    current,
    target,
    priority: "P2",
    reason: null,
    retestMethod: null,
    changedBy: "sync",
  };
}

function rejected(result: Result<void, StatusWorkflowReason>): Rejection {
  if (result.ok) throw new Error("預期被拒絕，結果卻是允許");
  return { reason: result.reason, reasons: result.reasons, fields: result.fields };
}

describe("checkTransition：允許的轉換", () => {
  // AC4.3.1、AC4.4.2、AC4.4.8、AC4.5.1、AC4.7.1、AC4.7.6
  it.each<[VulnStatus, VulnStatus]>([
    ["new", "in_progress"],
    ["in_progress", "fixed"],
    ["fixed", "closed"],
    ["new", "risk_accepted"],
    ["in_progress", "risk_accepted"],
    ["fixed", "risk_accepted"],
    ["risk_accepted", "in_progress"],
  ])("人：%s → %s，必填欄位填好時允許", (current, target) => {
    expect(checkTransition(person(current, target))).toEqual({ ok: true, value: undefined });
  });

  it.each<[VulnStatus, Priority]>([
    ["new", "P2"],
    ["in_progress", "P4"],
  ])("人：%s → risk_accepted，優先級 %s 可接受風險", (current, priority) => {
    expect(checkTransition(person(current, "risk_accepted", { priority })).ok).toBe(true);
  });

  // BR6.2：理由與複測方式為 null 也允許。
  it.each<VulnStatus>(["new", "in_progress"])("同步：%s → fixed 允許", (current) => {
    expect(checkTransition(sync(current, "fixed"))).toEqual({ ok: true, value: undefined });
  });

  it("人：沒有必填欄位的轉換不看理由與複測方式", () => {
    const input = person("new", "in_progress", { reason: null, retestMethod: null });
    expect(checkTransition(input).ok).toBe(true);
  });
});

describe("checkTransition：只回一個原因", () => {
  // AC4.3.5：已關閉改任何狀態（含同步、含改成 closed 本身）。
  it.each<VulnStatus>(vulnStatuses)("人：closed → %s 為 closed_locked", (target) => {
    const result = rejected(checkTransition(person("closed", target)));
    expect(result.reason).toBe("closed_locked");
    expect(result.reasons).toEqual(["closed_locked"]);
    expect(result.fields).toBeUndefined();
  });

  it.each<VulnStatus>(vulnStatuses)("同步：closed → %s 為 closed_locked", (target) => {
    expect(rejected(checkTransition(sync("closed", target))).reasons).toEqual(["closed_locked"]);
  });

  // AC4.7.3
  it.each<VulnStatus>(["new", "in_progress", "fixed", "risk_accepted"])(
    "人：%s → 同一個狀態為 status_unchanged",
    (status) => {
      const result = rejected(checkTransition(person(status, status)));
      expect(result.reasons).toEqual(["status_unchanged"]);
      expect(result.fields).toBeUndefined();
    },
  );

  it.each<[VulnStatus, VulnStatus, StatusWorkflowReason]>([
    // AC4.3.4
    ["new", "closed", "must_pass_in_progress_and_fixed"],
    // AC4.7.2
    ["new", "fixed", "must_be_in_progress_first"],
    // AC4.7.4
    ["fixed", "new", "transition_not_allowed"],
    ["fixed", "in_progress", "transition_not_allowed"],
    ["in_progress", "new", "transition_not_allowed"],
    ["in_progress", "closed", "transition_not_allowed"],
    ["risk_accepted", "closed", "transition_not_allowed"],
    ["risk_accepted", "fixed", "transition_not_allowed"],
    ["risk_accepted", "new", "transition_not_allowed"],
  ])("人：%s → %s 為 %s", (current, target, expected) => {
    const result = rejected(checkTransition(person(current, target)));
    expect(result.reason).toBe(expected);
    expect(result.reasons).toEqual([expected]);
    expect(result.fields).toBeUndefined();
  });

  it("不在表內時不檢查必填欄位（BR7.2）", () => {
    const input = person("new", "closed", { reason: null, retestMethod: null, priority: "P1" });
    expect(rejected(checkTransition(input)).reasons).toEqual(["must_pass_in_progress_and_fixed"]);
  });
});

describe("checkTransition：同步的拒絕（Q5 A、BR7.3）", () => {
  it.each<[VulnStatus, VulnStatus]>([
    ["new", "in_progress"],
    ["new", "closed"],
    ["new", "risk_accepted"],
    ["in_progress", "closed"],
    ["fixed", "closed"],
  ])("目標不是 fixed：%s → %s 為 transition_not_allowed", (current, target) => {
    expect(rejected(checkTransition(sync(current, target))).reasons).toEqual([
      "transition_not_allowed",
    ]);
  });

  it.each<[VulnStatus, StatusWorkflowReason]>([
    ["fixed", "status_unchanged"],
    ["closed", "closed_locked"],
    ["risk_accepted", "transition_not_allowed"],
  ])("%s → fixed 為 %s", (current, expected) => {
    const result = rejected(checkTransition(sync(current, "fixed")));
    expect(result.reasons).toEqual([expected]);
    expect(result.fields).toBeUndefined();
  });
});

describe("checkTransition：表內條件", () => {
  // AC4.4.1
  it("P1 接受風險為 p1_cannot_accept_risk", () => {
    const result = rejected(
      checkTransition(person("in_progress", "risk_accepted", { priority: "P1" })),
    );
    expect(result.reasons).toEqual(["p1_cannot_accept_risk"]);
    expect(result.fields).toBeUndefined();
  });

  // AC4.4.6、NFR2.2
  it("P1 又沒填理由時兩個原因都回報，reason 等於 reasons[0]", () => {
    const input = person("new", "risk_accepted", { priority: "P1", reason: null });
    const result = rejected(checkTransition(input));
    expect(result.reasons).toEqual(["p1_cannot_accept_risk", "reason_required"]);
    expect(result.reason).toBe(result.reasons?.[0]);
    expect(result.fields).toEqual({ reason: "reason_required" });
  });

  // AC4.4.5
  it("待分級接受風險且有 triage 時，缺值的分級欄位標在 fields", () => {
    const input = person("fixed", "risk_accepted", {
      priority: null,
      triage: { severity: null, exposure: "yes", exploitAvailable: "unknown" },
    });
    const result = rejected(checkTransition(input));
    expect(result.reasons).toEqual(["untriaged_cannot_accept_risk"]);
    expect(result.fields).toEqual({
      severity: "untriaged_cannot_accept_risk",
      exploitAvailable: "untriaged_cannot_accept_risk",
    });
  });

  it("待分級又沒填理由時，分級原因在前、理由在後", () => {
    const input = person("new", "risk_accepted", {
      priority: null,
      reason: "  ",
      triage: { severity: "high", exposure: "unknown", exploitAvailable: "yes" },
    });
    const result = rejected(checkTransition(input));
    expect(result.reasons).toEqual(["untriaged_cannot_accept_risk", "reason_required"]);
    expect(result.fields).toEqual({
      exposure: "untriaged_cannot_accept_risk",
      reason: "reason_required",
    });
  });

  it("待分級但沒傳 triage 時不標分級欄位", () => {
    const result = rejected(checkTransition(person("new", "risk_accepted", { priority: null })));
    expect(result.reasons).toEqual(["untriaged_cannot_accept_risk"]);
    expect(result.fields).toBeUndefined();
  });

  // NFR2.3：以 priority 為判斷依據，triage 只用來標欄位。
  it("priority 為 null 但 triage 完整時，仍拒絕但不標分級欄位", () => {
    const input = person("new", "risk_accepted", {
      priority: null,
      triage: { severity: "low", exposure: "no", exploitAvailable: "no" },
    });
    const result = rejected(checkTransition(input));
    expect(result.reasons).toEqual(["untriaged_cannot_accept_risk"]);
    expect(result.fields).toBeUndefined();
  });

  // AC4.3.2
  it("關閉沒填複測方式為 retest_method_required", () => {
    const result = rejected(checkTransition(person("fixed", "closed", { retestMethod: null })));
    expect(result.reasons).toEqual(["retest_method_required"]);
    expect(result.fields).toEqual({ retestMethod: "retest_method_required" });
  });

  it("關閉不需要理由", () => {
    expect(checkTransition(person("fixed", "closed", { reason: null })).ok).toBe(true);
  });

  // AC4.5.2
  it("重新開啟沒填理由為 reason_required", () => {
    const result = rejected(
      checkTransition(person("risk_accepted", "in_progress", { reason: null })),
    );
    expect(result.reasons).toEqual(["reason_required"]);
    expect(result.fields).toEqual({ reason: "reason_required" });
  });

  it("重新開啟的理由檢查不受優先級影響", () => {
    const input = person("risk_accepted", "in_progress", { priority: "P1" });
    expect(checkTransition(input).ok).toBe(true);
  });
});

describe("空白判斷（BR6.6）", () => {
  const blanks = ["", "  ", "\n", "\t", "　", " \n　 "];

  it.each(blanks)("isBlank(%j) 為 true", (text) => {
    expect(isBlank(text)).toBe(true);
  });

  it("isBlank(null) 為 true，有內容為 false", () => {
    expect(isBlank(null)).toBe(true);
    expect(isBlank(" 已複測 ")).toBe(false);
  });

  // AC4.3.3
  it.each(blanks)("關閉時複測方式為 %j 視為未填", (retestMethod) => {
    expect(rejected(checkTransition(person("fixed", "closed", { retestMethod }))).reasons).toEqual([
      "retest_method_required",
    ]);
  });

  // AC4.4.3、AC4.4.7
  it.each(blanks)("接受風險時理由為 %j 視為未填", (reason) => {
    expect(rejected(checkTransition(person("new", "risk_accepted", { reason }))).reasons).toEqual([
      "reason_required",
    ]);
  });

  // AC4.5.3
  it.each(blanks)("重新開啟時理由為 %j 視為未填", (reason) => {
    const input = person("risk_accepted", "in_progress", { reason });
    expect(rejected(checkTransition(input)).reasons).toEqual(["reason_required"]);
  });
});

describe("listAllowedTargets（W9、BR8.1、BR8.2）", () => {
  // functional-spec W9 表（P3）。
  it.each<[VulnStatus, VulnStatus[]]>([
    ["new", ["in_progress", "risk_accepted"]],
    ["in_progress", ["fixed", "risk_accepted"]],
    ["fixed", ["closed", "risk_accepted"]],
    ["risk_accepted", ["in_progress"]],
    ["closed", []],
  ])("%s 的下一步為 %j，全部可選", (current, targets) => {
    expect(listAllowedTargets({ current, priority: "P3" })).toEqual(
      targets.map((target) => ({ target, enabled: true })),
    );
  });

  // AC4.7.5
  it("P1 時接受風險停用並附 p1_cannot_accept_risk", () => {
    expect(listAllowedTargets({ current: "in_progress", priority: "P1" })).toEqual([
      { target: "fixed", enabled: true },
      { target: "risk_accepted", enabled: false, disabledReason: "p1_cannot_accept_risk" },
    ]);
  });

  it("待分級時接受風險停用並附 untriaged_cannot_accept_risk", () => {
    expect(listAllowedTargets({ current: "new", priority: null })).toEqual([
      { target: "in_progress", enabled: true },
      { target: "risk_accepted", enabled: false, disabledReason: "untriaged_cannot_accept_risk" },
    ]);
  });

  it("重新開啟不受優先級影響", () => {
    expect(listAllowedTargets({ current: "risk_accepted", priority: "P1" })).toEqual([
      { target: "in_progress", enabled: true },
    ]);
  });
});

describe("清單與 checkTransition 一致（NFR1.3、W9-4）", () => {
  const priorities: (Priority | null)[] = ["P1", "P3", null];
  const combos = vulnStatuses.flatMap((current) =>
    priorities.flatMap((priority) => vulnStatuses.map((target) => ({ current, priority, target }))),
  );

  it.each(combos)("$current → $target（優先級 $priority）", ({ current, priority, target }) => {
    const option = listAllowedTargets({ current, priority }).find((o) => o.target === target);
    const result = checkTransition(person(current, target, { priority }));
    if (option?.enabled === true) {
      expect(result.ok).toBe(true);
    } else {
      expect(result.ok).toBe(false);
    }
    if (option !== undefined && !option.enabled) {
      expect(rejected(result).reason).toBe(option.disabledReason);
    }
  });
});

describe("拒絕結果不外洩輸入文字（NFR2.4）", () => {
  it("拒絕時結果不含理由與複測方式的內容", () => {
    const secret = "SECRET-理由-7f3a";
    const results = [
      checkTransition(person("new", "risk_accepted", { priority: "P1", reason: secret })),
      checkTransition(person("fixed", "closed", { reason: secret, retestMethod: "   " })),
      checkTransition(person("new", "closed", { reason: secret, retestMethod: secret })),
      checkTransition(person("closed", "in_progress", { reason: secret })),
    ];
    for (const result of results) {
      expect(result.ok).toBe(false);
      expect(JSON.stringify(result)).not.toContain(secret);
    }
  });
});

describe("來源中立（NFR7.1）", () => {
  const base: Omit<Vulnerability, "source"> = {
    id: 1,
    title: "登入頁 SQL Injection",
    affectedSystem: "會員系統",
    severity: "high",
    exposure: "yes",
    exploitAvailable: "yes",
    discoveredOn: "2026-12-01",
    assignee: null,
    sourceUrl: null,
    sourceKey: null,
    status: "in_progress",
    priority: "P1",
    dueDate: "2026-12-04",
    issueNumber: null,
    issueUrl: null,
    createdAt: "2026-12-01T00:00:00.000Z",
  };
  const sources: SourceCode[] = ["manual", "dependabot", "aws_security_agent"];
  const vulns: Vulnerability[] = sources.map((source) => ({ ...base, source }));

  it("三種來源的結果相同", () => {
    const outcomes = vulns.map((v) => ({
      accept: checkTransition(person(v.status, "risk_accepted", { priority: v.priority })),
      fix: checkTransition(person(v.status, "fixed", { priority: v.priority })),
      sync: checkTransition({ ...sync(v.status, "fixed"), priority: v.priority }),
      list: listAllowedTargets({ current: v.status, priority: v.priority }),
    }));
    expect(outcomes[1]).toEqual(outcomes[0]);
    expect(outcomes[2]).toEqual(outcomes[0]);
    expect(rejected(outcomes[0]!.accept).reason).toBe("p1_cannot_accept_risk");
  });
});

describe("匯出物件與常數（BR9.1）", () => {
  it("syncFixedReason 是固定的同步理由", () => {
    expect(syncFixedReason).toBe("關聯 Issue 已由合併的 PR 關閉");
  });

  it("statusWorkflow 的方法與具名匯出行為相同", () => {
    const input = person("new", "risk_accepted", { priority: "P1", reason: null });
    expect(statusWorkflow.checkTransition(input)).toEqual(checkTransition(input));
    expect(statusWorkflow.checkTransition(person("new", "in_progress"))).toEqual(
      checkTransition(person("new", "in_progress")),
    );
    expect(statusWorkflow.listAllowedTargets({ current: "fixed", priority: null })).toEqual(
      listAllowedTargets({ current: "fixed", priority: null }),
    );
  });
});

describe("failAll（NFR2.2）", () => {
  it("單項時 reason 等於 reasons[0]，沒有 fields 鍵", () => {
    const result = failAll<StatusWorkflowReason>(["closed_locked"]);
    expect(result).toEqual({ ok: false, reason: "closed_locked", reasons: ["closed_locked"] });
    expect("fields" in result).toBe(false);
  });

  it("多項時 reason 等於 reasons[0]，並帶 fields", () => {
    const result = failAll<StatusWorkflowReason>(["p1_cannot_accept_risk", "reason_required"], {
      reason: "reason_required",
    });
    expect(result.reason).toBe(result.reasons[0]);
    expect(result.reasons).toEqual(["p1_cannot_accept_risk", "reason_required"]);
    expect(result.fields).toEqual({ reason: "reason_required" });
  });

  it("checkTransition 沒有標欄位時結果不含 fields 鍵", () => {
    const result = checkTransition(person("in_progress", "risk_accepted", { priority: "P1" }));
    expect("fields" in result).toBe(false);
  });
});
