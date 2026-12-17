import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { MAX_REPORT_BYTES } from "../../../src/securityAgent/report";
import { createTestApp, testToday, type TestApp } from "../../helpers/createTestApp";

const fixtureDir = new URL("../../fixtures/security-agent/", import.meta.url);
const threeFindings = readFileSync(new URL("list-findings-three.json", fixtureDir), "utf8");
/** 種子資料中的受影響系統之一。 */
const system = "會員系統";

let testApp: TestApp | undefined;

afterEach(() => {
  testApp?.db.$client.close();
  testApp = undefined;
});

/** 預設載入種子資料：受影響系統清單有 10 個系統（會員系統、官網…）。 */
function setup(options: { seed?: boolean } = {}): TestApp {
  testApp = createTestApp({ seed: options.seed ?? true });
  return testApp;
}

/** 由掃描建立的漏洞（種子資料以外）。 */
function scanVulns(deps: TestApp["deps"]) {
  return deps.registry
    .list({ untriaged: false }, 1, testToday)
    .items.filter((v) => v.source === "aws_security_agent");
}

function uploadForm(systemName: string | null, report: string | Blob | null): FormData {
  const form = new FormData();
  if (systemName !== null) form.set("system", systemName);
  if (report !== null) {
    const blob =
      typeof report === "string" ? new Blob([report], { type: "application/json" }) : report;
    form.set("report", blob, "report.json");
  }
  return form;
}

async function upload(app: TestApp["app"], form: FormData): Promise<Response> {
  return app.request("/scans/upload", { method: "POST", body: form });
}

function count(html: string, testId: string): number {
  return html.split(`data-testid="${testId}"`).length - 1;
}

function textOf(html: string, testId: string): string | undefined {
  return new RegExp(`data-testid="${testId}"[^>]*>([\\s\\S]*?)<\\/`).exec(html)?.[1];
}

function selectedOption(html: string): string | undefined {
  return /<option value="([^"]*)" selected=""/.exec(html)?.[1];
}

describe("GET /scans", () => {
  it("200，系統下拉列出既有受影響系統（不重複、依名稱排序），導覽列標示「掃描」", async () => {
    const { app } = setup();
    const response = await app.request("/scans");
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("<h1>掃描</h1>");
    expect(html).toContain('data-testid="upload-form"');
    expect(html).toContain('enctype="multipart/form-data"');
    expect(html).toContain('action="./scans/upload"');
    expect(html).not.toContain('name="targetUrl"');
    const options = [...html.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1] ?? "");
    expect(options).toHaveLength(10);
    expect(options).toContain(system);
    expect([...options].sort((a, b) => a.localeCompare(b, "zh-Hant"))).toEqual(options);
    expect(selectedOption(html)).toBe("");
    expect(html).toContain("還沒有掃描紀錄");
    expect(html).toMatch(/<a href="\.\/scans" aria-current="page">\s*掃描\s*<\/a>/);
  });

  it("資料庫還沒有任何受影響系統時，不顯示上傳表單並說明原因", async () => {
    const { app } = setup({ seed: false });
    const html = await (await app.request("/scans")).text();
    expect(count(html, "upload-form")).toBe(0);
    expect(textOf(html, "no-systems")).toContain("還沒有任何受影響系統");
  });
});

