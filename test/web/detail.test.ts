/**
 * 漏洞詳細頁與 404（U3：FR1.3、US6.3、AC6.3.1、AC6.3.2；NFR1.12、NFR3.4、NFR4.5～NFR4.10、
 * NFR8.3、NFR9.4、NFR10.5、NFR10.6；security-design.md 第 7 節、performance-design.md）。
 * 每個測試一個 createTestApp（獨立的記憶體 SQLite、假 GitHub client、假 logger），經 app.request()。
 */
import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import type { NewVulnerabilityInput, VulnRegistry } from "../../src/contracts/registry";
import { vulnerabilities } from "../../src/db/schema/index";
import { createTestApp, testToday, testToken, type TestApp } from "../helpers/createTestApp";

let testApp: TestApp | undefined;

afterEach(() => {
  testApp?.db.$client.close();
  testApp = undefined;
});

function setup(...args: Parameters<typeof createTestApp>): TestApp {
  testApp = createTestApp(...args);
  return testApp;
}

/** 種子資料第 1 筆：會員登入 API 存在 SQL 注入（P1、處理中、陳開發、發現日 2026-12-07）。 */
const seededId = 1;
const notFoundText = "找不到這筆漏洞";

function input(overrides: Partial<NewVulnerabilityInput> = {}): NewVulnerabilityInput {
  return {
    title: "測試漏洞",
    affectedSystem: "測試系統",
    severity: "high",
    exposure: "yes",
    exploitAvailable: "no",
    discoveredOn: "2026-12-10",
    source: "manual",
    ...overrides,
  };
}

function createVuln(ctx: TestApp, overrides: Partial<NewVulnerabilityInput> = {}): number {
  const result = ctx.deps.registry.create(input(overrides), testToday);
  if (!result.ok) throw new Error(`建立失敗：${result.reason}`);
  return result.value.id;
}

/** 取 data-testid 區塊的內容（區塊內沒有同名的巢狀標籤）。 */
function block(html: string, testId: string, tag = "[a-z]+"): string | undefined {
  const pattern = new RegExp(`<(${tag})[^>]*data-testid="${testId}"[^>]*>([\\s\\S]*?)</\\1>`);
  return pattern.exec(html)?.[2];
}

