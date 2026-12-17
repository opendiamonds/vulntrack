/**
 * 漏洞趨勢頁的查詢參數與路由測試（Issue #19：AC1、AC2、AC4～AC7、AC9；FR1、FR2.2、FR4、FR5、NFR2、NFR3）。
 * HTTP 一律經 app.request()，每個測試用獨立的記憶體 SQLite、假的 GitHub client，「今天」注入為 2026-12-17。
 */
import { afterEach, describe, expect, it } from "vitest";
import type { IsoDate, SourceCode } from "../../src/contracts/domain";
import { parseTrendsQuery } from "../../src/web/trendsQuery";
import { createTestApp, type TestApp, type TestAppOptions } from "../helpers/createTestApp";

const trendsToday = "2026-12-17";

let testApp: TestApp | undefined;

afterEach(() => {
  testApp?.db.$client.close();
  testApp = undefined;
});

function setup(options: TestAppOptions = {}): TestApp {
  testApp = createTestApp({ today: trendsToday, ...options });
  return testApp;
}

async function getPage(app: TestApp["app"], path: string) {
  const response = await app.request(path);
  return { response, html: await response.text() };
}

/** 新增一筆漏洞；createdToday 是寫入時的「今天」（未來日期的漏洞需要較晚的值才寫得進去）。 */
function addVuln(
  app: TestApp,
  discoveredOn: IsoDate,
  createdToday: IsoDate = trendsToday,
  source: SourceCode = "manual",
): void {
  const result = app.deps.registry.create(
    {
      title: `測試漏洞 ${discoveredOn}`,
      affectedSystem: "測試系統",
      severity: "medium",
      exposure: "no",
      exploitAvailable: "no",
      discoveredOn,
      source,
    },
    createdToday,
  );
  expect(result.ok).toBe(true);
}

function rowCount(html: string): number {
  return html.match(/data-testid="trend-row"/g)?.length ?? 0;
}

function rows(html: string): string[][] {
  return Array.from(html.matchAll(/<tr data-testid="trend-row">([\s\S]*?)<\/tr>/g), (match) =>
    Array.from((match[1] ?? "").matchAll(/<td>([\s\S]*?)<\/td>/g), (cell) => cell[1] ?? ""),
  );
}

function navLink(html: string): string | undefined {
  const nav = /<nav[^>]*aria-label="主要導覽"[^>]*>([\s\S]*?)<\/nav>/.exec(html)?.[1];
  return /<a[^>]*>\s*漏洞趨勢\s*<\/a>/.exec(nav ?? "")?.[0];
}

function summary(html: string): string | undefined {
  return /<p[^>]*data-testid="trends-summary"[^>]*>([\s\S]*?)<\/p>/.exec(html)?.[1];
}

describe("parseTrendsQuery（FR2.2）", () => {
  it("weeks=4、12、26 照用", () => {
    expect(parseTrendsQuery({ weeks: "4" })).toEqual({ weeks: 4 });
    expect(parseTrendsQuery({ weeks: "12" })).toEqual({ weeks: 12 });
    expect(parseTrendsQuery({ weeks: "26" })).toEqual({ weeks: 26 });
  });

  it("缺少 weeks 時用 12", () => {
    expect(parseTrendsQuery({})).toEqual({ weeks: 12 });
  });

  it.each(["0", "-1", "abc", "999", ""])("weeks=%j 不合法時用 12", (weeks) => {
    expect(parseTrendsQuery({ weeks })).toEqual({ weeks: 12 });
  });
});

describe("導覽（AC1、FR1）", () => {
  it('/trends 的「漏洞趨勢」連結為 ./trends 且帶 aria-current="page"', async () => {
    const { html } = await getPage(setup().app, "/trends");
    const link = navLink(html);
    expect(link).toContain('href="./trends"');
    expect(link).toContain('aria-current="page"');
    expect(html).not.toMatch(/<a[^>]*aria-current="page"[^>]*>\s*漏洞列表/);
  });

  it('/ 也有「漏洞趨勢」連結，但不帶 aria-current="page"', async () => {
    const { html } = await getPage(setup().app, "/");
    const link = navLink(html);
    expect(link).toContain('href="./trends"');
    expect(link).not.toContain("aria-current");
  });
});

