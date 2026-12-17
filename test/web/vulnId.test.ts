/**
 * parseVulnId（U3：AC6.3.2、functional-spec.md W3、NFR4.8）。
 */
import { describe, expect, it } from "vitest";
import { parseVulnId } from "../../src/web/vulnId";

describe("parseVulnId", () => {
  it.each([
    // W3：正整數且在安全整數範圍內。
    ["1", 1],
    ["42", 42],
    ["9007199254740991", 9007199254740991],
    // W3：不是正整數。
    ["0", null],
    ["-1", null],
    // W3：不是只由數字組成。
    ["1.5", null],
    ["1e3", null],
    ["abc", null],
    ["", null],
    // W3：前導 0。
    ["007", null],
    // 邊界：16 位數但超過 2^53 - 1；20 位數；夾帶其他字元與空白。
    ["9007199254740992", null],
    ["12345678901234567890", null],
    ["1;DROP TABLE", null],
    [" 1", null],
    ["1 ", null],
  ])("%j → %j", (raw, expected) => {
    expect(parseVulnId(raw)).toBe(expected);
  });
});
