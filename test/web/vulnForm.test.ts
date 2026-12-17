/**
 * 新增與編輯漏洞表單的路由測試（Issue #12：US6.1 AC6.1.1～AC6.1.10、US6.2 AC6.2.1～AC6.2.9、
 * US2.3 AC2.3.1～AC2.3.5；契約 C2、C15；functional-spec W1～W5、FS1～FS14；security-design 第 1、6 節）。
 * 一律經 app.request()，每個測試一個 createTestApp（獨立的記憶體 SQLite、固定今天 2026-12-14、假 GitHub client）。
 */
import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import type { Vulnerability, VulnStatus } from "../../src/contracts/domain";
import type { NewVulnerabilityInput } from "../../src/contracts/registry";
import { vulnerabilities } from "../../src/db/schema/index";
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

const origin = "http://localhost";
const notFoundText = "找不到這筆漏洞";

type Fields = Record<string, string>;

function post(ctx: TestApp, path: string, body: Fields | URLSearchParams | FormData) {
  const payload =
    body instanceof URLSearchParams || body instanceof FormData ? body : new URLSearchParams(body);
  return ctx.app.request(path, { method: "POST", body: payload });
}

/** 新增表單的有效輸入：High、曝露與攻擊程式皆是、發現日為今天 → P1。 */
function createFields(overrides: Fields = {}): Fields {
  return {
    title: "手動登錄的漏洞",
    affectedSystem: "會員系統",
    severity: "high",
    exposure: "yes",
    exploitAvailable: "yes",
    discoveredOn: testToday,
    assignee: "",
    source: "manual",
    sourceUrl: "",
    ...overrides,
  };
}

/** 預設：High、曝露否、攻擊程式否 → P3，發現日 2026-12-10。 */
function createVuln(ctx: TestApp, overrides: Partial<NewVulnerabilityInput> = {}): Vulnerability {
  const result = ctx.deps.registry.create(
    {
      title: "編輯測試漏洞",
      affectedSystem: "測試系統",
      severity: "high",
      exposure: "no",
      exploitAvailable: "no",
      discoveredOn: "2026-12-10",
      source: "manual",
      ...overrides,
    },
    testToday,
    "sync",
  );
  if (!result.ok) throw new Error(`建立失敗：${result.reason}`);
  return result.value;
}

/** 只在測試中直接改狀態（狀態流程不在本 Unit）。 */
function setStatus(ctx: TestApp, id: number, status: VulnStatus): void {
  ctx.db.update(vulnerabilities).set({ status }).where(eq(vulnerabilities.id, id)).run();
}

function readRow(ctx: TestApp, id: number): Vulnerability {
  const row = ctx.db.select().from(vulnerabilities).where(eq(vulnerabilities.id, id)).get();
  if (row === undefined) throw new Error("找不到測試資料");
  return row;
}

function allRows(ctx: TestApp): Vulnerability[] {
  return ctx.db.select().from(vulnerabilities).all();
}

/** 由目前資料組出編輯表單本文，再覆蓋要改的欄位。 */
function editFields(vuln: Vulnerability, overrides: Fields = {}): Fields {
  const fields: Fields = {
    title: vuln.title,
    affectedSystem: vuln.affectedSystem,
    exposure: vuln.exposure,
    exploitAvailable: vuln.exploitAvailable,
    discoveredOn: vuln.discoveredOn,
    assignee: vuln.assignee ?? "",
  };
  if (vuln.severity !== null) fields.severity = vuln.severity;
  return { ...fields, ...overrides };
}

/** 帶某個 data-testid 的開始標籤。 */
function tagWithTestId(html: string, testId: string): string | undefined {
  return new RegExp(`<[a-z]+[^>]*data-testid="${testId}"[^>]*>`).exec(html)?.[0];
}

function isChecked(html: string, field: string, value: string): boolean {
  return /\schecked(=""|\s|>)/.test(tagWithTestId(html, `vuln-form-${field}-${value}`) ?? "");
}

function summaryBlock(html: string): string | undefined {
  return /<div[^>]*data-testid="vuln-form-error-summary"[^>]*>([\s\S]*?)<\/div>/.exec(html)?.[1];
}

function formOpenTag(html: string): string | undefined {
  return /<form[^>]*data-testid="vuln-form"[^>]*>/.exec(html)?.[0];
}

function expectRedirect(response: Response, location: string, requestPath: string, path: string) {
  expect(response.status).toBe(303);
  expect(response.headers.get("location")).toBe(location);
  expect(new URL(location, `${origin}${requestPath}`).pathname).toBe(path);
}

