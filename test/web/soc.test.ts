/**
 * SOC 通報頁與立即漏洞盤點的路由測試（Issue #18：AC1～AC13；FR1～FR4、FR6、NFR1、NFR3）。
 * 一律經 app.request() 與 multipart FormData，使用記憶體 SQLite、假 logger 與固定的「今天」。
 */
import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import type { VulnStatus } from "../../src/contracts/domain";
import type { NewVulnerabilityInput } from "../../src/contracts/registry";
import { socReports, vulnerabilities } from "../../src/db/schema/index";
import { SOC_REPORT_MAX_BYTES } from "../../src/soc/socReport";
import { createTestApp, testToday, type TestApp } from "../helpers/createTestApp";

let testApp: TestApp | undefined;

afterEach(() => {
  testApp?.db.$client.close();
  testApp = undefined;
});

function setup(...args: Parameters<typeof createTestApp>): TestApp {
  testApp = createTestApp(...args);
  return testApp;
}

const strutsAdvisory = {
  title: "Apache Struts 遠端執行漏洞遭大量利用",
  severity: "Critical",
  cveIds: ["CVE-2026-12345"],
  keywords: ["Struts", "排程主機"],
};

function socReport(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    reportId: "SOC-20261217-01",
    receivedOn: "2026-12-17",
    source: "SOC 每日通報",
    advisories: [strutsAdvisory],
    ...overrides,
  };
}

function upload(app: TestApp["app"], content: string | Uint8Array<ArrayBuffer> | undefined) {
  const form = new FormData();
  if (content !== undefined) {
    form.append("report", new File([content], "soc.json", { type: "application/json" }));
  }
  return app.request("/soc", { method: "POST", body: form });
}

function uploadJson(app: TestApp["app"], report: Record<string, unknown> = socReport()) {
  return upload(app, JSON.stringify(report));
}

function reportCount({ db }: TestApp): number {
  return db.select().from(socReports).all().length;
}

function countOf(html: string, testId: string): number {
  return html.split(`data-testid="${testId}"`).length - 1;
}

function noticeBlock(html: string): string | undefined {
  return /<div[^>]*data-testid="notice"[^>]*>([\s\S]*?)<\/div>/.exec(html)?.[1];
}

function addVuln(
  { deps, db }: TestApp,
  input: Partial<NewVulnerabilityInput> & Pick<NewVulnerabilityInput, "title" | "affectedSystem">,
  status: VulnStatus = "new",
): number {
  const created = deps.registry.create(
    {
      severity: "high",
      exposure: "yes",
      exploitAvailable: "unknown",
      discoveredOn: testToday,
      source: "manual",
      ...(status === "in_progress" ? { initialStatus: "in_progress" } : {}),
      ...input,
    },
    testToday,
    status === "in_progress" ? "seed" : "user",
  );
  if (!created.ok) throw new Error(`建立測試漏洞失敗：${created.reason}`);
  if (status !== "new" && status !== "in_progress") {
    // 狀態流程由其他 Unit 負責；測試直接以 Drizzle 設定狀態。
    db.update(vulnerabilities)
      .set({ status })
      .where(eq(vulnerabilities.id, created.value.id))
      .run();
  }
  return created.value.id;
}

async function uploadAndOpen(t: TestApp, report = socReport()): Promise<string> {
  const response = await uploadJson(t.app, report);
  expect(response.status).toBe(303);
  const location = response.headers.get("location") ?? "";
  const page = await t.app.request(new URL(location, "http://localhost/soc").pathname);
  expect(page.status).toBe(200);
  return page.text();
}

describe("AC1 導覽（FR1）", () => {
  it('/soc 的「SOC 通報」連結是相對的 ./soc 且帶 aria-current="page"；/ 頁不帶', async () => {
    const t = setup();
    const socHtml = await (await t.app.request("/soc")).text();
    expect(socHtml).toMatch(/<a href="\.\/soc" aria-current="page"[^>]*>\s*SOC 通報\s*<\/a>/);
    const listHtml = await (await t.app.request("/")).text();
    const link = /<a[^>]*data-testid="nav-soc"[^>]*>/.exec(listHtml)?.[0];
    expect(link).toContain('href="./soc"');
    expect(link).not.toContain("aria-current");
    expect(listHtml).toMatch(/<a href="\.\/" aria-current="page">/);
  });

  it('/soc/<id> 的「SOC 通報」連結是 ../soc 且帶 aria-current="page"', async () => {
    const t = setup();
    const html = await uploadAndOpen(t);
    expect(html).toMatch(/<a href="\.\.\/soc" aria-current="page"[^>]*>\s*SOC 通報\s*<\/a>/);
  });
});

