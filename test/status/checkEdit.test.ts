/**
 * StatusWorkflow.checkEdit 表格式測試（Issue #12：US6.2 AC6.2.4、AC6.2.5，US2.3 AC2.3.5；
 * functional-spec FS5～FS8、ADR-003、ADR-004）。純函式，不需要替身。
 */
import { describe, expect, it } from "vitest";
import { vulnStatuses, type VulnStatus } from "../../src/contracts/domain";
import { failAll, ok, type StatusWorkflowReason } from "../../src/contracts/result";
import type { EditCheckInput } from "../../src/contracts/statusWorkflow";
import { checkEdit, statusWorkflow } from "../../src/status/statusWorkflow";

/** 預設：已分級 P3、曝露與攻擊程式編輯前後都是「否」。 */
function edit(current: VulnStatus, overrides: Partial<EditCheckInput> = {}): EditCheckInput {
  return {
    current,
    priorityAfterEdit: "P3",
    exposure: "no",
    exploitAvailable: "no",
    previousExposure: "no",
    previousExploitAvailable: "no",
    ...overrides,
  };
}

const revertExposure: Partial<EditCheckInput> = {
  exposure: "unknown",
  priorityAfterEdit: null,
};

describe("checkEdit：已關閉（FS5、AC6.2.5）", () => {
  it.each<[string, Partial<EditCheckInput>]>([
    ["沒有改分級欄位", {}],
    ["改回未判斷", revertExposure],
    ["重算為 P1", { priorityAfterEdit: "P1" }],
  ])("%s → 只回 closed_locked，不帶 fields", (_label, overrides) => {
    expect(checkEdit(edit("closed", overrides))).toEqual(failAll(["closed_locked"]));
  });
});

describe("checkEdit：改回未判斷（FS6、AC2.3.5）", () => {
  it.each<[VulnStatus, boolean]>([
    ["new", true],
    ["in_progress", true],
    ["fixed", false],
    ["risk_accepted", false],
  ])("%s 把曝露由「否」改回未判斷：允許 = %s", (current, allowed) => {
    const result = checkEdit(edit(current, revertExposure));
    if (allowed) {
      expect(result).toEqual(ok(undefined));
    } else {
      expect(result).toEqual(
        failAll(["cannot_revert_to_unknown"], { exposure: "cannot_revert_to_unknown" }),
      );
    }
  });

  it.each<VulnStatus>(["fixed", "risk_accepted"])(
    "%s 把攻擊程式由「是」改回未判斷 → fields 只標 exploitAvailable",
    (current) => {
      const result = checkEdit(
        edit(current, {
          previousExploitAvailable: "yes",
          exploitAvailable: "unknown",
          priorityAfterEdit: null,
        }),
      );
      expect(result).toEqual(
        failAll(["cannot_revert_to_unknown"], { exploitAvailable: "cannot_revert_to_unknown" }),
      );
    },
  );

  it("兩欄都改回：原因只收一次、兩欄都標", () => {
    const result = checkEdit(
      edit("fixed", {
        exposure: "unknown",
        exploitAvailable: "unknown",
        previousExposure: "yes",
        priorityAfterEdit: null,
      }),
    );
    expect(result).toEqual(
      failAll(["cannot_revert_to_unknown"], {
        exposure: "cannot_revert_to_unknown",
        exploitAvailable: "cannot_revert_to_unknown",
      }),
    );
  });

  it.each<VulnStatus>(["fixed", "risk_accepted"])(
    "%s 原本就是未判斷、仍是未判斷 → 允許（不算改回）",
    (current) => {
      const result = checkEdit(
        edit(current, {
          previousExposure: "unknown",
          exposure: "unknown",
          priorityAfterEdit: null,
        }),
      );
      expect(result).toEqual(ok(undefined));
    },
  );

  it.each<VulnStatus>(["fixed", "risk_accepted"])("%s 由未判斷補成「是」 → 允許", (current) => {
    const result = checkEdit(
      edit(current, { previousExposure: "unknown", exposure: "yes", priorityAfterEdit: "P4" }),
    );
    expect(result).toEqual(ok(undefined));
  });
});

describe("checkEdit：接受風險重算為 P1（FS7、AC6.2.4）", () => {
  it.each<[VulnStatus, "P1" | "P2" | "P3" | "P4" | null, StatusWorkflowReason | null]>([
    ["risk_accepted", "P1", "accepted_risk_edit_would_be_p1"],
    ["risk_accepted", "P2", null],
    ["risk_accepted", "P3", null],
    ["risk_accepted", "P4", null],
    ["new", "P1", null],
    ["in_progress", "P1", null],
    ["fixed", "P1", null],
  ])("%s 重算為 %s → %s", (current, priorityAfterEdit, reason) => {
    const result = checkEdit(
      edit(current, {
        priorityAfterEdit,
        exposure: "yes",
        exploitAvailable: "yes",
        previousExposure: "yes",
        previousExploitAvailable: "yes",
      }),
    );
    expect(result).toEqual(reason === null ? ok(undefined) : failAll([reason]));
  });

  it("accepted_risk_edit_would_be_p1 不帶 fields", () => {
    const result = checkEdit(edit("risk_accepted", { priorityAfterEdit: "P1" }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fields).toBeUndefined();
  });
});

describe("checkEdit：同時成立（FS8、ADR-004）", () => {
  it("接受風險：改回未判斷在前、變 P1 在後，fields 只有改回的欄位", () => {
    // 攻擊程式改回未判斷但呼叫端仍傳 P1（測試規則組合，不代表真實重算）。
    const result = checkEdit(
      edit("risk_accepted", {
        previousExploitAvailable: "yes",
        exploitAvailable: "unknown",
        priorityAfterEdit: "P1",
      }),
    );
    expect(result).toEqual(
      failAll(["cannot_revert_to_unknown", "accepted_risk_edit_would_be_p1"], {
        exploitAvailable: "cannot_revert_to_unknown",
      }),
    );
  });

  it.each(vulnStatuses.filter((status) => status !== "closed"))(
    "%s 沒有改分級欄位、P3 → 允許",
    (current) => {
      expect(checkEdit(edit(current))).toEqual(ok(undefined));
    },
  );
});

describe("statusWorkflow 物件", () => {
  it("checkEdit 與具名匯出行為相同", () => {
    const input = edit("fixed", revertExposure);
    expect(statusWorkflow.checkEdit(input)).toEqual(checkEdit(input));
  });
});
