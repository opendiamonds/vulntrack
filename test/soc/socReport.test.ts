/**
 * SOC 通報解析與上傳檔案讀取（Issue #18：FR3.1、FR3.4、FR3.5）。
 */
import { describe, expect, it } from "vitest";
import { parseSocReport, readSocUpload, SOC_REPORT_MAX_BYTES } from "../../src/soc/socReport";

const issueExample = {
  reportId: "SOC-20261217-01",
  receivedOn: "2026-12-17",
  source: "SOC 每日通報",
  advisories: [
    {
      title: "Apache Struts 遠端執行漏洞遭大量利用",
      severity: "Critical",
      cveIds: ["CVE-2026-12345"],
      keywords: ["Struts", "排程主機"],
    },
  ],
};

function withAdvisory(advisory: Record<string, unknown>): string {
  return JSON.stringify({ ...issueExample, advisories: [advisory] });
}

function invalidMessage(text: string): string {
  const result = parseSocReport(text);
  expect(result.ok).toBe(false);
  if (result.ok || result.reason !== "invalid") {
    throw new Error(`預期 invalid，實際是 ${JSON.stringify(result)}`);
  }
  return result.message;
}

describe("parseSocReport", () => {
  it("Issue 範例可以解析成功", () => {
    const result = parseSocReport(JSON.stringify(issueExample));
    expect(result).toEqual({ ok: true, report: issueExample });
  });

  it("不是 JSON 時回 not_json", () => {
    expect(parseSocReport("{ 這不是 JSON")).toEqual({ ok: false, reason: "not_json" });
  });

  it("advisories 為空陣列時回 invalid，說明提到 advisories", () => {
    const message = invalidMessage(JSON.stringify({ ...issueExample, advisories: [] }));
    expect(message).toBe("advisories 至少要有 1 筆");
  });

  it("比對詞只有 1 個字元時回 invalid", () => {
    const message = invalidMessage(withAdvisory({ title: "某通報", keywords: ["Struts", "X"] }));
    expect(message).toBe("advisories[0].keywords 每個比對詞必須是 2～100 字元");
    expect(message).not.toContain('"X"');
  });

  it("receivedOn 不是有效日期（2026-13-40）時回 invalid", () => {
    const message = invalidMessage(JSON.stringify({ ...issueExample, receivedOn: "2026-13-40" }));
    expect(message).toBe("receivedOn 必須是 YYYY-MM-DD 日期");
    expect(parseSocReport(JSON.stringify({ ...issueExample, receivedOn: "2026-02-30" })).ok).toBe(
      false,
    );
  });

  it("CVE 格式錯誤時回 invalid", () => {
    const message = invalidMessage(withAdvisory({ title: "某通報", cveIds: ["CVE-26-1"] }));
    expect(message).toBe("advisories[0].cveIds 每個 CVE 編號必須符合 CVE-YYYY-NNNN 格式");
  });

  it("cveIds 與 keywords 都是空的時回 invalid", () => {
    const message = invalidMessage(withAdvisory({ title: "某通報", cveIds: [], keywords: [] }));
    expect(message).toBe("advisories[0] 的 cveIds 與 keywords 合計至少要有 1 個");
  });
});

describe("readSocUpload", () => {
  it("沒有檔案時回 missing_file", async () => {
    expect(await readSocUpload(undefined)).toEqual({ ok: false, reason: "missing_file" });
    expect(await readSocUpload("純文字欄位")).toEqual({ ok: false, reason: "missing_file" });
    expect(await readSocUpload(new File([], ""))).toEqual({ ok: false, reason: "missing_file" });
  });

  it("1 MB + 1 byte 的 Blob 回 too_large，且沒有呼叫 text()", async () => {
    const blob = new Blob([new Uint8Array(SOC_REPORT_MAX_BYTES + 1)]);
    let textCalls = 0;
    blob.text = () => {
      textCalls += 1;
      return Promise.resolve("");
    };
    expect(await readSocUpload(blob)).toEqual({ ok: false, reason: "too_large" });
    expect(textCalls).toBe(0);
  });
});