describe("AC2 GET /soc（FR2）", () => {
  it("200，有標題、上傳表單、檔案欄位與按鈕；空資料庫顯示提示且沒有列表", async () => {
    const t = setup();
    const response = await t.app.request("/soc");
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("<title>SOC 通報｜VulnTrack</title>");
    expect(html).toContain("<h1>SOC 通報</h1>");
    expect(html).toMatch(/<form method="post" action="\.\/soc" enctype="multipart\/form-data"/);
    expect(html).toContain('name="report"');
    expect(html).toMatch(/上傳並盤點/);
    expect(html).toContain("尚未上傳任何 SOC 通報");
    expect(countOf(html, "soc-report-row")).toBe(0);
  });

  it("上傳 2 份後列表新的在前，通報編號連到 ./soc/<id>", async () => {
    let tick = Date.UTC(2026, 11, 14, 1, 0, 0);
    const t = setup({
      socNow: () => {
        tick += 60_000;
        return new Date(tick);
      },
    });
    await uploadJson(t.app, socReport({ reportId: "SOC-OLD" }));
    await uploadJson(t.app, socReport({ reportId: "SOC-NEW" }));
    const html = await (await t.app.request("/soc")).text();
    expect(countOf(html, "soc-report-row")).toBe(2);
    expect(html.indexOf("SOC-NEW")).toBeLessThan(html.indexOf("SOC-OLD"));
    expect(html).toContain('<a href="./soc/2">SOC-NEW</a>');
    expect(html).not.toContain("尚未上傳任何 SOC 通報");
  });
});

describe("AC3 上傳與結果頁（FR3.2、FR4.1）", () => {
  it("上傳範例回 303 到 ./soc/1；GET /soc/1 顯示通報編號、來源、收到日期", async () => {
    const t = setup();
    const response = await uploadJson(t.app);
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("./soc/1");
    expect(reportCount(t)).toBe(1);
    const page = await t.app.request("/soc/1");
    expect(page.status).toBe(200);
    const meta = /<dl[^>]*data-testid="soc-meta"[^>]*>([\s\S]*?)<\/dl>/.exec(
      await page.text(),
    )?.[1];
    expect(meta).toContain("<dd>SOC-20261217-01</dd>");
    expect(meta).toContain("<dd>SOC 每日通報</dd>");
    expect(meta).toContain("<dd>2026-12-17</dd>");
  });
});

describe("AC4～AC7 盤點結果（FR4、FR5）", () => {
  it("AC4：列出兩筆相關漏洞、摘要筆數與受影響系統，連結是 ../vulns/<id>", async () => {
    const t = setup({ seed: false });
    const strutsId = addVuln(t, { title: "Struts 2 元件過舊", affectedSystem: "訂單系統" });
    const cveId = addVuln(
      t,
      { title: "CVE-2026-12345 尚未修補", affectedSystem: "會員系統" },
      "in_progress",
    );
    addVuln(t, { title: "與本通報無關", affectedSystem: "官網" });
    const html = await uploadAndOpen(t);
    expect(countOf(html, "soc-vuln-row")).toBe(2);
    const systems = ["會員系統", "訂單系統"].sort().join("、");
    const summary = /<section[^>]*data-testid="soc-summary"[^>]*>([\s\S]*?)<\/section>/.exec(
      html,
    )?.[1];
    expect(summary).toContain("相關未關閉漏洞 2 筆");
    expect(summary).toContain(`受影響系統：${systems}`);
    expect(summary).toContain("需人工確認 0 則");
    expect(html).toContain(`href="../vulns/${strutsId}"`);
    expect(html).toContain(`href="../vulns/${cveId}"`);
    expect(html).toContain("新發現");
    expect(html).toContain("處理中");
    expect(html).not.toContain("與本通報無關");
  });

  it("AC5：已關閉與接受風險的漏洞不出現", async () => {
    const t = setup({ seed: false });
    addVuln(t, { title: "Struts 已關閉的漏洞", affectedSystem: "A 系統" }, "closed");
    addVuln(t, { title: "Struts 接受風險的漏洞", affectedSystem: "B 系統" }, "risk_accepted");
    const html = await uploadAndOpen(t);
    expect(html).not.toContain("Struts 已關閉的漏洞");
    expect(html).not.toContain("Struts 接受風險的漏洞");
    expect(countOf(html, "soc-vuln-row")).toBe(0);
    expect(html).toContain("相關未關閉漏洞 0 筆");
  });

  it("AC7：沒有相關漏洞的項目顯示提示，頂端顯示「需人工確認 1 則」", async () => {
    const t = setup({ seed: false });
    addVuln(t, { title: "Struts 2 元件過舊", affectedSystem: "訂單系統" });
    const html = await uploadAndOpen(
      t,
      socReport({
        advisories: [strutsAdvisory, { title: "Log4j 新變種", cveIds: [], keywords: ["Log4j"] }],
      }),
    );
    expect(countOf(html, "soc-advisory")).toBe(2);
    expect(countOf(html, "soc-needs-review")).toBe(1);
    expect(html).toContain("平台中沒有找到相關的未關閉漏洞，請人工確認是否受影響");
    expect(html).toContain("需人工確認 1 則");
  });

  it("FR4.2：漏洞資料改變後，重新開啟結果頁會重新盤點", async () => {
    const t = setup({ seed: false });
    const before = await uploadAndOpen(t);
    expect(before).toContain("相關未關閉漏洞 0 筆");
    addVuln(t, { title: "新加入的 Struts 漏洞", affectedSystem: "訂單系統" });
    const after = await (await t.app.request("/soc/1")).text();
    expect(after).toContain("新加入的 Struts 漏洞");
  });
});

