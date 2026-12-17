/**
 * 「漏洞分析代理」頁的路由測試（261217-analysis-agent：FR1、FR2、FR5、FR6、NFR2；
 * Issue #20 AC1、AC2、AC4、AC5、AC6、AC7、AC11）。
 * 一律經 app.request()，使用記憶體 SQLite、固定的「今天」與假 runner，不執行真正的 claude。
 */
import { afterEach, describe, expect, it } from "vitest";
import { agentFailureKinds } from "../../src/analysisAgent/types";
import { createFakeAnalysisRunner, type FakeRunnerBehavior } from "../fakes/fakeAnalysisRunner";
import { createTestApp, type TestApp, type TestAppOptions } from "../helpers/createTestApp";

let testApp: TestApp | undefined;

afterEach(async () => {
  await testApp?.deps.analysisAgent.service.whenIdle();
  testApp?.db.$client.close();
  testApp = undefined;
});

function setup(options: TestAppOptions = {}): TestApp {
  testApp = createTestApp(options);
  return testApp;
}

function setupEnabled(behavior?: FakeRunnerBehavior, timeoutMs?: number): TestApp {
  return setup({
    analysisAgent: {
      enabled: true,
      runner: createFakeAnalysisRunner(behavior),
      ...(timeoutMs !== undefined && { timeoutMs }),
    },
  });
}

async function getHtml({ app }: TestApp, path = "/agent"): Promise<string> {
  const response = await app.request(path);
  expect(response.status).toBe(200);
  return response.text();
}

async function ask({ app }: TestApp, question: string): Promise<Response> {
  return app.request("/agent/questions", {
    method: "POST",
    body: new URLSearchParams({ question }),
  });
}

function navBlock(html: string): string {
  const nav = /<nav[^>]*aria-label="主要導覽"[^>]*>([\s\S]*?)<\/nav>/.exec(html)?.[1];
  expect(nav).toBeDefined();
  return nav ?? "";
}

function submitButton(html: string): string {
  return /<button[^>]*data-testid="agent-submit-button"[^>]*>/.exec(html)?.[0] ?? "";
}

/** 每則問答的問題文字（依頁面順序）。 */
function questions(html: string): string[] {
  return [
    ...html.matchAll(/<p class="agent-question" data-testid="agent-question">([^<]*)<\/p>/g),
  ].map((match) => match[1] ?? "");
}

function firstItem(html: string): string {
  return /<li class="agent-item"[^>]*>([\s\S]*?)<\/li>/.exec(html)?.[1] ?? "";
}

describe("AC1：未啟用", () => {
  it("GET /agent 回 200，顯示未啟用與啟用說明，送出按鈕停用", async () => {
    const html = await getHtml(setup());
    expect(html).toContain("漏洞分析代理未啟用");
    expect(html).toContain("ANALYSIS_AGENT_ENABLED=true");
    expect(html).toContain("Claude Code CLI");
    expect(submitButton(html)).toMatch(/\sdisabled(=""|\s|>)/);
  });

  it("POST /agent/questions 回 303 到 ../agent?notice=disabled，不呼叫 runner，導回後顯示訊息", async () => {
    const instance = setup();
    const response = await ask(instance, "哪個系統的 P1 最多？");
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("../agent?notice=disabled");
    expect(instance.analysisRunner.calls()).toBe(0);
    expect(instance.deps.analysisAgent.store.listRecent(10)).toEqual([]);

    const html = await getHtml(instance, "/agent?notice=disabled");
    expect(html).toMatch(/data-testid="notice"[^>]*>[\s\S]*?<p>漏洞分析代理未啟用<\/p>/);
  });

  it("未知的 notice 代碼不顯示訊息", async () => {
    const html = await getHtml(setup(), "/agent?notice=toString");
    expect(html).not.toContain('data-testid="notice"');
  });

  it.each([false, true])("導覽有「漏洞分析代理」相對網址連結（啟用：%s）", async (enabled) => {
    const instance = setup({ analysisAgent: { enabled } });
    const listNav = navBlock(await getHtml(instance, "/"));
    expect(listNav).toMatch(/<a href="\.\/agent" data-testid="nav-agent">\s*漏洞分析代理\s*<\/a>/);

    const agentNav = navBlock(await getHtml(instance));
    expect(agentNav).toMatch(
      /<a[^>]*href="\.\/agent"[^>]*aria-current="page"[^>]*>\s*漏洞分析代理/,
    );
  });

  it("兩層路徑的頁面導覽用 ../agent", async () => {
    const html = await getHtml(setup(), "/vulns/1");
    expect(navBlock(html)).toContain('href="../agent"');
  });
});

