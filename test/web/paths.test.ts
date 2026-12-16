/**
 * 相對網址前綴 rootPrefix 的單元測試（261214-ui-style-refresh：FR9.1）。
 */
import { describe, expect, it } from "vitest";
import { rootPrefix } from "../../src/web/paths";

describe("rootPrefix（FR9.1）", () => {
  it("根目錄與第一層路徑回 ./", () => {
    expect(rootPrefix("/")).toBe("./");
    expect(rootPrefix("/sync")).toBe("./");
  });

  it("兩層路徑回 ../", () => {
    expect(rootPrefix("/vulns/1")).toBe("../");
  });

  it("結尾的 / 視為多一層", () => {
    expect(rootPrefix("/vulns/")).toBe("../");
  });

  it("三層路徑回 ../../", () => {
    expect(rootPrefix("/a/b/c")).toBe("../../");
  });
});