describe("GET /vulns/new（W1、AC6.1.2、AC6.1.9、AC6.1.10）", () => {
  it("200；預設：曝露與攻擊程式「否」、只有是／否、發現日期今天、來源手動、嚴重度不選", async () => {
    const ctx = setup();
    const response = await ctx.app.request("/vulns/new");
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("<h1>新增漏洞</h1>");
    for (const field of ["exposure", "exploitAvailable"]) {
      expect(isChecked(html, field, "no")).toBe(true);
      expect(isChecked(html, field, "yes")).toBe(false);
      expect(tagWithTestId(html, `vuln-form-${field}-unknown`)).toBeUndefined();
    }
    expect(tagWithTestId(html, "vuln-form-discoveredOn-input")).toContain(`value="${testToday}"`);
    expect(isChecked(html, "source", "manual")).toBe(true);
    expect(isChecked(html, "source", "aws_security_agent")).toBe(false);
    expect(tagWithTestId(html, "vuln-form-source-dependabot")).toBeUndefined();
    for (const severity of ["critical", "high", "medium", "low"]) {
      expect(isChecked(html, "severity", severity)).toBe(false);
    }
    expect(formOpenTag(html)).toContain('action="../vulns"');
    expect(formOpenTag(html)).toContain('method="post"');
    expect(tagWithTestId(html, "vuln-form-cancel")).toContain('href="../"');
  });

  it("每個欄位有 label；文字欄位以 for 對應，radio 群組用 fieldset + legend", async () => {
    const ctx = setup();
    const html = await (await ctx.app.request("/vulns/new")).text();
    for (const field of ["title", "affectedSystem", "discoveredOn", "assignee", "sourceUrl"]) {
      expect(html).toContain(`<label for="field-${field}">`);
      expect(html).toContain(`id="field-${field}"`);
    }
    for (const field of ["severity", "exposure", "exploitAvailable", "source"]) {
      expect(tagWithTestId(html, `vuln-form-${field}-group`)).toMatch(/^<fieldset/);
    }
    expect(html).toContain("<legend>嚴重度</legend>");
  });

  it("導覽列「新增漏洞」在新增頁標示為目前頁；其他頁不標示（AC6.1.9）", async () => {
    const ctx = setup();
    const onNew = await (await ctx.app.request("/vulns/new")).text();
    const link = tagWithTestId(onNew, "nav-new-vuln");
    expect(link).toContain('href="../vulns/new"');
    expect(link).toContain('aria-current="page"');
    const onList = await (await ctx.app.request("/")).text();
    const listLink = tagWithTestId(onList, "nav-new-vuln");
    expect(listLink).toContain('href="./vulns/new"');
    expect(listLink).not.toContain("aria-current");
    const onDetail = await (await ctx.app.request("/vulns/1")).text();
    expect(tagWithTestId(onDetail, "nav-new-vuln")).toContain('href="../vulns/new"');
  });
});

describe("POST /vulns 成功（W2、AC6.1.1、AC6.1.4、AC6.1.6）", () => {
  it("303 導向相對網址 vulns/<id>?notice=created；建立手動、新發現、P1、期限 +3 天", async () => {
    const ctx = setup({ seed: false });
    const response = await post(ctx, "/vulns", createFields({ title: "  前後有空白  " }));
    const [row] = allRows(ctx);
    expect(row).toBeDefined();
    if (row === undefined) return;
    expectRedirect(response, `vulns/${row.id}?notice=created`, "/vulns", `/vulns/${row.id}`);
    expect(row).toMatchObject({
      title: "前後有空白",
      source: "manual",
      status: "new",
      priority: "P1",
      dueDate: "2026-12-17",
      assignee: null,
      sourceUrl: null,
      sourceKey: null,
    });
  });

  it("導向後的詳細頁顯示「已新增漏洞」（role=status）", async () => {
    const ctx = setup({ seed: false });
    await post(ctx, "/vulns", createFields());
    const [row] = allRows(ctx);
    const html = await (await ctx.app.request(`/vulns/${row?.id}?notice=created`)).text();
    const notice = tagWithTestId(html, "notice");
    expect(notice).toContain('role="status"');
    expect(html).toContain("<p>已新增漏洞</p>");
  });

  it("來源 AWS Security Agent、來源連結空白 → 建立 aws_security_agent，列表顯示來源名稱", async () => {
    const ctx = setup({ seed: false });
    const response = await post(ctx, "/vulns", createFields({ source: "aws_security_agent" }));
    expect(response.status).toBe(303);
    expect(allRows(ctx)[0]).toMatchObject({ source: "aws_security_agent", sourceUrl: null });
    const list = await (await ctx.app.request("/")).text();
    expect(list).toContain("AWS Security Agent");
  });

  it("處理人與 https 來源連結有填時存下（去除前後空白）", async () => {
    const ctx = setup({ seed: false });
    const response = await post(
      ctx,
      "/vulns",
      createFields({ assignee: " 王小明 ", sourceUrl: " https://example.com/finding/1 " }),
    );
    expect(response.status).toBe(303);
    expect(allRows(ctx)[0]).toMatchObject({
      assignee: "王小明",
      sourceUrl: "https://example.com/finding/1",
    });
  });

  it("剛好上限通過；字數以 Unicode 字元計算（AC6.1.8）", async () => {
    const ctx = setup({ seed: false });
    const response = await post(
      ctx,
      "/vulns",
      createFields({
        title: "😀".repeat(200),
        affectedSystem: "系".repeat(100),
        assignee: "人".repeat(100),
        sourceUrl: `https://example.com/${"a".repeat(2000 - 20)}`,
      }),
    );
    expect(response.status).toBe(303);
    expect(allRows(ctx)).toHaveLength(1);
  });

  it("標題含 <script> 在詳細頁以純文字顯示（AC6.1.5、FS14）", async () => {
    const ctx = setup({ seed: false });
    await post(ctx, "/vulns", createFields({ title: "<script>alert(1)</script>" }));
    const [row] = allRows(ctx);
    const html = await (await ctx.app.request(`/vulns/${row?.id}`)).text();
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<script>alert(1)</script>");
  });
});

