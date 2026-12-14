import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAX_REPORT_BYTES, parseReport, readReportUpload } from "../../src/securityAgent/report.js";

const fixture = (name: string) =>
  readFileSync(new URL(`../fixtures/security-agent/${name}`, import.meta.url), "utf8");

describe("parseReport（AC1.7.3、AC1.7.4）", () => {
  it("解析 list-findings 格式：Lab 實際找到的 1 筆", () => {
    const r = parseReport(fixture("list-findings-juice-shop.json"));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.findings).toHaveLength(1);
    expect(r.findings[0]?.riskLevel).toBe("HIGH");
  });

  it("解析 3 筆虛構 finding", () => {
    const r = parseReport(fixture("list-findings-three.json"));
    expect(r.ok && r.findings.length).toBe(3);
  });

  it("不是 JSON 時回 not_json", () => {
    expect(parseReport("# 報告\n這不是 JSON")).toEqual({ ok: false, error: "not_json" });
  });

  it("JSON 結構不符時回 invalid_format", () => {
    expect(parseReport('{"findings": []}')).toEqual({ ok: false, error: "invalid_format" });
    expect(parseReport('{"findingsSummaries": [{"name": "缺少 findingId"}]}')).toEqual({
      ok: false,
      error: "invalid_format",
    });
  });

  it("超過 1 MB 時回 too_large，且不嘗試解析", () => {
    const big = '{"findingsSummaries": []}' + " ".repeat(MAX_REPORT_BYTES);
    expect(parseReport(big)).toEqual({ ok: false, error: "too_large" });
  });

  it("空清單是有效報告", () => {
    expect(parseReport('{"findingsSummaries": []}')).toEqual({ ok: true, findings: [] });
  });

  it("缺 findingId 的 finding 不讓整份報告被拒收（AC1.2.3）", () => {
    const r = parseReport(
      JSON.stringify({
        findingsSummaries: [
          { findingId: "f-1", name: "A", status: "ACTIVE", createdAt: "2026-12-14" },
          { name: "B", status: "ACTIVE", createdAt: "2026-12-14" },
        ],
      }),
    );
    expect(r.ok && r.findings.map((f) => f.findingId)).toEqual(["f-1", undefined]);
  });

  it("解析 plugin 輸出格式：外層編號、細節取得失敗註記與 finding 細節（AC3.2.1、AC3.2.2）", () => {
    const r = parseReport(
      JSON.stringify({
        codeReviewId: "cr-00000000-0000-4000-8000-0000000000bb",
        codeReviewJobId: "cj-00000000-0000-4000-8000-0000000000dd",
        detailsFailed: true,
        findingsSummaries: [
          {
            findingId: "f-1",
            name: "A",
            status: "ACTIVE",
            createdAt: "2026-12-14",
            filePath: "routes/a.ts",
            startLine: 3,
            endLine: 9,
            remediation: "修正",
          },
        ],
      }),
    );
    expect(r).toEqual({
      ok: true,
      codeReviewId: "cr-00000000-0000-4000-8000-0000000000bb",
      codeReviewJobId: "cj-00000000-0000-4000-8000-0000000000dd",
      detailsFailed: true,
      findings: [
        {
          findingId: "f-1",
          name: "A",
          status: "ACTIVE",
          createdAt: "2026-12-14",
          filePath: "routes/a.ts",
          startLine: 3,
          endLine: 9,
          remediation: "修正",
        },
      ],
    });
  });

  it("細節或外層編號格式不符時當成沒有，摘要照常解析（AC3.2.3）", () => {
    const r = parseReport(
      JSON.stringify({
        codeReviewId: "../../etc",
        codeReviewJobId: 42,
        detailsFailed: "yes",
        findingsSummaries: [
          {
            findingId: "f-1",
            name: "A",
            status: "ACTIVE",
            createdAt: "2026-12-14",
            filePath: 7,
            startLine: -1,
            endLine: "x",
            remediation: { text: "?" },
          },
        ],
      }),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.codeReviewId).toBeUndefined();
    expect(r.codeReviewJobId).toBeUndefined();
    expect(r.detailsFailed).toBeUndefined();
    expect(r.findings[0]).toEqual({
      findingId: "f-1",
      name: "A",
      status: "ACTIVE",
      createdAt: "2026-12-14",
    });
  });
});

describe("readReportUpload（AC1.7.3）", () => {
  it("讀出上傳檔的內容", async () => {
    const file = new File(['{"findingsSummaries":[]}'], "report.json", {
      type: "application/json",
    });
    expect(await readReportUpload(file)).toEqual({ ok: true, text: '{"findingsSummaries":[]}' });
  });

  it("沒有選檔、空檔或不是檔案時回報 missing", async () => {
    expect(await readReportUpload(null)).toEqual({ ok: false, error: "missing" });
    expect(await readReportUpload("文字欄位")).toEqual({ ok: false, error: "missing" });
    expect(await readReportUpload(new File([], "empty.json"))).toEqual({
      ok: false,
      error: "missing",
    });
  });

  it("超過 1 MB 時不讀內容，直接回報 too_large", async () => {
    const file = new File([new Uint8Array(MAX_REPORT_BYTES + 1)], "big.json");
    expect(await readReportUpload(file)).toEqual({ ok: false, error: "too_large" });
  });
});
