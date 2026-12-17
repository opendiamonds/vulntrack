/**
 * 共同版面與樣式改版的路由測試（261214-ui-style-refresh：FR1.2、FR2.2、FR2.3、FR5.3、FR6.3、FR9.1、NFR2、NFR6）。
 * 一律經 app.request()，使用記憶體 SQLite、假的 GitHub client 與固定的「今天」。
 */
import { afterEach, describe, expect, it } from "vitest";
import { renderErrorPage } from "../../src/web/layout";
import { createTestApp, type TestApp } from "../helpers/createTestApp";

let testApp: TestApp | undefined;

afterEach(() => {
  testApp?.db.$client.close();
  testApp = undefined;
});

function setup(...args: Parameters<typeof createTestApp>): TestApp {
  testApp = createTestApp(...args);
  return testApp;
}

async function getHtml(path: string): Promise<string> {
  const { app } = setup();
  const response = await app.request(path);
  expect(response.status).toBe(200);
  return response.text();
}

/** 訊息區根元素的開始標籤。 */
function noticeOpenTag(html: string): string | undefined {
  return /<div[^>]*data-testid="notice"[^>]*>/.exec(html)?.[0];
}

describe("共同版面", () => {
  it('有「主要導覽」nav，且「漏洞列表」連結帶 aria-current="page"（FR2.2）', async () => {
    const html = await getHtml("/");
    const nav = /<nav[^>]*aria-label="主要導覽"[^>]*>([\s\S]*?)<\/nav>/.exec(html)?.[1];
    expect(nav).toBeDefined();
    expect(nav).toMatch(/<a[^>]*href="\.\/"[^>]*aria-current="page"[^>]*>\s*漏洞列表\s*<\/a>/);
  });

  it('有指向 #main 的跳到主要內容連結，以及 <main id="main"（FR2.3）', async () => {
    const html = await getHtml("/");
    expect(html).toMatch(/<a[^>]*href="#main"[^>]*>\s*跳到主要內容\s*<\/a>/);
    expect(html).toContain('<main id="main"');
    expect(html.indexOf('href="#main"')).toBeLessThan(html.indexOf("<header"));
  });
});

describe("訊息區種類（FR5.3）", () => {
  it('notice=sync → notice-success 且 role="status"', async () => {
    const tag = noticeOpenTag(await getHtml("/?notice=sync&added=1&fixed=0"));
    expect(tag).toContain("notice-success");
    expect(tag).toContain('role="status"');
  });

  it("notice=no_token → notice-warning", async () => {
    const tag = noticeOpenTag(await getHtml("/?notice=no_token"));
    expect(tag).toContain("notice-warning");
    expect(tag).toContain('role="status"');
    expect(tag).not.toContain("notice-success");
  });

  it('notice=sync_error → notice-error 且 role="alert"', async () => {
    const tag = noticeOpenTag(await getHtml("/?notice=sync_error&reason=401"));
    expect(tag).toContain("notice-error");
    expect(tag).toContain('role="alert"');
    expect(tag).not.toContain('role="status"');
  });
});

describe("表格與樣式表", () => {
  it("有資料時 vuln-table 包在 table-scroll 容器中，兩者之間沒有其他 <div>（FR6.3）", async () => {
    const html = await getHtml("/");
    expect(html).toMatch(/<div class="[^"]*\btable-scroll\b[^"]*">\s*<table class="vuln-table">/);
  });

  it("GET /style.css 不含 @import、@font-face 或外部 url()（FR1.2、NFR2）", async () => {
    const { app } = setup();
    const response = await app.request("/style.css");
    expect(response.status).toBe(200);
    const css = await response.text();
    expect(css.length).toBeGreaterThan(0);
    expect(css).not.toContain("@import");
    expect(css).not.toContain("@font-face");
    expect(css).not.toMatch(/url\(\s*["']?https?:/i);
  });
});

describe("轉址網址下的相對網址（FR9.1）", () => {
  it("GET / 不含從根目錄開始的網址，樣式表與同步表單用 ./ 開頭", async () => {
    const html = await getHtml("/");
    expect(html).not.toContain('href="/');
    expect(html).not.toContain('action="/');
    expect(html).not.toContain('src="/');
    expect(html).toContain('href="./style.css"');
    expect(html).toContain('action="./sync"');
  });

  it("兩層路徑的錯誤頁，樣式表與「回到漏洞列表」用 ../ 開頭", async () => {
    const html = String(await renderErrorPage("/vulns/1"));
    expect(html).toContain('href="../style.css"');
    expect(html).toMatch(/<a href="\.\.\/">\s*回到漏洞列表\s*<\/a>/);
    expect(html).not.toContain('href="/');
  });
});