describe("POST /vulns 驗證失敗（W2、FS13、AC6.1.3～AC6.1.5、AC6.1.7、AC6.1.8、AC6.1.10）", () => {
  it("空白與只含空白的必填欄位 → 400，不建立；摘要、欄位錯誤、aria 屬性、保留輸入", async () => {
    const ctx = setup({ seed: false });
    const response = await post(
      ctx,
      "/vulns",
      createFields({ title: "   ", affectedSystem: "", severity: "", assignee: "保留的處理人" }),
    );
    expect(response.status).toBe(400);
    expect(allRows(ctx)).toHaveLength(0);
    const html = await response.text();
    const summary = summaryBlock(html) ?? "";
    expect(html).toContain('role="alert"');
    expect(html).toMatch(/<h2 tabindex="-1" autofocus="">/);
    expect(summary).toContain("有 3 個欄位需要修正");
    expect(summary).toContain('<a href="#field-title">標題：請填寫標題</a>');
    expect(summary).toContain('<a href="#field-affectedSystem">受影響系統：請填寫受影響系統</a>');
    expect(summary).toContain('<a href="#field-severity">嚴重度：請選擇嚴重度</a>');
    // 欄位由上到下。
    expect(summary.indexOf("標題：")).toBeLessThan(summary.indexOf("受影響系統："));
    expect(summary.indexOf("受影響系統：")).toBeLessThan(summary.indexOf("嚴重度："));
    const titleInput = tagWithTestId(html, "vuln-form-title-input") ?? "";
    expect(titleInput).toContain('aria-invalid="true"');
    expect(titleInput).toContain('aria-describedby="title-error"');
    expect(html).toMatch(
      /<p class="form-error" id="title-error"[^>]*><span aria-hidden="true">✕<\/span> 請填寫標題<\/p>/,
    );
    const severityGroup = tagWithTestId(html, "vuln-form-severity-group") ?? "";
    expect(severityGroup).toContain('aria-invalid="true"');
    expect(severityGroup).toContain('aria-describedby="severity-error"');
    expect(tagWithTestId(html, "vuln-form-assignee-input")).toContain('value="保留的處理人"');
    expect(tagWithTestId(html, "vuln-form-assignee-input")).not.toContain("aria-invalid");
    expect(isChecked(html, "exposure", "yes")).toBe(true);
    // 重新顯示時 action 依實際的 POST 路徑計算。
    expect(formOpenTag(html)).toContain('action="./vulns"');
  });

  it.each<[string, string, string]>([
    ["severity", "extreme", "嚴重度的值不正確"],
    ["exposure", "maybe", "對外曝露的值不正確"],
    ["exposure", "unknown", "對外曝露的值不正確"],
    ["exploitAvailable", "unknown", "已有公開攻擊程式的值不正確"],
    ["source", "dependabot", "來源的值不正確"],
    ["sourceUrl", "javascript:alert(1)", "請填寫 http:// 或 https:// 開頭的網址"],
    ["sourceUrl", "ftp://example.com/x", "請填寫 http:// 或 https:// 開頭的網址"],
    ["sourceUrl", "https://", "請填寫 http:// 或 https:// 開頭的網址"],
    ["discoveredOn", "2026-02-30", "請填寫有效的日期（YYYY-MM-DD）"],
    ["discoveredOn", "2026/12/01", "請填寫有效的日期（YYYY-MM-DD）"],
    ["discoveredOn", "", "請填寫發現日期"],
  ])("%s=%j → 400，標出該欄「%s」，不建立", async (field, value, message) => {
    const ctx = setup({ seed: false });
    const response = await post(ctx, "/vulns", createFields({ [field]: value }));
    expect(response.status).toBe(400);
    expect(allRows(ctx)).toHaveLength(0);
    const html = await response.text();
    expect(summaryBlock(html)).toContain(`<a href="#field-${field}">`);
    expect(html).toContain(`id="${field}-error"`);
    expect(html).toContain(message);
  });

  it.each<[string, string, string]>([
    ["title", "a".repeat(201), "標題最多 200 字"],
    ["title", `  ${"😀".repeat(201)}  `, "標題最多 200 字"],
    ["affectedSystem", "a".repeat(101), "受影響系統最多 100 字"],
    ["assignee", "a".repeat(101), "處理人最多 100 字"],
    ["sourceUrl", `https://example.com/${"a".repeat(2000)}`, "來源連結最多 2000 字"],
  ])("%s 超過上限 → 400「%s」", async (field, value, message) => {
    const ctx = setup({ seed: false });
    const response = await post(ctx, "/vulns", createFields({ [field]: value }));
    expect(response.status).toBe(400);
    expect(allRows(ctx)).toHaveLength(0);
    expect(await response.text()).toContain(message);
  });

  it("發現日期晚於今天 → 400，登錄層原因轉成欄位錯誤「不能晚於今天（2026-12-14）」", async () => {
    const ctx = setup({ seed: false });
    const response = await post(ctx, "/vulns", createFields({ discoveredOn: "2026-12-15" }));
    expect(response.status).toBe(400);
    expect(allRows(ctx)).toHaveLength(0);
    const html = await response.text();
    expect(summaryBlock(html)).toContain(
      '<a href="#field-discoveredOn">發現日期：不能晚於今天（2026-12-14）</a>',
    );
    expect(tagWithTestId(html, "vuln-form-discoveredOn-input")).toContain('value="2026-12-15"');
  });

  it("值不是字串（multipart 的檔案）視為未填 → 400 required", async () => {
    const ctx = setup({ seed: false });
    const form = new FormData();
    for (const [key, value] of Object.entries(createFields())) {
      if (key !== "title") form.append(key, value);
    }
    form.append("title", new File(["偽裝成標題的檔案"], "title.txt", { type: "text/plain" }));
    const response = await post(ctx, "/vulns", form);
    expect(response.status).toBe(400);
    expect(allRows(ctx)).toHaveLength(0);
    expect(summaryBlock(await response.text())).toContain("標題：請填寫標題");
  });

  it("同名欄位送兩次不回 500，存下的是其中一個送出的值", async () => {
    const ctx = setup({ seed: false });
    const body = new URLSearchParams(createFields());
    body.append("title", "第二個標題");
    const response = await post(ctx, "/vulns", body);
    expect(response.status).toBe(303);
    expect(["手動登錄的漏洞", "第二個標題"]).toContain(allRows(ctx)[0]?.title);
  });

  it("本文不是表單（JSON）→ 當成全部空白，400", async () => {
    const ctx = setup({ seed: false });
    const response = await ctx.app.request("/vulns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(createFields()),
    });
    expect(response.status).toBe(400);
    expect(allRows(ctx)).toHaveLength(0);
  });
});