describe("GET /vulns/:id 詳細頁", () => {
  it("一般漏洞：200，顯示標題、優先級、狀態、基本資料、期限說明、沒有 Issue、沒有紀錄（AC6.3.1）", async () => {
    const { app } = setup();
    const response = await app.request(`/vulns/${seededId}`);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html.startsWith('<!DOCTYPE html><html lang="zh-Hant">')).toBe(true);
    expect(html).toContain("<title>會員登入 API 存在 SQL 注入｜VulnTrack</title>");
    expect(html).toContain("<h1>會員登入 API 存在 SQL 注入</h1>");
    expect(block(html, "detail-priority", "span")).toBe("P1");
    expect(html).toContain("狀態：處理中");
    const info = block(html, "detail-basic-info", "dl") ?? "";
    for (const text of [
      "<dd>會員系統</dd>",
      "<dd>Critical</dd>",
      "<dd>是</dd>",
      "<dd>2026-12-07</dd>",
      "<dd>2026-12-10（P1：發現日 + 3 天）</dd>",
      "<dd>陳開發</dd>",
      "<dd>手動</dd>",
      "<dd>—</dd>",
    ]) {
      expect(info).toContain(text);
    }
    expect(block(html, "detail-issue", "div")).toContain("尚未開 GitHub Issue");
    expect(block(html, "detail-history", "div")).toContain("尚無狀態變更紀錄");
    expect(html).not.toContain('data-testid="detail-untriaged-hint"');
    // 相對網址：/vulns/1 的前綴是 ../（FR9.1）。
    expect(html).toContain('href="../style.css"');
    expect(html).toMatch(/<a href="\.\.\/" data-testid="detail-back-link">/);
  });

  it("待分級：顯示「待分級」、缺的欄位提示與「未判斷」，修補期限為「—」（S2-d）", async () => {
    const ctx = setup();
    const id = createVuln(ctx, {
      title: "jsonwebtoken 簽章驗證可被繞過",
      severity: null,
      exposure: "unknown",
      exploitAvailable: "unknown",
      source: "dependabot",
    });
    const html = await (await ctx.app.request(`/vulns/${id}`)).text();
    expect(block(html, "detail-priority", "span")).toBe("待分級");
    expect(block(html, "detail-untriaged-hint", "div")).toContain(
      "這筆漏洞還沒分級：缺「嚴重度」、「對外曝露」、「公開攻擊程式」。補齊後系統會算出優先級與期限。",
    );
    expect(html).toContain(
      '<div class="notice notice-warning" role="status" data-testid="detail-untriaged-hint">',
    );
    const info = block(html, "detail-basic-info", "dl") ?? "";
    expect(info.split("未判斷").length - 1).toBe(2);
    expect(info).toContain('aria-hidden="true">？</span>');
    expect(info).toMatch(/<dt>修補期限<\/dt><dd>—<\/dd>/);
    expect(info).toMatch(/<dt>嚴重度<\/dt><dd>—<\/dd>/);
    expect(info).toContain("<dd>Dependabot</dd>");
  });

  it("有 Issue：顯示「#<編號>」與帶 target 與 rel 的外部連結（NFR4.7、NFR8.3）", async () => {
    const ctx = setup();
    const id = createVuln(ctx);
    const issueUrl = "https://github.com/test-owner/test-repo/issues/12";
    ctx.db
      .update(vulnerabilities)
      .set({ issueNumber: 12, issueUrl })
      .where(eq(vulnerabilities.id, id))
      .run();
    const html = await (await ctx.app.request(`/vulns/${id}`)).text();
    const issue = block(html, "detail-issue", "div") ?? "";
    expect(issue).toContain("#12");
    expect(issue).toContain(
      `<a href="${issueUrl}" target="_blank" rel="noopener noreferrer" data-testid="external-link">`,
    );
    expect(issue).toContain('<span aria-hidden="true">↗</span>');
    expect(issue).toContain('<span class="visually-hidden">（開新分頁）</span>');
    expect(issue).not.toContain("尚未開 GitHub Issue");
  });

  it("標題為 <script>alert(1)</script> 時跳脫輸出（NFR4.5）", async () => {
    const ctx = setup();
    const id = createVuln(ctx, { title: "<script>alert(1)</script>" });
    const html = await (await ctx.app.request(`/vulns/${id}`)).text();
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<script>alert(1)");
  });

  it.each([
    ["javascript:alert(1)", false],
    [" https://x", false],
    ["HTTP://GITHUB.COM/x", true],
  ])("來源連結 %j：是否輸出成連結 = %s（NFR4.6）", async (sourceUrl, isLink) => {
    const ctx = setup();
    const id = createVuln(ctx, { sourceUrl });
    const html = await (await ctx.app.request(`/vulns/${id}`)).text();
    const info = block(html, "detail-basic-info", "dl") ?? "";
    expect(info).toContain(sourceUrl.trim());
    if (isLink) {
      expect(info).toContain(`<a href="${sourceUrl}" target="_blank" rel="noopener noreferrer"`);
    } else {
      expect(info).not.toContain("href=");
      expect(html).not.toContain(`href="${sourceUrl}"`);
    }
  });
});

