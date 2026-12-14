import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_REMEDIATION_LENGTH,
  MAX_TITLE_LENGTH,
  buildDescription,
  mapSeverity,
  splitByExisting,
  summarizeFindings,
  toCandidates,
  truncateTitle,
} from "../../src/securityAgent/mapping.js";
import { parseReport, type ReportFinding } from "../../src/securityAgent/report.js";
import type { TargetRepo } from "../../src/securityAgent/targetUrl.js";

const target: TargetRepo = {
  owner: "opendiamonds",
  repo: "juice-shop",
  url: "https://github.com/opendiamonds/juice-shop",
};
const today = new Date(2026, 11, 14, 12, 0, 0);

function findings(name: string): ReportFinding[] {
  const text = readFileSync(new URL(`../fixtures/security-agent/${name}`, import.meta.url), "utf8");
  const r = parseReport(text);
  if (!r.ok) throw new Error("fixture invalid");
  return r.findings;
}

const base: ReportFinding = {
  findingId: "f-1",
  name: "A",
  status: "ACTIVE",
  riskLevel: "HIGH",
  createdAt: "2026-12-14T00:00:00Z",
};

describe("toCandidates（FR2.2、FR2.3）", () => {
  it("每筆 finding 成為待分級、來源 AWS Security Agent 的新發現漏洞", () => {
    const [c] = toCandidates(findings("list-findings-juice-shop.json"), target, today).candidates;
    expect(c).toMatchObject({
      title: "New GET /rest/basket/:id/summary lacks basket ownership check (IDOR/BOLA)",
      description: null,
      affectedSystem: "juice-shop",
      severity: "High",
      exposed: "unknown",
      exploitAvailable: "unknown",
      source: "AWS Security Agent",
      status: "新發現",
      dedupKey: "aws-security-agent:opendiamonds/juice-shop:f-00000000-0000-4000-8000-000000000001",
    });
    expect(c?.discoveredOn).toMatch(/^2026-12-1[34]$/);
  });

  it("3 筆 finding 對應 3 個候選，嚴重度一一對應", () => {
    const cs = toCandidates(findings("list-findings-three.json"), target, today).candidates;
    expect(cs.map((c) => c.severity)).toEqual(["Critical", "Medium", "Low"]);
  });

  it("riskLevel 對應嚴重度，其他值留空（AC1.1.2）", () => {
    const levels = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFORMATIONAL"];
    const { candidates } = toCandidates(
      levels.map((riskLevel, i) => ({ ...base, findingId: `f-${i}`, riskLevel })),
      target,
      today,
    );
    expect(candidates.map((c) => c.severity)).toEqual(["Critical", "High", "Medium", "Low", null]);
  });

  it("標題中的 HTML 原樣保留為純文字，跳脫交給畫面（AC1.1.5 資料面）", () => {
    const cs = toCandidates(findings("list-findings-three.json"), target, today).candidates;
    expect(cs[2]?.title).toBe("<script>alert(1)</script> Reflected XSS in track-order page");
  });

  it("只匯入 ACTIVE，同一報告中重複的 finding 只算一次（AC1.1.3）", () => {
    const { candidates } = toCandidates(
      [base, { ...base }, { ...base, findingId: "f-2", status: "RESOLVED" }],
      target,
      today,
    );
    expect(candidates).toHaveLength(1);
  });

  it("3 筆中 1 筆缺 findingId：建立 2 筆、缺識別碼略過 1（AC1.2.3）", () => {
    const withoutId: ReportFinding = { name: "B", status: "ACTIVE", createdAt: base.createdAt };
    const r = toCandidates([base, withoutId, { ...base, findingId: "f-3" }], target, today);
    expect(r.candidates.map((c) => c.dedupKey)).toEqual([
      "aws-security-agent:opendiamonds/juice-shop:f-1",
      "aws-security-agent:opendiamonds/juice-shop:f-3",
    ]);
    expect(r.skippedMissingIdCount).toBe(1);
  });

  it("findingId 為空白也算缺識別碼；非 ACTIVE 的不計入", () => {
    const r = toCandidates(
      [
        { ...base, findingId: "  " },
        { name: "C", status: "SUPPRESSED", createdAt: base.createdAt },
      ],
      target,
      today,
    );
    expect(r).toEqual({ candidates: [], skippedMissingIdCount: 1 });
  });

  it("大小寫不同的目標產生相同的去重鍵（AC1.2.2）", () => {
    const upper: TargetRepo = { ...target, owner: "OpenDiamonds", repo: "Juice-Shop" };
    const [a] = toCandidates([base], target, today).candidates;
    const [b] = toCandidates([base], upper, today).candidates;
    expect(a?.dedupKey).toBe(b?.dedupKey);
  });

  it("createdAt 無法解析時用今天", () => {
    const [c] = toCandidates([{ ...base, createdAt: "not-a-date" }], target, today).candidates;
    expect(c?.discoveredOn).toBe("2026-12-14");
  });

  it("有細節時帶入說明，沒有細節時只匯入摘要（AC3.2.1、AC3.2.3）", () => {
    const { candidates } = toCandidates(
      [
        {
          ...base,
          filePath: "routes/basket.ts",
          startLine: 12,
          endLine: 18,
          remediation: "檢查 basket 是否屬於目前使用者",
        },
        { ...base, findingId: "f-2" },
      ],
      target,
      today,
    );
    expect(candidates[0]?.description).toBe(
      "檔案：routes/basket.ts（第 12～18 行）\n修補建議：檢查 basket 是否屬於目前使用者",
    );
    expect(candidates[1]?.description).toBeNull();
  });
});