describe("POST /scans/upload", () => {
  it("AC1.7.1：選系統上傳 3 筆 finding → 1 筆上傳紀錄與 3 筆待分級漏洞，受影響系統是選的系統", async () => {
    const { app, deps } = setup();
    const response = await upload(app, uploadForm(system, threeFindings));
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("./scan-1?notice=upload_done&added=3");

    const records = await deps.scans.queries.list();
    expect(records).toHaveLength(1);
    expect(records[0]?.method).toBe("upload");
    expect(records[0]?.targetRepo).toBe(system);
    expect(records[0]?.createdCount).toBe(3);

    const created = scanVulns(deps);
    expect(created).toHaveLength(3);
    expect(created.every((v) => v.affectedSystem === system && v.status === "new")).toBe(true);
    expect(created.map((v) => v.severity).sort()).toEqual(["critical", "low", "medium"]);
  });

  it("AC1.7.2：同一份報告對同一系統再上傳一次不重複建立，紀錄新增 0 筆", async () => {
    const { app, deps } = setup();
    await upload(app, uploadForm(system, threeFindings));
    const second = await upload(app, uploadForm(system, threeFindings));
    expect(second.status).toBe(303);
    expect(second.headers.get("location")).toBe("./scan-2?notice=upload_done&added=0");
    expect(scanVulns(deps)).toHaveLength(3);

    const html = await (await app.request("/scans/scan-2")).text();
    expect(textOf(html, "scan-import")).toContain("新增 0 筆漏洞");
    expect(textOf(html, "scan-import")).toContain("3 筆已存在，未重複建立");
  });

  it("同一份報告上傳到不同系統時，各自建立漏洞", async () => {
    const { app, deps } = setup();
    await upload(app, uploadForm(system, threeFindings));
    await upload(app, uploadForm("官網", threeFindings));
    const created = scanVulns(deps);
    expect(created).toHaveLength(6);
    expect(created.filter((v) => v.affectedSystem === "官網")).toHaveLength(3);
  });

  it.each([
    ["不是 JSON", "not json at all", "檔案不是有效的 AWS Security Agent 報告（JSON）"],
    [
      "格式不符",
      JSON.stringify({ findings: [] }),
      "檔案不是有效的 AWS Security Agent 報告（JSON）",
    ],
    ["超過 1 MB", "x".repeat(MAX_REPORT_BYTES + 1), "檔案超過 1 MB"],
  ])("AC1.7.3：%s → 400，標出原因，不建立任何資料", async (_label, report, message) => {
    const { app, deps } = setup();
    const response = await upload(app, uploadForm(system, report));
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(textOf(html, "file-error")).toBe(message);
    // 選的系統保留，不必重選。
    expect(selectedOption(html)).toBe(system);
    expect(await deps.scans.queries.list()).toHaveLength(0);
    expect(scanVulns(deps)).toHaveLength(0);
  });

  it("AC1.7.3：遠超過上限的請求不解析，直接 400", async () => {
    const { app, deps } = setup();
    const huge = "x".repeat(MAX_REPORT_BYTES * 2);
    const response = await upload(app, uploadForm(system, huge));
    expect(response.status).toBe(400);
    expect(textOf(await response.text(), "file-error")).toBe("檔案超過 1 MB");
    expect(await deps.scans.queries.list()).toHaveLength(0);
  });

  it("沒有選檔案 → 400，提示選擇檔案", async () => {
    const { app } = setup();
    const response = await upload(app, uploadForm(system, null));
    expect(response.status).toBe(400);
    expect(textOf(await response.text(), "file-error")).toBe("請選擇要上傳的報告檔");
  });

  it.each([
    ["沒有選", null],
    ["空白", ""],
    ["不在清單中", "不存在的系統"],
    ["是 GitHub 網址", "https://github.com/opendiamonds/juice-shop"],
  ])("系統%s → 400，錯誤標在系統欄位，不建立任何資料", async (_label, systemName) => {
    const { app, deps } = setup();
    const response = await upload(app, uploadForm(systemName, threeFindings));
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(textOf(html, "system-error")).toBe("請從清單選擇系統");
    expect(count(html, "file-error")).toBe(0);
    expect(await deps.scans.queries.list()).toHaveLength(0);
    expect(scanVulns(deps)).toHaveLength(0);
  });
});

describe("GET /scans/:id", () => {
  it("顯示系統、摘要與這次建立的漏洞；報告內容跳脫輸出", async () => {
    const { app } = setup();
    await upload(app, uploadForm(system, threeFindings));
    const response = await app.request("/scans/scan-1?notice=upload_done&added=3");
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain(`${system} 的掃描`);
    expect(textOf(html, "scan-status")).toBe("✓ 完成");
    expect(html).toContain("已匯入報告：新增 3 筆漏洞。");
    expect(textOf(html, "scan-summary")).toContain("報告中有 3 筆 ACTIVE finding");
    expect(count(html, "scan-vuln-row")).toBe(3);
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    // 指向本站的連結是相對網址（FR9.1）。
    expect(html).toContain('href="../scans"');
    expect(html).toMatch(/href="\.\.\/vulns\/\d+"/);
  });

  it("列表頁顯示紀錄與系統，時間連到紀錄頁", async () => {
    const { app } = setup();
    await upload(app, uploadForm(system, threeFindings));
    const html = await (await app.request("/scans")).text();
    expect(count(html, "scan-row")).toBe(1);
    expect(html).toContain('href="./scans/scan-1"');
    expect(html).toContain(`<td>${system}</td>`);
    expect(html).not.toContain("還沒有掃描紀錄");
  });

  it.each(["missing", "..%2F..%2Fetc"])("不存在的紀錄 %s → 404", async (id) => {
    const { app } = setup();
    const response = await app.request(`/scans/${id}`);
    expect(response.status).toBe(404);
    expect(await response.text()).toContain("找不到這筆掃描紀錄");
  });
});