describe("找不到這筆漏洞（S6）", () => {
  // "new" 自 Issue #12（U7）起是新增頁 GET /vulns/new，改由 test/web/vulnForm.test.ts 測試。
  it.each(["999", "abc", "-1", "1.5", "007", "12345678901234567890"])(
    "GET /vulns/%s → 404 與「找不到這筆漏洞」（AC6.3.2、NFR4.10）",
    async (raw) => {
      const { app } = setup();
      const response = await app.request(`/vulns/${raw}`);
      expect(response.status).toBe(404);
      const html = await response.text();
      expect(html).toContain(`<title>${notFoundText}｜VulnTrack</title>`);
      expect(html).toContain(`<h1>${notFoundText}</h1>`);
      expect(html).toContain("它可能從未存在，或網址打錯了。");
      expect(html).toMatch(/<a href="\.\.\/" data-testid="not-found-back-link">回漏洞列表<\/a>/);
    },
  );

  it.each([
    ["/vulns/%3Cb%3Exss%3C%2Fb%3E", "../"],
    ["/vulns/1/%3Cb%3Exss", "../../"],
  ])("%s → 404，不回顯網址內容（NFR4.9）", async (path, prefix) => {
    const { app } = setup();
    const response = await app.request(path);
    expect(response.status).toBe(404);
    const html = await response.text();
    expect(html).toContain(notFoundText);
    expect(html).not.toContain("<b>xss");
    expect(html).not.toContain("&lt;b&gt;xss");
    expect(html).not.toContain("xss");
    expect(html).toContain(`href="${prefix}style.css"`);
  });
});

describe("路由順序（NFR1.12）", () => {
  it("GET /vulns/1 200；/vulns/1 的其他方法與子路徑 404；GET /style.css 200 且含 .visually-hidden", async () => {
    const { app } = setup();
    expect((await app.request("/vulns/1")).status).toBe(200);
    // POST /vulns/1 自 Issue #12（U7）起是儲存編輯，改由 test/web/vulnForm.test.ts 測試；這裡改用 PUT。
    for (const [path, method] of [
      ["/vulns/1", "PUT"],
      ["/vulns/1/", "GET"],
      ["/vulns/1/anything", "GET"],
      ["/vulns/999/status", "POST"],
    ] as const) {
      const response = await app.request(path, { method });
      expect(response.status, `${method} ${path}`).toBe(404);
      expect(await response.text()).toContain(notFoundText);
    }
    const css = await app.request("/style.css");
    expect(css.status).toBe(200);
    expect(await css.text()).toContain(".visually-hidden {");
  });
});

describe("登錄呼叫次數（NFR10.5、NFR10.6）", () => {
  function countingRegistry(counter: { getById: number }) {
    return (registry: VulnRegistry): VulnRegistry => ({
      ...registry,
      getById: (id) => {
        counter.getById += 1;
        return registry.getById(id);
      },
    });
  }

  it("GET /vulns/1 呼叫 getById 1 次", async () => {
    const counter = { getById: 0 };
    const { app } = setup({ wrapRegistry: countingRegistry(counter) });
    expect((await app.request("/vulns/1")).status).toBe(200);
    expect(counter.getById).toBe(1);
  });

  it.each([
    ["/vulns/abc", "GET"],
    ["/vulns/1/x", "GET"],
    // POST /vulns/1 自 Issue #12（U7）起是儲存編輯（會呼叫 getById）；這裡改用 PUT。
    ["/vulns/1", "PUT"],
  ])("%s %s 不呼叫 getById", async (path, method) => {
    const counter = { getById: 0 };
    const { app } = setup({ wrapRegistry: countingRegistry(counter) });
    expect((await app.request(path, { method })).status).toBe(404);
    expect(counter.getById).toBe(0);
  });
});

describe("機密與紀錄（NFR3.4、NFR9.4）", () => {
  it("回應不含 token；404 之後假 logger 沒有任何紀錄", async () => {
    const { app, logger } = setup();
    for (const path of ["/vulns/1", "/vulns/999", "/vulns/1/x"]) {
      const html = await (await app.request(path)).text();
      expect(html).not.toContain(testToken);
    }
    expect(logger.entries).toEqual([]);
  });
});
