/**
 * TriageRules 繁中訊息對照測試（NFR8.1、NFR8.2、BR3.1、BR4.1）。
 */
import { describe, expect, it } from "vitest";
import {
  formatMissingFields,
  triageFieldLabels,
  triageReasonMessages,
} from "../../src/triage/triageMessages";

describe("triageReasonMessages", () => {
  it("invalid_date 對應繁中訊息", () => {
    expect(triageReasonMessages.invalid_date).toBe("發現日期不是有效的日期");
  });
});

describe("triageFieldLabels", () => {
  it("三個分級欄位都有繁中名稱", () => {
    expect(triageFieldLabels).toEqual({
      severity: "嚴重度",
      exposure: "是否對外曝露",
      exploitAvailable: "是否已有公開攻擊程式",
    });
  });
});

describe("formatMissingFields", () => {
  it("單欄：缺：嚴重度", () => {
    expect(formatMissingFields(["severity"])).toBe("缺：嚴重度");
  });

  it("多欄以「、」相接", () => {
    expect(formatMissingFields(["severity", "exposure", "exploitAvailable"])).toBe(
      "缺：嚴重度、是否對外曝露、是否已有公開攻擊程式",
    );
  });

  it("空清單回傳空字串", () => {
    expect(formatMissingFields([])).toBe("");
  });
});
