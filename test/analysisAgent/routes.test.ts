/**
 * 「漏洞分析代理」頁的路由測試（261217-analysis-agent：FR1、FR2、FR5、FR6、NFR2；
 * Issue #20 AC1、AC2、AC4、AC5、AC6、AC7）。
 * 261217-agent-chat（Issue #49 AC1、AC5～AC7、AC9、AC10；FR1、FR5、FR6.3、FR7、FR9.1、FR10、NFR6）：
 * 聊天版面、?c= 對話、無 JavaScript 的表單流程、CSP 與 script 載入。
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

async function ask({ app }: TestApp, question: string, conversationId?: string): Promise<Response> {
  return app.request("/agent/questions", {
    method: "POST",
    body: new URLSearchParams({
      question,
      ...(conversationId !== undefined && { conversationId }),
    }),
  });
}

/** 送出後依 303 的 Location 取得對話頁網址（/agent?c=…）。 */
function pagePath(response: Response): string {
  const location = response.headers.get("location") ?? "";
  expect(location).toMatch(/^\.\.\/agent\?c=[^&]+$/);
  return `/${location.slice("../".length)}`;
}

function conversationIdOf(response: Response): string {
  return decodeURIComponent(pagePath(response).slice("/agent?c=".length));
}

function navBlock(html: string): string {
  const nav = /<nav[^>]*aria-label="主要導覽"[^>]*>([\s\S]*?)<\/nav>/.exec(html)?.[1];
  expect(nav).toBeDefined();
  return nav ?? "";
}

function submitButton(html: string): string {
  return /<button[^>]*data-testid="agent-submit-button"[^>]*>/.exec(html)?.[0] ?? "";
}

/** 使用者泡泡的文字（依頁面順序）。 */
function userTexts(html: string): string[] {
  return [
    ...html.matchAll(/data-testid="chat-bubble-user"><p class="chat-text">([^<]*)<\/p>/g),
  ].map((match) => match[1] ?? "");
}

/** 代理泡泡的內容（依頁面順序）。 */
function agentBubbles(html: string): string[] {
  return [
    ...html.matchAll(/<div class="chat-bubble chat-bubble-agent"[^>]*>([\s\S]*?)<\/div>/g),
  ].map((match) => match[0]);
}

const emptyVisible = '<div class="chat-empty" data-testid="chat-empty">';
const emptyHidden = '<div class="chat-empty" data-testid="chat-empty" hidden="">';

function chatSection(html: string): string {
  return /<section class="chat"[^>]*>/.exec(html)?.[0] ?? "";
}