describe("AC2：啟用並提問", () => {
  it("POST 回 303 到 ../agent；分析中顯示問題與提示，完成後顯示回答", async () => {
    const instance = setupEnabled("manual");
    const question = "哪個系統的 P1 最多？";

    const response = await ask(instance, question);
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("../agent");

    const running = firstItem(await getHtml(instance));
    expect(running).toContain(question);
    expect(running).toContain("分析中");
    expect(running).toContain("請稍後重新整理頁面");
    expect(running).toContain("2026-12-14 09:30");

    instance.analysisRunner.release({ ok: true, value: "排程主機的 P1 最多，共 2 筆。" });
    await instance.deps.analysisAgent.service.whenIdle();

    const done = firstItem(await getHtml(instance));
    expect(done).toContain("完成");
    expect(done).toContain("排程主機的 P1 最多，共 2 筆。");
    expect(done).not.toContain("請稍後重新整理頁面");
  });

  it("啟用時表單送到相對網址 ./agent/questions，按鈕可用", async () => {
    const html = await getHtml(setupEnabled());
    expect(html).toMatch(/<form method="post" action="\.\/agent\/questions"/);
    expect(submitButton(html)).not.toContain("disabled");
    expect(html).not.toContain('data-testid="agent-disabled"');
  });

  it("問題去掉前後空白後交給 runner", async () => {
    const instance = setupEnabled();
    await ask(instance, "  排程主機還有哪些沒修？  ");
    await instance.deps.analysisAgent.service.whenIdle();
    expect(instance.analysisRunner.prompts[0]).toContain("\n排程主機還有哪些沒修？\n");
  });
});

describe("AC4：問題長度", () => {
  it.each([
    ["空白", ""],
    ["只有空格", "   "],
    ["501 字", "字".repeat(501)],
  ])("%s → 400「請輸入 1～500 字的問題」，不呼叫 runner", async (_name, question) => {
    const instance = setupEnabled();
    const response = await ask(instance, question);
    expect(response.status).toBe(400);
    expect(await response.text()).toContain("請輸入 1～500 字的問題");
    expect(instance.analysisRunner.calls()).toBe(0);
    expect(instance.deps.analysisAgent.store.listRecent(10)).toEqual([]);
  });

  it("剛好 500 字可以送出", async () => {
    const instance = setupEnabled();
    const response = await ask(instance, "字".repeat(500));
    expect(response.status).toBe(303);
    await instance.deps.analysisAgent.service.whenIdle();
    expect(instance.analysisRunner.calls()).toBe(1);
  });

  it("沒有 question 欄位 → 400", async () => {
    const instance = setupEnabled();
    const response = await instance.app.request("/agent/questions", {
      method: "POST",
      body: new URLSearchParams({ other: "x" }),
    });
    expect(response.status).toBe(400);
    expect(instance.analysisRunner.calls()).toBe(0);
  });
});

