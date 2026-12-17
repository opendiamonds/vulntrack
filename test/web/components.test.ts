/**
 * 共同版面元件測試（U2 u2-shared-layout：R1～R4；NFR4.11～4.13、NFR8.4、NFR8.8、NFR8.9、NFR10.8）。
 * 元件以 Hono JSX 直接渲染成字串比對；列表頁經 app.request()，使用記憶體 SQLite、
 * 假的 GitHub client 與固定的「今天」。
 */
import { afterEach, describe, expect, it } from "vitest";
import { Button, PriorityBadge, SiteNav } from "../../src/web/components";
import { NoticeArea, type NoticeTone } from "../../src/web/layout";
import { createTestApp, type TestApp } from "../helpers/createTestApp";

let testApp: TestApp | undefined;

afterEach(() => {
  testApp?.db.$client.close();
  testApp = undefined;
});

/** 把元件的輸出轉成 HTML 字串（不輸出時為 null → 空字串）；元件都是同步的，結果不是 Promise。 */
function render(node: unknown): string {
  const html = node === null || node === undefined ? "" : String(node);
  expect(html).not.toBe("[object Promise]");
  return html;
}

describe("SiteNav（R1、NFR4.13、NFR8.9）", () => {
  it('current="list"、prefix="./"：漏洞列表 href="./" 且 aria-current="page"，只列出已存在的頁面', () => {
    const html = render(SiteNav({ current: "list", prefix: "./" }));
    expect(html).toContain('<nav class="site-nav" aria-label="主要導覽">');
    expect(html).toMatch(/<a href="\.\/" aria-current="page">漏洞列表<\/a>/);
    // 已合併的頁面：漏洞列表、掃描、新增漏洞（Issue #12）、SOC 通報、受影響系統、漏洞趨勢、漏洞分析代理；總覽尚未合併，不列出（R1.1）。
    expect(html.split("<li>").length - 1).toBe(7);
    expect(html).toContain('href="./vulns/new"');
    expect(html).toContain('data-testid="nav-new-vuln"');
    expect(html).toContain('href="./scans"');
    expect(html).toContain('href="./soc"');
    expect(html).toContain('data-testid="nav-soc"');
    expect(html).toContain('href="./systems"');
    expect(html).toContain('href="./trends"');
    expect(html).toContain('href="./agent"');
    expect(html).not.toContain('href="./overview"');
    expect(html.split('aria-current="page"').length - 1).toBe(1);
  });

  it('prefix="../" 且不帶 current：href="../"、沒有 aria-current、不含查詢字串', () => {
    const html = render(SiteNav({ prefix: "../" }));
    expect(html).toContain('<a href="../">漏洞列表</a>');
    expect(html).not.toContain("aria-current");
    expect(html).not.toContain("?");
  });
});

describe("PriorityBadge（R3、NFR8.4）", () => {
  it("P1：priority-p1，含螢幕閱讀器文字「優先級 」", () => {
    const html = render(PriorityBadge({ priority: "P1" }));
    expect(html).toBe(
      '<span class="priority priority-p1"><span class="visually-hidden">優先級 </span>P1</span>',
    );
  });

  it("null：priority-untriaged、「待分級」，沒有螢幕閱讀器前綴", () => {
    const html = render(PriorityBadge({ priority: null }));
    expect(html).toBe('<span class="priority priority-untriaged">待分級</span>');
    expect(html).not.toContain("visually-hidden");
  });
});

describe("Button（R4、NFR2.6、NFR8.9）", () => {
  it('預設：type="submit"、class="button-primary"，沒有 disabled、aria-describedby、data-testid', () => {
    const html = render(Button({ children: "送出" }));
    expect(html).toBe('<button type="submit" class="button-primary">送出</button>');
  });

  it("secondary + disabled + describedBy + testId", () => {
    const html = render(
      Button({
        variant: "secondary",
        disabled: true,
        describedBy: "why",
        testId: "t",
        children: "改狀態",
      }),
    );
    expect(html).toContain('class="button-secondary"');
    expect(html).toMatch(/<button[^>]*\sdisabled[\s=>]/);
    expect(html).toContain('aria-describedby="why"');
    expect(html).toContain('data-testid="t"');
    expect(html).not.toContain("button-primary");
  });

  it("disabled={false} 時不輸出 disabled；name、value、form 有值才輸出", () => {
    const plain = render(Button({ disabled: false, children: "a" }));
    expect(plain).not.toContain("disabled");
    expect(plain).not.toContain("name=");
    const named = render(Button({ name: "action", value: "close", form: "f1", children: "b" }));
    expect(named).toContain('name="action"');
    expect(named).toContain('value="close"');
    expect(named).toContain('form="f1"');
  });

  it("按鈕文字經跳脫輸出（NFR4.11）", () => {
    const html = render(Button({ children: "<script>x</script>" }));
    expect(html).toContain("&lt;script&gt;x&lt;/script&gt;");
    expect(html).not.toContain("<script");
  });
});