describe("未啟用（Issue #20 AC1、agent-chat FR9.1）", () => {
  it("GET /agent 回 200，顯示未啟用與啟用說明，輸入框與送出按鈕停用，不載入 JS", async () => {
    const html = await getHtml(setup());
    expect(html).toContain("漏洞分析代理未啟用");
    expect(html).toContain("ANALYSIS_AGENT_ENABLED=true");
    expect(html).toContain("Claude Code CLI");
    expect(submitButton(html)).toMatch(/\sdisabled(=""|\s|>)/);
    expect(html).toMatch(/<textarea[^>]*\sdisabled(=""|\s|>)/);
    expect(html).not.toContain("<script");
  });

  it("CSP 仍為 script-src 'none'（agent-chat FR10.1）", async () => {
    const response = await setup().app.request("/agent");
    expect(response.headers.get("content-security-policy")).toContain("script-src 'none'");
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

describe("聊天版面（agent-chat FR1、NFR6；Issue #49 AC1、AC5）", () => {
  it("沒有問答時顯示空狀態說明與 3 個範例問題", async () => {
    const html = await getHtml(setupEnabled());
    expect(html).toContain(emptyVisible);
    expect(html).toContain("哪個系統的 P1 最多？");
    expect(html).toContain("有哪些漏洞已經逾期？");
    expect(html).toContain("還沒分級的漏洞有幾筆？");
  });

  it("對話區域有 role=log 與 aria-live=polite；底部表單送到 ./agent/questions；有「開新對話」連結", async () => {
    const html = await getHtml(setupEnabled());
    expect(html).toMatch(
      /<div class="chat-log" role="log" aria-live="polite" data-testid="chat-log">/,
    );
    expect(html).toMatch(/<form class="chat-form" method="post" action="\.\/agent\/questions"/);
    expect(html).toMatch(
      /<input type="hidden" name="conversationId" value="" data-testid="chat-conversation-id"/,
    );
    expect(html).toMatch(
      /<a href="\.\/agent" class="button-secondary" data-testid="chat-new-conversation">\s*開新對話\s*<\/a>/,
    );
    expect(submitButton(html)).not.toContain("disabled");
    expect(html).not.toContain('data-testid="agent-disabled"');
    // 輸入列在對話區域之後（最新的在最下方，輸入框在底部）。
    expect(html.indexOf('data-testid="agent-form"')).toBeGreaterThan(
      html.indexOf('data-testid="chat-log"'),
    );
  });

  it("以 data-* 提供前端需要的 API 前綴、輪詢間隔與對話編號", async () => {
    const section = chatSection(await getHtml(setupEnabled()));
    expect(section).toContain('data-api-prefix="./agent/api/"');
    expect(section).toContain('data-poll-interval="1500"');
    expect(section).toContain('data-conversation-id=""');
  });

  it("分析中顯示「分析中…」；完成後代理泡泡顯示回答，泡泡帶 data-message-id 與 data-status", async () => {
    const instance = setupEnabled("manual");
    const question = "哪個系統的 P1 最多？";
    const response = await ask(instance, question);
    expect(response.status).toBe(303);
    const path = pagePath(response);

    const running = await getHtml(instance, path);
    expect(userTexts(running)).toEqual([question]);
    const [runningBubble] = agentBubbles(running);
    expect(runningBubble).toContain('data-status="running"');
    expect(runningBubble).toContain("分析中…");
    expect(running).toContain("2026-12-14 09:30");
    // 空狀態仍輸出但隱藏，讓前端開新對話時可以再顯示。
    expect(running).toContain(emptyHidden);
    expect(running).not.toContain(emptyVisible);

    instance.analysisRunner.release({ ok: true, value: "排程主機的 P1 最多，共 2 筆。" });
    await instance.deps.analysisAgent.service.whenIdle();

    const done = await getHtml(instance, path);
    const [doneBubble] = agentBubbles(done);
    const id = instance.deps.analysisAgent.store.listRecent(1)[0]?.id ?? "";
    expect(doneBubble).toContain(`data-message-id="${id}"`);
    expect(doneBubble).toContain('data-status="done"');
    expect(doneBubble).toContain('<p class="chat-text">排程主機的 P1 最多，共 2 筆。</p>');
    expect(doneBubble).not.toContain("分析中…");
  });

  it("問題去掉前後空白後交給 runner", async () => {
    const instance = setupEnabled();
    await ask(instance, "  排程主機還有哪些沒修？  ");
    await instance.deps.analysisAgent.service.whenIdle();
    expect(instance.analysisRunner.prompts[0]).toContain("\n排程主機還有哪些沒修？\n");
  });
});

describe("沒有 JavaScript 的多輪對話（agent-chat FR7；Issue #49 AC7）", () => {
  it("表單送出後 303 導回 ../agent?c=<編號>；第二題帶同一個 conversationId，頁面看得到兩輪", async () => {
    const instance = setupEnabled({ answer: "付款系統有 3 筆 P1。" });
    const first = await ask(instance, "哪個系統的 P1 最多？");
    expect(first.status).toBe(303);
    const conversationId = conversationIdOf(first);
    await instance.deps.analysisAgent.service.whenIdle();

    const page = await getHtml(instance, pagePath(first));
    expect(page).toContain(`<input type="hidden" name="conversationId" value="${conversationId}"`);
    expect(chatSection(page)).toContain(`data-conversation-id="${conversationId}"`);

    instance.analysisRunner.setBehavior({ answer: "排程主機有 2 筆 P1。" });
    const second = await ask(instance, "那排程主機呢？", conversationId);
    expect(second.status).toBe(303);
    expect(conversationIdOf(second)).toBe(conversationId);
    await instance.deps.analysisAgent.service.whenIdle();

    const html = await getHtml(instance, pagePath(second));
    expect(userTexts(html)).toEqual(["哪個系統的 P1 最多？", "那排程主機呢？"]);
    const bubbles = agentBubbles(html);
    expect(bubbles).toHaveLength(2);
    expect(bubbles[0]).toContain("付款系統有 3 筆 P1。");
    expect(bubbles[1]).toContain("排程主機有 2 筆 P1。");
    // 第二題的提示詞帶第一輪（FR4.2）。
    expect(instance.analysisRunner.prompts[1]).toContain("付款系統有 3 筆 P1。");
  });

  it("不帶 conversationId 時是新的對話；不帶 c 的 /agent 是空的新對話（FR5.1、FR7.4）", async () => {
    const instance = setupEnabled();
    const first = await ask(instance, "第一題");
    await instance.deps.analysisAgent.service.whenIdle();
    const second = await ask(instance, "第二題");
    await instance.deps.analysisAgent.service.whenIdle();
    expect(conversationIdOf(second)).not.toBe(conversationIdOf(first));
    expect(userTexts(await getHtml(instance, pagePath(second)))).toEqual(["第二題"]);
    expect(await getHtml(instance)).toContain(emptyVisible);
  });

  it("?c= 找不到時回 200，顯示「找不到這個對話，已開始新對話」與空的新對話（FR7.3）", async () => {
    const html = await getHtml(setupEnabled(), "/agent?c=no-such-conversation");
    expect(html).toMatch(/data-testid="notice"[^>]*>[\s\S]*?找不到這個對話，已開始新對話/);
    expect(html).toContain(emptyVisible);
    expect(chatSection(html)).toContain('data-conversation-id=""');
  });

  it("帶找不到的 conversationId 送出時建立新對話", async () => {
    const instance = setupEnabled();
    const response = await ask(instance, "問題", "no-such-conversation");
    expect(response.status).toBe(303);
    expect(conversationIdOf(response)).not.toBe("no-such-conversation");
  });
});

describe("問題長度（Issue #20 AC4）", () => {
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

describe("同一時間只分析一則（Issue #20 AC5）", () => {
  it("分析中再送出 → 400 顯示忙碌訊息並保留文字與對話，runner 只被呼叫一次", async () => {
    const instance = setupEnabled("manual");
    const first = await ask(instance, "第一個問題");
    expect(first.status).toBe(303);
    const conversationId = conversationIdOf(first);

    const response = await ask(instance, "第二個問題", conversationId);
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).toContain("已有問題在分析中，請稍後再問");
    expect(html).toMatch(/<textarea[^>]*>第二個問題<\/textarea>/);
    expect(userTexts(html)).toEqual(["第一個問題"]);
    expect(instance.analysisRunner.calls()).toBe(1);

    instance.analysisRunner.release({ ok: true, value: "回答" });
  });
});

describe("失敗的畫面訊息（Issue #20 AC6）", () => {
  const messages = {
    runner_missing: "找不到本機的 Claude Code",
    runner_failed: "Claude Code 執行失敗",
    invalid_output: "代理回覆格式不正確",
    timeout: "分析逾時",
  } as const;

  it.each(agentFailureKinds.filter((kind) => kind !== "timeout"))(
    "%s → 代理泡泡顯示固定訊息，不回 500，之後可以再問",
    async (kind) => {
      const instance = setupEnabled({ failure: kind });
      const first = await ask(instance, "問題一");
      expect(first.status).toBe(303);
      await instance.deps.analysisAgent.service.whenIdle();

      const [failed] = agentBubbles(await getHtml(instance, pagePath(first)));
      expect(failed).toContain('data-status="failed"');
      expect(failed).toContain(messages[kind]);

      instance.analysisRunner.setBehavior({ answer: "第二次成功" });
      const second = await ask(instance, "問題二", conversationIdOf(first));
      expect(second.status).toBe(303);
      await instance.deps.analysisAgent.service.whenIdle();
      expect(agentBubbles(await getHtml(instance, pagePath(second)))[1]).toContain("第二次成功");
    },
  );

  it("逾時 → 「分析逾時」，之後可以再問", async () => {
    const instance = setupEnabled("hang", 5);
    const first = await ask(instance, "問題一");
    expect(first.status).toBe(303);
    await instance.deps.analysisAgent.service.whenIdle();
    const [failed] = agentBubbles(await getHtml(instance, pagePath(first)));
    expect(failed).toContain(messages.timeout);

    instance.analysisRunner.setBehavior({ answer: "好了" });
    expect((await ask(instance, "問題二")).status).toBe(303);
  });
});

describe("回答以純文字跳脫呈現（Issue #20 AC7、#49 AC6、agent-chat FR6.3）", () => {
  it("<script> 與 Markdown 只出現跳脫後的文字，保留換行", async () => {
    const instance = setupEnabled({ answer: "<script>alert(1)</script>\n**粗體**" });
    const response = await ask(instance, "<b>問題</b>");
    await instance.deps.analysisAgent.service.whenIdle();

    const html = await getHtml(instance, pagePath(response));
    expect(html).toContain(
      '<p class="chat-text">&lt;script&gt;alert(1)&lt;/script&gt;\n**粗體**</p>',
    );
    expect(html).toContain("&lt;b&gt;問題&lt;/b&gt;");
    expect(html).not.toContain("<script>alert");
    expect(html).not.toContain("<strong>粗體");
    expect(html).not.toContain("<b>問題");
  });
});

describe("前端資源與 CSP（agent-chat FR10；Issue #49 AC10）", () => {
  it("啟用時 /agent 的 CSP 為 script-src 'self'，其他指令不變", async () => {
    const response = await setupEnabled().app.request("/agent");
    const csp = response.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain("script-src 'none'");
    for (const directive of [
      "default-src 'self'",
      "style-src 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "object-src 'none'",
    ]) {
      expect(csp).toContain(directive);
    }
  });

  it.each(["/", "/agent/questions-missing", "/trends"])(
    "啟用時其他頁面（%s）仍為 script-src 'none'",
    async (path) => {
      const response = await setupEnabled().app.request(path);
      expect(response.headers.get("content-security-policy")).toContain("script-src 'none'");
    },
  );

  it("POST /agent/questions 的回應仍為 script-src 'none'", async () => {
    const instance = setupEnabled();
    const response = await ask(instance, "");
    expect(response.headers.get("content-security-policy")).toContain("script-src 'none'");
  });

  it("啟用時頁面以相對網址 defer 載入 agent-chat.js，只有這一個 <script，沒有 inline script", async () => {
    const html = await getHtml(setupEnabled());
    expect(html).toContain('<script src="./agent-chat.js" defer=""></script></body>');
    expect(html.match(/<script/g)).toHaveLength(1);
    expect(html).not.toMatch(/<script>/);
    expect(html).not.toMatch(/\son[a-z]+=/);
  });

  it("GET /agent-chat.js 回 200，Content-Type 為 JavaScript，帶 nosniff（FR10.3）", async () => {
    const response = await setupEnabled().app.request("/agent-chat.js");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/^text\/javascript\b/);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(await response.text()).toContain("VulnTrackAgentChat");
  });

  it("轉址前綴（/code/ports/3000/agent）下，頁面上的相對網址解析到前綴之內（FR7.5）", async () => {
    const instance = setupEnabled();
    const html = await getHtml(instance);
    const base = "https://ide.example/code/ports/3000/agent";
    const script = /<script src="([^"]+)"/.exec(html)?.[1] ?? "";
    const api = /data-api-prefix="([^"]+)"/.exec(html)?.[1] ?? "";
    const action = /<form class="chat-form" method="post" action="([^"]+)"/.exec(html)?.[1] ?? "";
    expect(new URL(script, base).pathname).toBe("/code/ports/3000/agent-chat.js");
    expect(new URL(`${api}messages`, base).pathname).toBe("/code/ports/3000/agent/api/messages");
    expect(new URL(action, base).pathname).toBe("/code/ports/3000/agent/questions");
    const redirect = (await ask(instance, "問題")).headers.get("location") ?? "";
    expect(new URL(redirect, "https://ide.example/code/ports/3000/agent/questions").pathname).toBe(
      "/code/ports/3000/agent",
    );
  });
});