describe("AC5：同一時間只分析一則", () => {
  it("分析中再送出 → 400 顯示忙碌訊息並保留文字，runner 只被呼叫一次", async () => {
    const instance = setupEnabled("manual");
    expect((await ask(instance, "第一個問題")).status).toBe(303);

    const response = await ask(instance, "第二個問題");
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).toContain("已有問題在分析中，請稍後再問");
    expect(html).toMatch(/<textarea[^>]*>第二個問題<\/textarea>/);
    expect(instance.analysisRunner.calls()).toBe(1);
    expect(questions(await getHtml(instance))).toEqual(["第一個問題"]);

    instance.analysisRunner.release({ ok: true, value: "回答" });
  });
});

describe("AC6：失敗的畫面訊息", () => {
  const messages = {
    runner_missing: "找不到本機的 Claude Code",
    runner_failed: "Claude Code 執行失敗",
    invalid_output: "代理回覆格式不正確",
    timeout: "分析逾時",
  } as const;

  it.each(agentFailureKinds.filter((kind) => kind !== "timeout"))(
    "%s → 狀態「失敗」與固定訊息，不回 500，之後可以再問",
    async (kind) => {
      const instance = setupEnabled({ failure: kind });
      expect((await ask(instance, "問題一")).status).toBe(303);
      await instance.deps.analysisAgent.service.whenIdle();

      const failed = firstItem(await getHtml(instance));
      expect(failed).toContain("失敗");
      expect(failed).toContain(messages[kind]);

      instance.analysisRunner.setBehavior({ answer: "第二次成功" });
      expect((await ask(instance, "問題二")).status).toBe(303);
      await instance.deps.analysisAgent.service.whenIdle();
      expect(firstItem(await getHtml(instance))).toContain("第二次成功");
    },
  );

  it("逾時 → 「分析逾時」，之後可以再問", async () => {
    const instance = setupEnabled("hang", 5);
    expect((await ask(instance, "問題一")).status).toBe(303);
    await instance.deps.analysisAgent.service.whenIdle();
    const failed = firstItem(await getHtml(instance));
    expect(failed).toContain("失敗");
    expect(failed).toContain(messages.timeout);

    instance.analysisRunner.setBehavior({ answer: "好了" });
    expect((await ask(instance, "問題二")).status).toBe(303);
  });
});

describe("AC7：回答以純文字跳脫呈現", () => {
  it("<script> 與 Markdown 只出現跳脫後的文字，保留換行", async () => {
    const instance = setupEnabled({ answer: "<script>alert(1)</script>\n**粗體**" });
    await ask(instance, "<b>問題</b>");
    await instance.deps.analysisAgent.service.whenIdle();

    const html = await getHtml(instance);
    expect(html).toContain(
      '<p class="agent-answer" data-testid="agent-answer">&lt;script&gt;alert(1)&lt;/script&gt;\n**粗體**</p>',
    );
    expect(html).toContain("&lt;b&gt;問題&lt;/b&gt;");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<strong>粗體");
    expect(html).not.toContain("<b>問題");
  });
});

describe("AC11：最近 10 則問答", () => {
  it("送 11 則後只顯示 10 則，新的在前；CSP 仍含 script-src 'none'，HTML 不含 <script", async () => {
    const instance = setupEnabled();
    for (let i = 1; i <= 11; i++) {
      expect((await ask(instance, `問題 ${i} 號`)).status).toBe(303);
      await instance.deps.analysisAgent.service.whenIdle();
    }

    const response = await instance.app.request("/agent");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-security-policy")).toContain("script-src 'none'");
    const html = await response.text();
    expect(html).not.toContain("<script");
    expect(questions(html)).toEqual(
      Array.from({ length: 10 }, (_, index) => `問題 ${11 - index} 號`),
    );
    expect(html.match(/data-testid="agent-item"/g)).toHaveLength(10);
    expect(html).toContain('<html lang="zh-Hant">');
  });

  it("沒有紀錄時顯示空狀態", async () => {
    const html = await getHtml(setupEnabled());
    expect(html).toContain("還沒有問答紀錄。");
  });
});
