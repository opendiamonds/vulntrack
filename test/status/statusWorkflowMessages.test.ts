/**
 * StatusWorkflow 繁中訊息對照測試（BR9.2、NFR8.1、AC4.7.7）。
 */
import { describe, expect, it } from "vitest";
import type { StatusWorkflowReason } from "../../src/contracts/result";
import { statusWorkflowMessages } from "../../src/status/statusWorkflowMessages";

/** 完整的 StatusWorkflowReason 代碼清單。 */
const allReasons = [
  "transition_not_allowed",
  "status_unchanged",
  "must_pass_in_progress_and_fixed",
  "must_be_in_progress_first",
  "retest_method_required",
  "reason_required",
  "p1_cannot_accept_risk",
  "untriaged_cannot_accept_risk",
  "accepted_risk_edit_would_be_p1",
  "closed_locked",
  "cannot_revert_to_unknown",
] as const satisfies readonly StatusWorkflowReason[];

/** 編譯期檢查：清單漏掉任何代碼時，這行會出現型別錯誤。 */
type MissingReason = Exclude<StatusWorkflowReason, (typeof allReasons)[number]>;
const listIsComplete: [MissingReason] extends [never] ? true : false = true;

describe("statusWorkflowMessages", () => {
  it("代碼清單涵蓋全部 StatusWorkflowReason", () => {
    expect(listIsComplete).toBe(true);
  });

  it("鍵集合與完整代碼清單相同", () => {
    expect(Object.keys(statusWorkflowMessages).sort()).toEqual([...allReasons].sort());
  });

  it.each(allReasons)("%s 有非空的繁中訊息", (reason) => {
    expect(statusWorkflowMessages[reason].trim()).not.toBe("");
  });

  // 與 functional-design/rules.md 的訊息表相同。
  it.each<[StatusWorkflowReason, string]>([
    ["closed_locked", "已關閉的漏洞不能再變更狀態"],
    ["status_unchanged", "狀態沒有改變"],
    ["p1_cannot_accept_risk", "P1 漏洞不允許接受風險"],
    // checkEdit 的定案文字（Issue #12：AC6.2.4、AC2.3.5、FR4.2；契約審查 R-05）。
    ["accepted_risk_edit_would_be_p1", "P1 漏洞不允許接受風險，請先重新開啟"],
    ["cannot_revert_to_unknown", "已修復或接受風險的漏洞不能改回未判斷"],
  ])("%s 的訊息為「%s」", (reason, message) => {
    expect(statusWorkflowMessages[reason]).toBe(message);
  });
});