describe("AC8 重複上傳（FR3.3）", () => {
  it("同一個 reportId 第二次回 303 到既有那份，資料庫仍只有 1 筆，並顯示已上傳過", async () => {
    const t = setup();
    await uploadJson(t.app);
    const second = await uploadJson(t.app, socReport({ source: "改過的來源" }));
    expect(second.status).toBe(303);
    expect(second.headers.get("location")).toBe("./soc/1?notice=duplicate");
    expect(reportCount(t)).toBe(1);
    const html = await (await t.app.request("/soc/1?notice=duplicate")).text();
    expect(noticeBlock(html)).toContain("這份 SOC 通報已上傳過");
    expect(html).not.toContain("改過的來源");
  });
});

describe("AC9 格式錯誤回 400（FR3.4）", () => {
  const cases: [string, string | undefined, string][] = [
    ["檔案內容不是 JSON", "這不是 JSON", "檔案內容不是有效的 JSON"],
    [
      "advisories 是空陣列",
      JSON.stringify(socReport({ advisories: [] })),
      "advisories 至少要有 1 筆",
    ],
    [
      "有 1 個字元的比對詞",
      JSON.stringify(socReport({ advisories: [{ title: "某通報", keywords: ["X"] }] })),
      "advisories[0].keywords 每個比對詞必須是 2～100 字元",
    ],
    ["沒有選檔案", undefined, "請選擇要上傳的 SOC 通報 JSON 檔"],
  ];

  it.each(cases)("%s → 400，顯示格式不正確與說明，資料庫 0 筆", async (_name, content, detail) => {
    const t = setup();
    const response = await upload(t.app, content);
    expect(response.status).toBe(400);
    const html = await response.text();
    const notice = noticeBlock(html);
    expect(notice).toContain("SOC 通報格式不正確");
    expect(notice).toContain(detail);
    // 重新顯示表單與列表。
    expect(html).toContain('name="report"');
    expect(html).toContain("尚未上傳任何 SOC 通報");
    expect(reportCount(t)).toBe(0);
  });
});

describe("AC10 檔案太大回 413（FR3.5）", () => {
  it("1 MB + 1 byte 的檔案回 413，顯示「檔案超過 1 MB」，資料庫 0 筆", async () => {
    const t = setup();
    const response = await upload(t.app, new Uint8Array(SOC_REPORT_MAX_BYTES + 1));
    expect(response.status).toBe(413);
    expect(noticeBlock(await response.text())).toContain("檔案超過 1 MB");
    expect(reportCount(t)).toBe(0);
  });
});

describe("AC11 跳脫輸出（NFR1）", () => {
  it("title、source、reportId、比對詞含 <script> 時只出現跳脫後的文字", async () => {
    const t = setup({ seed: false });
    const script = "<script>alert(1)</script>";
    const html = await uploadAndOpen(
      t,
      socReport({
        reportId: `R-${script}`,
        source: script,
        advisories: [{ title: script, keywords: [script] }],
      }),
    );
    const listHtml = await (await t.app.request("/soc")).text();
    for (const page of [html, listHtml]) {
      expect(page).not.toContain(script);
      expect(page).toContain("&lt;script&gt;");
    }
  });
});

describe("AC12 404 頁（FR4.6、FR6.1）", () => {
  it.each(["/soc/99999", "/soc/abc", "/soc/0", "/no-such-page"])(
    "GET %s 回 404 與繁中錯誤頁",
    async (path) => {
      const t = setup();
      const response = await t.app.request(path);
      expect(response.status).toBe(404);
      const html = await response.text();
      expect(html.startsWith('<!DOCTYPE html><html lang="zh-Hant">')).toBe(true);
      expect(html).toContain("<h1>找不到頁面</h1>");
      expect(html).toContain("回到漏洞列表");
    },
  );
});

describe("AC13 紀錄（NFR3）", () => {
  it("只記 soc_uploaded、soc_duplicate、soc_rejected，事件不含通報內容", async () => {
    const t = setup();
    await uploadJson(t.app);
    await uploadJson(t.app);
    await upload(t.app, "不是 JSON");
    await upload(t.app, undefined);
    await upload(t.app, new Uint8Array(SOC_REPORT_MAX_BYTES + 1));
    await upload(t.app, JSON.stringify(socReport({ advisories: [] })));
    expect(t.logger.events()).toEqual([
      { event: "soc_uploaded", reportInternalId: 1, advisories: 1 },
      { event: "soc_duplicate", reportInternalId: 1 },
      { event: "soc_rejected", reason: "not_json" },
      { event: "soc_rejected", reason: "missing_file" },
      { event: "soc_rejected", reason: "too_large" },
      { event: "soc_rejected", reason: "invalid" },
    ]);
    const logged = JSON.stringify(t.logger.events());
    for (const content of [strutsAdvisory.title, "SOC-20261217-01", "SOC 每日通報", "Struts"]) {
      expect(logged).not.toContain(content);
    }
  });
});