describe("GET /trends（AC2、FR5.1、FR5.2）", () => {
  it("種子資料下回 200，標題「漏洞趨勢」，12 列且最新的在最上面", async () => {
    const { response, html } = await getPage(setup().app, "/trends");
    expect(response.status).toBe(200);
    expect(html).toContain("<title>漏洞趨勢｜VulnTrack</title>");
    expect(html).toMatch(/<h1>漏洞趨勢<\/h1>/);
    expect(html).toContain("依發現日、每 7 天一段");
    expect(rowCount(html)).toBe(12);
    const table = rows(html);
    expect(table[0]?.[0]).toBe("2026-12-11～2026-12-17");
    expect(table[11]?.[0]).toBe("2026-09-25～2026-10-01");
  });

  it('欄標題依序、皆為 <th scope="col">，數字 0 顯示 0', async () => {
    const { html } = await getPage(setup().app, "/trends");
    const headers = Array.from(html.matchAll(/<th scope="col">([^<]*)<\/th>/g), (m) => m[1]);
    expect(headers).toEqual([
      "期間",
      "新發現",
      "Critical",
      "High",
      "Medium",
      "Low",
      "未定",
      "手動",
      "Dependabot",
      "AWS Security Agent",
      "至今仍未關閉",
    ]);
    const table = rows(html);
    // 第 0 段：種子資料 1、2、5 天前（High、Low、High），都是手動、未關閉。
    expect(table[0]).toEqual([
      "2026-12-11～2026-12-17",
      "3",
      "0",
      "2",
      "0",
      "1",
      "0",
      "3",
      "0",
      "0",
      "3",
    ]);
    // 第 3 段（21～27 天前）沒有種子資料。
    expect(table[3]?.slice(1)).toEqual(Array.from({ length: 10 }, () => "0"));
  });

  it("來源欄依來源計數（Dependabot）", async () => {
    const app = setup({ seed: false });
    addVuln(app, trendsToday, trendsToday, "dependabot");
    const { html } = await getPage(app.app, "/trends");
    expect(rows(html)[0]?.slice(7, 10)).toEqual(["0", "1", "0"]);
  });
});

describe("段數切換（AC4、FR2.2）", () => {
  it("weeks=4 為 4 列、weeks=26 為 26 列，目前段數帶 aria-current", async () => {
    const app = setup();
    const four = await getPage(app.app, "/trends?weeks=4");
    expect(four.response.status).toBe(200);
    expect(rowCount(four.html)).toBe(4);
    expect(four.html).toMatch(/<a href="\?weeks=4" aria-current="page">4 週<\/a>/);
    expect(four.html).toMatch(/<a href="\?weeks=12">12 週<\/a>/);
    const twentySix = await getPage(app.app, "/trends?weeks=26");
    expect(rowCount(twentySix.html)).toBe(26);
  });

  it.each(["0", "-1", "abc", "999"])("weeks=%s 回 200 並用 12 列", async (weeks) => {
    const { response, html } = await getPage(setup().app, `/trends?weeks=${weeks}`);
    expect(response.status).toBe(200);
    expect(rowCount(html)).toBe(12);
  });
});

describe("摘要（AC5、FR4）", () => {
  it("最近 4 段 5 筆、前 4 段 2 筆 → 比前 4 週增加 3 筆", async () => {
    const app = setup({ seed: false });
    for (const date of ["2026-12-17", "2026-12-11", "2026-12-04", "2026-11-27", "2026-11-20"]) {
      addVuln(app, date);
    }
    for (const date of ["2026-11-19", "2026-10-23"]) addVuln(app, date);
    const { html } = await getPage(app.app, "/trends");
    expect(summary(html)).toBe("最近 4 週新發現 5 筆，比前 4 週增加 3 筆");
  });

  it("相同時顯示持平，較少時顯示減少", async () => {
    const flat = setup({ seed: false });
    addVuln(flat, "2026-12-01");
    addVuln(flat, "2026-11-01");
    expect(summary((await getPage(flat.app, "/trends")).html)).toBe(
      "最近 4 週新發現 1 筆，與前 4 週持平",
    );
    flat.db.$client.close();

    const down = setup({ seed: false });
    addVuln(down, "2026-11-10");
    addVuln(down, "2026-11-01");
    expect(summary((await getPage(down.app, "/trends?weeks=26")).html)).toBe(
      "最近 4 週新發現 0 筆，比前 4 週減少 2 筆",
    );
  });

  it("weeks=4 時只顯示最近 4 週合計，不比較", async () => {
    const app = setup({ seed: false });
    addVuln(app, "2026-12-01");
    const { html } = await getPage(app.app, "/trends?weeks=4");
    expect(summary(html)).toBe("最近 4 週新發現 1 筆");
  });
});

describe("範圍外與空狀態（AC6、AC7、FR2.3、FR5.3）", () => {
  it("只有未來日期的漏洞時回 200、不計入，顯示空狀態", async () => {
    const app = setup({ seed: false });
    addVuln(app, "2026-12-18", "2026-12-18");
    const { response, html } = await getPage(app.app, "/trends");
    expect(response.status).toBe(200);
    expect(html).toContain("這段期間沒有新發現的漏洞");
    expect(rowCount(html)).toBe(0);
  });

  it("沒有漏洞時顯示「這段期間沒有新發現的漏洞」，沒有表格與比較句", async () => {
    const { response, html } = await getPage(setup({ seed: false }).app, "/trends");
    expect(response.status).toBe(200);
    expect(html).toContain("這段期間沒有新發現的漏洞");
    expect(html).not.toContain("<table");
    expect(html).not.toContain("比前 4 週");
    expect(html).not.toContain("持平");
  });
});

describe("安全（AC9、FR5.4、NFR2）", () => {
  it("CSP 仍含 script-src 'none'，HTML 不含 <script 與 inline style", async () => {
    const { response, html } = await getPage(setup().app, "/trends");
    expect(response.headers.get("content-security-policy")).toContain("script-src 'none'");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("style=");
  });
});