describe("GET /vulns/:id/edit（W3、AC6.2.3、AC2.3.4）", () => {
  it("200；預填目前值、三個選項、來源與來源連結唯讀", async () => {
    const ctx = setup({ seed: false });
    const vuln = createVuln(ctx, {
      assignee: "陳開發",
      source: "dependabot",
      sourceUrl: "https://github.com/example/repo/security/dependabot/3",
      sourceKey: "dependabot:3",
    });
    const response = await ctx.app.request(`/vulns/${vuln.id}/edit`);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain(`<h1>編輯漏洞：編輯測試漏洞</h1>`);
    expect(tagWithTestId(html, "vuln-form-title-input")).toContain('value="編輯測試漏洞"');
    expect(tagWithTestId(html, "vuln-form-assignee-input")).toContain('value="陳開發"');
    expect(isChecked(html, "severity", "high")).toBe(true);
    for (const value of ["unknown", "yes", "no"]) {
      expect(tagWithTestId(html, `vuln-form-exposure-${value}`)).toBeDefined();
    }
    expect(html).toContain('<label for="field-exposure-unknown">未判斷</label>');
    expect(isChecked(html, "exposure", "no")).toBe(true);
    const readOnly = /<dl[^>]*data-testid="vuln-form-readonly-source"[^>]*>([\s\S]*?)<\/dl>/.exec(
      html,
    )?.[1];
    expect(readOnly).toContain("Dependabot");
    expect(readOnly).toContain("https://github.com/example/repo/security/dependabot/3");
    expect(html).not.toContain('name="source"');
    expect(html).not.toContain('name="sourceUrl"');
    expect(formOpenTag(html)).toContain(`action="../../vulns/${vuln.id}"`);
    expect(tagWithTestId(html, "vuln-form-cancel")).toContain(`href="../../vulns/${vuln.id}"`);
    expect(tagWithTestId(html, "vuln-form-submit")).toBeDefined();
    expect(html).toContain("儲存");
  });

  it("來源連結空白顯示「無」", async () => {
    const ctx = setup({ seed: false });
    const vuln = createVuln(ctx);
    const html = await (await ctx.app.request(`/vulns/${vuln.id}/edit`)).text();
    expect(html).toContain("<dt>來源連結</dt><dd>無</dd>");
  });

  it("待分級 → 標題「補齊分級：<標題>」；嚴重度原本空白時四個都不選並顯示說明", async () => {
    const ctx = setup({ seed: false });
    const vuln = createVuln(ctx, {
      source: "aws_security_agent",
      severity: null,
      exposure: "unknown",
      exploitAvailable: "unknown",
    });
    const html = await (await ctx.app.request(`/vulns/${vuln.id}/edit`)).text();
    expect(html).toContain("<h1>補齊分級：編輯測試漏洞</h1>");
    for (const severity of ["critical", "high", "medium", "low"]) {
      expect(isChecked(html, "severity", severity)).toBe(false);
    }
    expect(html).toContain("這筆漏洞還沒有嚴重度；選了之後就不能再清空");
    expect(isChecked(html, "exposure", "unknown")).toBe(true);
  });

  it("已關閉 → 400，顯示「已關閉的漏洞不能編輯」與回詳細頁連結，不顯示表單", async () => {
    const ctx = setup({ seed: false });
    const vuln = createVuln(ctx);
    setStatus(ctx, vuln.id, "closed");
    const response = await ctx.app.request(`/vulns/${vuln.id}/edit`);
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(tagWithTestId(html, "vuln-form-closed")).toContain('role="alert"');
    expect(html).toContain("已關閉的漏洞不能編輯");
    expect(tagWithTestId(html, "vuln-form-closed-back-link")).toContain(
      `href="../../vulns/${vuln.id}"`,
    );
    expect(formOpenTag(html)).toBeUndefined();
  });

  it.each(["/vulns/999/edit", "/vulns/abc/edit", "/vulns/0/edit"])(
    "%s → 404「找不到這筆漏洞」（AC6.2.6）",
    async (path) => {
      const ctx = setup();
      const response = await ctx.app.request(path);
      expect(response.status).toBe(404);
      expect(await response.text()).toContain(notFoundText);
    },
  );
});