describe("buildDescription（AC3.2.1、OQ2）", () => {
  it("只有起始行或起訖相同時顯示單一行號", () => {
    expect(buildDescription({ ...base, filePath: "a.ts", startLine: 3 })).toBe(
      "檔案：a.ts（第 3 行）",
    );
    expect(buildDescription({ ...base, filePath: "a.ts", startLine: 3, endLine: 3 })).toBe(
      "檔案：a.ts（第 3 行）",
    );
  });

  it("只有修補建議時只顯示修補建議", () => {
    expect(buildDescription({ ...base, remediation: "改用參數化查詢" })).toBe(
      "修補建議：改用參數化查詢",
    );
  });

  it("修補建議超過 2000 字截斷並加「…」", () => {
    const d = buildDescription({ ...base, remediation: "修".repeat(MAX_REMEDIATION_LENGTH + 50) });
    expect(d).toBe(`修補建議：${"修".repeat(MAX_REMEDIATION_LENGTH)}…`);
  });

  it("整段說明超過 4000 字截斷並加「…」", () => {
    const d = buildDescription({ ...base, filePath: "p".repeat(5000) });
    expect(d).not.toBeNull();
    const chars = Array.from(d ?? "");
    expect(chars).toHaveLength(MAX_DESCRIPTION_LENGTH + 1);
    expect(d?.endsWith("…")).toBe(true);
  });

  it("細節內的 HTML 原樣保留為純文字", () => {
    expect(buildDescription({ ...base, remediation: "<img src=x onerror=alert(1)>" })).toBe(
      "修補建議：<img src=x onerror=alert(1)>",
    );
  });

  it("沒有細節時為 null", () => {
    expect(buildDescription(base)).toBeNull();
  });
});

describe("summarizeFindings（FR3.2、AC2.1.3）", () => {
  it("計算各嚴重度的數量，沒有嚴重度的計為 unrated", () => {
    const { candidates } = toCandidates(
      [
        { ...base, findingId: "f-1", riskLevel: "CRITICAL" },
        { ...base, findingId: "f-2", riskLevel: "HIGH" },
        { ...base, findingId: "f-3", riskLevel: "HIGH" },
        { ...base, findingId: "f-4", riskLevel: "INFO" },
      ],
      target,
      today,
    );
    expect(summarizeFindings(candidates)).toEqual({
      Critical: 1,
      High: 2,
      Medium: 0,
      Low: 0,
      unrated: 1,
    });
  });
});

describe("mapSeverity", () => {
  it("不認得或沒有嚴重度時為 null，由人補上", () => {
    expect(mapSeverity("INFORMATIONAL")).toBeNull();
    expect(mapSeverity(undefined)).toBeNull();
    expect(mapSeverity("critical")).toBe("Critical");
  });
});

describe("truncateTitle（AC1.1.2）", () => {
  it("超過 200 字截斷並加「…」，換行壓成空白", () => {
    const long = "漏".repeat(MAX_TITLE_LENGTH + 10);
    const t = truncateTitle(long);
    expect(Array.from(t)).toHaveLength(MAX_TITLE_LENGTH + 1);
    expect(t.endsWith("…")).toBe(true);
    expect(truncateTitle("a\n  b")).toBe("a b");
  });
});

describe("splitByExisting（FR2.4 去重）", () => {
  it("已存在的去重鍵不再建立", () => {
    const cs = toCandidates(findings("list-findings-three.json"), target, today).candidates;
    const { toCreate, existing } = splitByExisting(cs, new Set([cs[0]!.dedupKey]));
    expect(toCreate).toHaveLength(2);
    expect(existing).toHaveLength(1);
  });

  it("同一份報告再上傳一次，新增 0 筆", () => {
    const cs = toCandidates(findings("list-findings-three.json"), target, today).candidates;
    const { toCreate } = splitByExisting(cs, new Set(cs.map((c) => c.dedupKey)));
    expect(toCreate).toHaveLength(0);
  });
});
