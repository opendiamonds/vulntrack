/**
 * 列表頁待分級列顯示缺值欄位（FR2.4、BR4.1、NFR8.2）。
 */
import { afterEach, describe, expect, it } from "vitest";
import type { NewVulnerabilityInput } from "../../src/contracts/registry";
import { createTestApp, testToday, type TestApp } from "../helpers/createTestApp";

let testApp: TestApp | undefined;

afterEach(() => {
  testApp?.db.$client.close();
  testApp = undefined;
});

const baseInput: NewVulnerabilityInput = {
  title: "",
  affectedSystem: "測試系統",
  severity: "high",
  exposure: "yes",
  exploitAvailable: "no",
  discoveredOn: "2026-12-01",
  source: "manual",
};

/** 取出含指定標題那一列的 HTML。 */
function rowOf(html: string, title: string): string | undefined {
  return html
    .split('<tr data-testid="vuln-row">')
    .slice(1)
    .find((row) => row.includes(title));
}

describe("GET / 待分級列的缺值欄位", () => {
  it("嚴重度與曝露未判斷的列顯示「待分級」與「缺：嚴重度、是否對外曝露」；已分級的列沒有", async () => {
    testApp = createTestApp({ seed: false });
    const { app, deps } = testApp;
    const untriaged = deps.registry.create(
      {
        ...baseInput,
        title: "缺值欄位測試漏洞",
        severity: null,
        exposure: "unknown",
        exploitAvailable: "yes",
      },
      testToday,
    );
    const triaged = deps.registry.create({ ...baseInput, title: "已分級測試漏洞" }, testToday);
    expect(untriaged.ok).toBe(true);
    expect(triaged.ok).toBe(true);

    const response = await app.request("/");
    expect(response.status).toBe(200);
    const html = await response.text();

    const untriagedRow = rowOf(html, "缺值欄位測試漏洞");
    expect(untriagedRow).toBeDefined();
    expect(untriagedRow).toContain("待分級");
    expect(untriagedRow).toContain('data-testid="missing-fields"');
    expect(untriagedRow).toContain("缺：嚴重度、是否對外曝露");
    expect(untriagedRow).not.toContain("是否已有公開攻擊程式");

    const triagedRow = rowOf(html, "已分級測試漏洞");
    expect(triagedRow).toBeDefined();
    expect(triagedRow).toContain("P2");
    expect(triagedRow).not.toContain("missing-fields");
  });
});