describe("POST /vulns/:id 成功（W4、AC6.2.1、AC6.2.3、AC6.2.8、AC6.2.9、AC2.3.1～AC2.3.3、AC2.3.5）", () => {
  it("High P3 改成曝露、攻擊程式皆是 → 303 導向 <id>?notice=updated，P1、期限 +3 天、狀態不變", async () => {
    const ctx = setup({ seed: false });
    const vuln = createVuln(ctx);
    setStatus(ctx, vuln.id, "in_progress");
    const path = `/vulns/${vuln.id}`;
    const response = await post(
      ctx,
      path,
      editFields(vuln, { exposure: "yes", exploitAvailable: "yes" }),
    );
    expectRedirect(response, `${vuln.id}?notice=updated`, path, path);
    expect(readRow(ctx, vuln.id)).toMatchObject({
      priority: "P1",
      dueDate: "2026-12-13",
      status: "in_progress",
    });
  });

  it("夾帶 source、sourceUrl、status 一律忽略；Issue 欄位不變", async () => {
    const ctx = setup({ seed: false });
    const vuln = createVuln(ctx, { sourceUrl: "https://example.com/original" });
    ctx.db
      .update(vulnerabilities)
      .set({ issueNumber: 7, issueUrl: "https://github.com/example/repo/issues/7" })
      .where(eq(vulnerabilities.id, vuln.id))
      .run();
    const before = readRow(ctx, vuln.id);
    const response = await post(
      ctx,
      `/vulns/${vuln.id}`,
      editFields(vuln, {
        title: "新的標題",
        source: "dependabot",
        sourceUrl: "https://evil.example.com/",
        status: "closed",
      }),
    );
    expect(response.status).toBe(303);
    expect(readRow(ctx, vuln.id)).toEqual({ ...before, title: "新的標題" });
  });

  it("待分級補齊兩欄 → 詳細頁顯示「已儲存變更」與算出的優先級（AC2.3.1）", async () => {
    const ctx = setup({ seed: false });
    const vuln = createVuln(ctx, {
      source: "dependabot",
      exposure: "unknown",
      exploitAvailable: "unknown",
    });
    const response = await post(
      ctx,
      `/vulns/${vuln.id}`,
      editFields(vuln, { exposure: "yes", exploitAvailable: "no" }),
    );
    const location = response.headers.get("location") ?? "";
    const target = new URL(location, `${origin}/vulns/${vuln.id}`);
    const html = await (await ctx.app.request(`${target.pathname}${target.search}`)).text();
    expect(html).toContain("<p>已儲存變更</p>");
    expect(tagWithTestId(html, "notice")).toContain('role="status"');
    expect(html).toMatch(/data-testid="detail-priority">P2</);
    expect(readRow(ctx, vuln.id)).toMatchObject({ priority: "P2", dueDate: "2026-12-24" });
  });

  it("只補一欄 → 可以存但仍待分級，詳細頁列出還缺的欄位（AC2.3.3）", async () => {
    const ctx = setup({ seed: false });
    const vuln = createVuln(ctx, {
      source: "dependabot",
      exposure: "unknown",
      exploitAvailable: "unknown",
    });
    const response = await post(ctx, `/vulns/${vuln.id}`, editFields(vuln, { exposure: "no" }));
    expect(response.status).toBe(303);
    expect(readRow(ctx, vuln.id).priority).toBeNull();
    const html = await (await ctx.app.request(`/vulns/${vuln.id}?notice=updated`)).text();
    expect(html).toContain("<p>已儲存變更</p>");
    expect(html).toContain("這筆漏洞還沒分級：缺「公開攻擊程式」");
    expect(tagWithTestId(html, "detail-edit-button")).toBeDefined();
    expect(html).toMatch(/data-testid="detail-edit-button">補齊分級</);
  });

  it("AWS Security Agent 嚴重度空白：不送嚴重度可以存；補上嚴重度算出優先級（AC2.3.2）", async () => {
    const ctx = setup({ seed: false });
    const vuln = createVuln(ctx, {
      source: "aws_security_agent",
      severity: null,
      exposure: "unknown",
      exploitAvailable: "unknown",
    });
    const first = await post(
      ctx,
      `/vulns/${vuln.id}`,
      editFields(vuln, { exposure: "yes", exploitAvailable: "yes" }),
    );
    expect(first.status).toBe(303);
    expect(readRow(ctx, vuln.id)).toMatchObject({ severity: null, priority: null });
    const second = await post(
      ctx,
      `/vulns/${vuln.id}`,
      editFields(readRow(ctx, vuln.id), { severity: "critical" }),
    );
    expect(second.status).toBe(303);
    expect(readRow(ctx, vuln.id)).toMatchObject({ severity: "critical", priority: "P1" });
  });

  it.each<VulnStatus>(["new", "in_progress"])(
    "%s 改回未判斷 → 303，變回待分級，狀態不變（AC2.3.5）",
    async (status) => {
      const ctx = setup({ seed: false });
      const vuln = createVuln(ctx);
      setStatus(ctx, vuln.id, status);
      const response = await post(
        ctx,
        `/vulns/${vuln.id}`,
        editFields(vuln, { exploitAvailable: "unknown" }),
      );
      expect(response.status).toBe(303);
      expect(readRow(ctx, vuln.id)).toMatchObject({ priority: null, dueDate: null, status });
    },
  );

  it("接受風險編輯後仍是 P2 → 303，狀態仍為接受風險（AC6.2.4）", async () => {
    const ctx = setup({ seed: false });
    const vuln = createVuln(ctx);
    setStatus(ctx, vuln.id, "risk_accepted");
    const response = await post(ctx, `/vulns/${vuln.id}`, editFields(vuln, { exposure: "yes" }));
    expect(response.status).toBe(303);
    expect(readRow(ctx, vuln.id)).toMatchObject({ priority: "P2", status: "risk_accepted" });
  });
});