describe("NoticeArea（R2、NFR4.11、NFR8.4、NFR8.8）", () => {
  const cases: readonly { tone: NoticeTone; prefix: string; role: string }[] = [
    { tone: "success", prefix: "成功：", role: "status" },
    { tone: "warning", prefix: "提醒：", role: "status" },
    { tone: "error", prefix: "錯誤：", role: "alert" },
  ];

  for (const { tone, prefix, role } of cases) {
    it(`tone=${tone}：role="${role}"，第一個子節點是螢幕閱讀器前綴「${prefix}」`, () => {
      const html = render(NoticeArea({ lines: ["訊息"], tone }));
      expect(html).toMatch(
        new RegExp(
          `^<div class="notice notice-${tone}" data-testid="notice" role="${role}">` +
            `<span class="visually-hidden">${prefix}</span><p>訊息</p></div>$`,
        ),
      );
    });
  }

  it("有 title 時第一個 <p> 是 notice-title 且含 <strong>，訊息行在其後", () => {
    const html = render(
      NoticeArea({ lines: ["第一行", "第二行"], tone: "warning", title: "標題" }),
    );
    const firstP = html.indexOf("<p");
    expect(html.slice(firstP)).toMatch(/^<p class="notice-title"><strong>標題<\/strong><\/p>/);
    expect(html.indexOf("<p>第一行</p>")).toBeGreaterThan(firstP);
    expect(html.indexOf("<p>第二行</p>")).toBeGreaterThan(html.indexOf("<p>第一行</p>"));
    // 訊息區內不巢狀 <div>（既有 app.test.ts 以 </div> 截取訊息區）。
    expect(html.split("<div").length - 1).toBe(1);
  });

  it("沒有 title 時不輸出 notice-title", () => {
    expect(render(NoticeArea({ lines: ["x"] }))).not.toContain("notice-title");
  });

  it("lines=[] 時輸出空字串（即使有 title）", () => {
    expect(render(NoticeArea({ lines: [] }))).toBe("");
    expect(render(NoticeArea({ lines: [], title: "標題" }))).toBe("");
  });

  it("訊息行與標題經跳脫輸出", () => {
    const html = render(NoticeArea({ lines: ["<script>x</script>"], title: "<b>t</b>" }));
    expect(html).toContain("&lt;script&gt;x&lt;/script&gt;");
    expect(html).toContain("&lt;b&gt;t&lt;/b&gt;");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>");
  });
});

describe("元件輸出不破壞 CSP（NFR4.12）", () => {
  it("SiteNav、NoticeArea、PriorityBadge、Button 的輸出都不含 style= 與 <script", () => {
    const outputs = [
      render(NoticeArea({ lines: ["a"], tone: "error", title: "t" })),
      render(SiteNav({ current: "list", prefix: "./" })),
      render(PriorityBadge({ priority: "P2" })),
      render(PriorityBadge({ priority: null })),
      render(Button({ variant: "secondary", disabled: true, describedBy: "x", children: "b" })),
    ];
    for (const html of outputs) {
      expect(html).not.toContain("style=");
      expect(html).not.toContain("<script");
    }
  });
});

describe("列表頁使用共同元件（R4.5、NFR10.8、NFR10.9）", () => {
  it("P 級標籤含「優先級 」螢幕閱讀器文字；同步按鈕不變；只有一個樣式表、沒有 <script", async () => {
    testApp = createTestApp();
    const response = await testApp.app.request("/");
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain(
      '<span class="priority priority-p1"><span class="visually-hidden">優先級 </span>P1</span>',
    );
    expect(html).toContain(
      '<button type="submit" class="button-primary" data-testid="sync-button">同步 GitHub</button>',
    );
    expect(html.split('rel="stylesheet"').length - 1).toBe(1);
    expect(html).not.toContain("<script");
  });
});