describe("POST /vulns/:id 拒絕（W4、FS4～FS8、FS13、AC6.2.2、AC6.2.4、AC6.2.5、AC6.2.8、AC2.3.5）", () => {
  it("原本有嚴重度、表單省略嚴重度 → 經 update 回 required，400 標出嚴重度，資料不變", async () => {
    const ctx = setup({ seed: false });
    const vuln = createVuln(ctx);
    const before = readRow(ctx, vuln.id);
    const fields = editFields(vuln, { title: "不該寫入" });
    delete fields.severity;
    const response = await post(ctx, `/vulns/${vuln.id}`, fields);
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(summaryBlock(html)).toContain('<a href="#field-severity">嚴重度：請選擇嚴重度</a>');
    expect(tagWithTestId(html, "vuln-form-severity-group")).toContain('aria-invalid="true"');
    expect(tagWithTestId(html, "vuln-form-title-input")).toContain('value="不該寫入"');
    expect(readRow(ctx, vuln.id)).toEqual(before);
    // 重新顯示時 action 依實際的 POST 路徑計算。
    expect(formOpenTag(html)).toContain(`action="../vulns/${vuln.id}"`);
  });

  it.each<[string, string, string]>([
    ["title", "  ", "標題：請填寫標題"],
    ["affectedSystem", "", "受影響系統：請填寫受影響系統"],
    ["severity", "extreme", "嚴重度：嚴重度的值不正確"],
    ["exposure", "maybe", "對外曝露：對外曝露的值不正確"],
    ["discoveredOn", "2026-12-15", "發現日期：不能晚於今天（2026-12-14）"],
    ["assignee", "a".repeat(101), "處理人：處理人最多 100 字"],
  ])("%s=%j → 400「%s」，資料不變", async (field, value, summaryText) => {
    const ctx = setup({ seed: false });
    const vuln = createVuln(ctx);
    const before = readRow(ctx, vuln.id);
    const response = await post(ctx, `/vulns/${vuln.id}`, editFields(vuln, { [field]: value }));
    expect(response.status).toBe(400);
    expect(summaryBlock(await response.text())).toContain(summaryText);
    expect(readRow(ctx, vuln.id)).toEqual(before);
  });

  it("接受風險變 P1 → 400，顯示「P1 漏洞不允許接受風險，請先重新開啟」連到對外曝露，保留輸入", async () => {
    const ctx = setup({ seed: false });
    const vuln = createVuln(ctx);
    setStatus(ctx, vuln.id, "risk_accepted");
    const before = readRow(ctx, vuln.id);
    const response = await post(
      ctx,
      `/vulns/${vuln.id}`,
      editFields(vuln, { exposure: "yes", exploitAvailable: "yes" }),
    );
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(summaryBlock(html)).toContain(
      '<a href="#field-exposure">優先級：P1 漏洞不允許接受風險，請先重新開啟</a>',
    );
    expect(isChecked(html, "exposure", "yes")).toBe(true);
    expect(isChecked(html, "exploitAvailable", "yes")).toBe(true);
    expect(readRow(ctx, vuln.id)).toEqual(before);
  });

  it.each<VulnStatus>(["fixed", "risk_accepted"])(
    "%s 改回未判斷 → 400，摘要連到該欄、欄位旁顯示原因，資料不變（AC2.3.5）",
    async (status) => {
      const ctx = setup({ seed: false });
      const vuln = createVuln(ctx);
      setStatus(ctx, vuln.id, status);
      const before = readRow(ctx, vuln.id);
      const response = await post(
        ctx,
        `/vulns/${vuln.id}`,
        editFields(vuln, { exposure: "unknown", exploitAvailable: "unknown" }),
      );
      expect(response.status).toBe(400);
      const html = await response.text();
      const summary = summaryBlock(html) ?? "";
      expect(summary).toContain("有 2 個欄位需要修正");
      expect(summary).toContain(
        '<a href="#field-exposure">對外曝露：已修復或接受風險的漏洞不能改回未判斷</a>',
      );
      expect(summary).toContain(
        '<a href="#field-exploitAvailable">已有公開攻擊程式：已修復或接受風險的漏洞不能改回未判斷</a>',
      );
      expect(tagWithTestId(html, "vuln-form-exposure-group")).toContain('aria-invalid="true"');
      expect(html).toContain('id="exposure-error"');
      expect(isChecked(html, "exposure", "unknown")).toBe(true);
      expect(readRow(ctx, vuln.id)).toEqual(before);
    },
  );

  it("登錄的欄位原因在前、規則原因在後（FS8）", async () => {
    const ctx = setup({ seed: false });
    const vuln = createVuln(ctx);
    setStatus(ctx, vuln.id, "fixed");
    const fields = editFields(vuln, { discoveredOn: "2026-12-15", exposure: "unknown" });
    delete fields.severity;
    const response = await post(ctx, `/vulns/${vuln.id}`, fields);
    expect(response.status).toBe(400);
    const summary = summaryBlock(await response.text()) ?? "";
    const order = ["嚴重度：", "發現日期：", "對外曝露："].map((text) => summary.indexOf(text));
    expect(order.every((position) => position >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("已關閉 → 400「已關閉的漏洞不能編輯」，不驗證表單、資料不變（AC6.2.5）", async () => {
    const ctx = setup({ seed: false });
    const vuln = createVuln(ctx);
    setStatus(ctx, vuln.id, "closed");
    const before = readRow(ctx, vuln.id);
    const response = await post(ctx, `/vulns/${vuln.id}`, { title: "", severity: "extreme" });
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).toContain("已關閉的漏洞不能編輯");
    expect(formOpenTag(html)).toBeUndefined();
    expect(summaryBlock(html)).toBeUndefined();
    expect(readRow(ctx, vuln.id)).toEqual(before);
  });

  it.each(["/vulns/999", "/vulns/abc", "/vulns/new"])(
    "POST %s → 404「找不到這筆漏洞」（AC6.2.6）",
    async (path) => {
      const ctx = setup();
      const response = await post(ctx, path, createFields());
      expect(response.status).toBe(404);
      expect(await response.text()).toContain(notFoundText);
    },
  );
});

describe("入口與路由順序（C15、W5、AC6.2.5、AC6.2.7、AC2.3.4）", () => {
  it("詳細頁按鈕：已分級「編輯」、待分級「補齊分級」、已關閉不顯示", async () => {
    const ctx = setup({ seed: false });
    const triaged = createVuln(ctx);
    const untriaged = createVuln(ctx, { exposure: "unknown" });
    const closed = createVuln(ctx);
    setStatus(ctx, closed.id, "closed");

    const triagedHtml = await (await ctx.app.request(`/vulns/${triaged.id}`)).text();
    const button = tagWithTestId(triagedHtml, "detail-edit-button") ?? "";
    expect(button).toMatch(/^<a/);
    expect(button).toContain(`href="../vulns/${triaged.id}/edit"`);
    expect(triagedHtml).toMatch(/data-testid="detail-edit-button">編輯</);

    const untriagedHtml = await (await ctx.app.request(`/vulns/${untriaged.id}`)).text();
    expect(untriagedHtml).toMatch(/data-testid="detail-edit-button">補齊分級</);

    const closedHtml = await (await ctx.app.request(`/vulns/${closed.id}`)).text();
    expect(tagWithTestId(closedHtml, "detail-edit-button")).toBeUndefined();
  });

  it.each(["sync", "unknown", ""])("詳細頁 ?notice=%j 不顯示通知", async (notice) => {
    const ctx = setup();
    const html = await (await ctx.app.request(`/vulns/1?notice=${notice}`)).text();
    expect(tagWithTestId(html, "notice")).toBeUndefined();
  });

  it("列表頁 ?notice=created 不顯示通知（只在詳細頁顯示）", async () => {
    const ctx = setup();
    const html = await (await ctx.app.request("/?notice=created")).text();
    expect(tagWithTestId(html, "notice")).toBeUndefined();
  });

  it("GET /vulns/new 不被詳細頁接走；GET /vulns/1/edit 不被萬用 404 接走", async () => {
    const ctx = setup();
    const newPage = await ctx.app.request("/vulns/new");
    expect(newPage.status).toBe(200);
    expect(await newPage.text()).not.toContain(notFoundText);
    const editPage = await ctx.app.request("/vulns/1/edit");
    expect(editPage.status).toBe(200);
    expect(await editPage.text()).toContain("編輯漏洞：會員登入 API 存在 SQL 注入");
  });

  it("POST /vulns/5/（結尾斜線）由既有 404 接走，不寫入", async () => {
    const ctx = setup();
    const before = readRow(ctx, 5);
    const response = await post(ctx, "/vulns/5/", editFields(before, { title: "不該寫入" }));
    expect(response.status).toBe(404);
    expect(await response.text()).toContain(notFoundText);
    expect(readRow(ctx, 5)).toEqual(before);
  });

  it("其他子路徑與方法仍由萬用 404 接走", async () => {
    const ctx = setup();
    for (const [path, method] of [
      ["/vulns/1/edit", "POST"],
      ["/vulns/1/edit/x", "GET"],
      ["/vulns/1", "PUT"],
    ] as const) {
      const response = await ctx.app.request(path, { method });
      expect(response.status, `${method} ${path}`).toBe(404);
    }
  });
});
