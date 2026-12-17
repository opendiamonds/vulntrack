/**
 * 聊天畫面前端 public/agent-chat.js（261217-agent-chat：FR2、FR3、FR5.1、FR6.1、FR6.2；
 * Issue #49 AC2、AC3、AC5、AC6）。
 * 以 app.request() 取得 /agent 的 HTML 建立 jsdom 的 window（devDependency，Q2），再在其中執行
 * agent-chat.js 的原始碼。fetch 是假的、計時器接到 vi.useFakeTimers()；不連網路、不執行真正的 claude。
 * 不把整個測試檔切到 Vitest 的 jsdom 環境：該環境會換掉全域 URL，createApp 解析 public/ 路徑時失敗；
 * 改為每個測試自己建立 JSDOM，其他測試檔不受影響。
 */
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestApp, type TestApp } from "../helpers/createTestApp";

const source = readFileSync(new URL("../../public/agent-chat.js", import.meta.url), "utf8");

interface FetchCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

type FakeReply = { status: number; body: unknown } | "network-error";

interface FakeFetch {
  calls: FetchCall[];
  reply(...replies: FakeReply[]): void;
}

interface ChatApi {
  renderAnswer(text: string): HTMLElement;
}

type FetchImpl = (url: string, init?: RequestInit) => Promise<Response>;

let testApp: TestApp | undefined;
let dom: JSDOM | undefined;
let fakeFetch: FakeFetch;
let fetchImpl: FetchImpl;

function win(): JSDOM["window"] {
  if (dom === undefined) throw new Error("頁面尚未載入");
  return dom.window;
}

function createFakeFetch(): FakeFetch {
  const calls: FetchCall[] = [];
  const queue: FakeReply[] = [];
  fetchImpl = (url, init = {}) => {
    calls.push({
      url,
      method: init.method ?? "GET",
      headers: { ...(init.headers as Record<string, string> | undefined) },
      body: typeof init.body === "string" ? init.body : undefined,
    });
    const next = queue.shift();
    if (next === undefined || next === "network-error") {
      return Promise.reject(new TypeError("network error"));
    }
    return Promise.resolve(
      new Response(JSON.stringify(next.body), {
        status: next.status,
        headers: { "content-type": "application/json" },
      }),
    );
  };
  return { calls, reply: (...replies) => queue.push(...replies) };
}

/**
 * 取得 /agent（或指定路徑）的 HTML 建立 jsdom，換上假 fetch 與假計時器，再執行 agent-chat.js。
 * runScripts: "outside-only" 只允許測試以 window.eval 執行原始碼；頁面中的 <script src> 不會載入。
 */
async function loadPage(path = "/agent"): Promise<void> {
  testApp ??= createTestApp({ analysisAgent: { enabled: true } });
  const response = await testApp.app.request(path);
  dom = new JSDOM(await response.text(), {
    url: `http://127.0.0.1:3000${path}`,
    runScripts: "outside-only",
  });
  const target = dom.window as unknown as {
    fetch: FetchImpl;
    setTimeout: (callback: () => void, ms: number) => unknown;
    clearTimeout: (timer: unknown) => void;
  };
  target.fetch = (url, init) => fetchImpl(url, init);
  // 呼叫時才取全域計時器，接到 vi.useFakeTimers()。
  target.setTimeout = (callback, ms) => setTimeout(callback, ms);
  target.clearTimeout = (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>);
  dom.window.eval(source);
}

function chatApi(): ChatApi {
  return (win() as unknown as { VulnTrackAgentChat: ChatApi }).VulnTrackAgentChat;
}

function byTestId<T extends HTMLElement>(id: string): T {
  const element = win().document.querySelector<T>(`[data-testid="${id}"]`);
  if (element === null) throw new Error(`找不到 ${id}`);
  return element;
}

const input = () => byTestId<HTMLTextAreaElement>("agent-question-input");
const button = () => byTestId<HTMLButtonElement>("agent-submit-button");
const log = () => byTestId<HTMLElement>("chat-log");
const agentBubbles = () => [
  ...log().querySelectorAll<HTMLElement>('[data-testid="chat-bubble-agent"]'),
];
const userBubbles = () => [
  ...log().querySelectorAll<HTMLElement>('[data-testid="chat-bubble-user"]'),
];

function pressKey(key: string, options: KeyboardEventInit = {}): KeyboardEvent {
  const event = new (win().KeyboardEvent)("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    ...options,
  });
  input().dispatchEvent(event);
  return event;
}

function type(text: string): void {
  input().value = text;
}

/** 讓 fetch 的 promise 鏈跑完（不前進時間）。 */
async function flush(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
}

function message(status: "pending" | "done" | "failed", extra: Record<string, unknown> = {}) {
  return {
    id: "m-1",
    conversationId: "c-1",
    question: "哪個系統的 P1 最多？",
    status,
    askedAt: "2026-12-14T01:30:00.000Z",
    ...extra,
  };
}

const accepted: FakeReply = {
  status: 202,
  body: { conversationId: "c-1", message: message("pending") },
};

beforeEach(() => {
  vi.useFakeTimers();
  fakeFetch = createFakeFetch();
});

afterEach(async () => {
  vi.useRealTimers();
  dom?.window.close();
  dom = undefined;
  await testApp?.deps.analysisAgent.service.whenIdle();
  testApp?.db.$client.close();
  testApp = undefined;
});

describe("送出（FR2.1、FR2.2；AC2）", () => {
  it("按 Enter 後立即出現使用者泡泡與「分析中…」，輸入框清空、「送出」停用；fetch 收到正確的請求", async () => {
    await loadPage();
    fakeFetch.reply(accepted);
    type("  哪個系統的 P1 最多？  ");
    const event = pressKey("Enter");

    expect(event.defaultPrevented).toBe(true);
    expect(userBubbles().map((bubble) => bubble.textContent)).toEqual(["哪個系統的 P1 最多？"]);
    expect(agentBubbles()[0]?.textContent).toBe("分析中…");
    expect(agentBubbles()[0]?.getAttribute("data-status")).toBe("running");
    expect(input().value).toBe("");
    expect(button().disabled).toBe(true);
    expect(byTestId("chat-empty").hidden).toBe(true);

    expect(fakeFetch.calls).toHaveLength(1);
    const [call] = fakeFetch.calls;
    expect(call?.url).toBe("./agent/api/messages");
    expect(call?.method).toBe("POST");
    expect(call?.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(call?.body ?? "")).toEqual({ question: "哪個系統的 P1 最多？" });

    await flush();
    expect(win().location.search).toBe("?c=c-1");
    expect(byTestId<HTMLInputElement>("chat-conversation-id").value).toBe("c-1");
    expect(agentBubbles()[0]?.getAttribute("data-message-id")).toBe("m-1");
  });

  it("按「送出」按鈕（表單 submit）也不換頁送出", async () => {
    await loadPage();
    fakeFetch.reply(accepted);
    type("問題");
    const event = new (win().Event)("submit", { bubbles: true, cancelable: true });
    byTestId("agent-form").dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(fakeFetch.calls).toHaveLength(1);
  });

  it("Shift+Enter 不送出；輸入法組字中的 Enter 不送出；空白不送出", async () => {
    await loadPage();
    type("第一行");
    expect(pressKey("Enter", { shiftKey: true }).defaultPrevented).toBe(false);
    expect(pressKey("Enter", { isComposing: true }).defaultPrevented).toBe(false);
    type("   ");
    pressKey("Enter");
    expect(fakeFetch.calls).toHaveLength(0);
    expect(userBubbles()).toHaveLength(0);
  });

  it("第二題帶目前的 conversationId", async () => {
    await loadPage();
    fakeFetch.reply(accepted, {
      status: 200,
      body: message("done", { answer: "付款系統有 3 筆 P1。" }),
    });
    type("哪個系統的 P1 最多？");
    pressKey("Enter");
    await flush();
    await vi.advanceTimersByTimeAsync(1500);

    fakeFetch.reply({ status: 202, body: { conversationId: "c-1", message: message("pending") } });
    type("那排程主機呢？");
    pressKey("Enter");
    expect(JSON.parse(fakeFetch.calls[2]?.body ?? "")).toEqual({
      question: "那排程主機呢？",
      conversationId: "c-1",
    });
  });
});

describe("輪詢（FR3；AC3）", () => {
  it("每 1.5 秒輪詢；第一次 pending、第二次 done 後不再呼叫 fetch，泡泡顯示回答，按鈕恢復", async () => {
    await loadPage();
    fakeFetch.reply(
      accepted,
      { status: 200, body: message("pending") },
      { status: 200, body: message("done", { answer: "付款系統有 3 筆 P1。" }) },
    );
    type("哪個系統的 P1 最多？");
    pressKey("Enter");
    await flush();

    await vi.advanceTimersByTimeAsync(1499);
    expect(fakeFetch.calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fakeFetch.calls).toHaveLength(2);
    expect(fakeFetch.calls[1]?.url).toBe("./agent/api/messages/m-1");
    expect(fakeFetch.calls[1]?.method).toBe("GET");
    expect(agentBubbles()[0]?.textContent).toBe("分析中…");

    await vi.advanceTimersByTimeAsync(1500);
    expect(fakeFetch.calls).toHaveLength(3);
    expect(agentBubbles()[0]?.textContent).toBe("付款系統有 3 筆 P1。");
    expect(agentBubbles()[0]?.getAttribute("data-status")).toBe("done");
    expect(button().disabled).toBe(false);

    await vi.advanceTimersByTimeAsync(10_000);
    expect(fakeFetch.calls).toHaveLength(3);
  });

  it("回 failed 時顯示固定訊息並停止輪詢，可以再送出", async () => {
    await loadPage();
    fakeFetch.reply(accepted, {
      status: 200,
      body: message("failed", { failure: { kind: "timeout", message: "分析逾時" } }),
    });
    type("問題");
    pressKey("Enter");
    await flush();
    await vi.advanceTimersByTimeAsync(1500);

    expect(agentBubbles()[0]?.textContent).toBe("分析逾時");
    expect(agentBubbles()[0]?.getAttribute("data-status")).toBe("failed");
    expect(button().disabled).toBe(false);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fakeFetch.calls).toHaveLength(2);

    fakeFetch.reply(accepted);
    type("再問一次");
    pressKey("Enter");
    expect(fakeFetch.calls).toHaveLength(3);
  });

  it("輪詢遇到網路錯誤時顯示「連線中斷，請重新整理頁面」並停止（FR3.3）", async () => {
    await loadPage();
    fakeFetch.reply(accepted, "network-error");
    type("問題");
    pressKey("Enter");
    await flush();
    await vi.advanceTimersByTimeAsync(1500);
    expect(agentBubbles()[0]?.textContent).toBe("連線中斷，請重新整理頁面");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fakeFetch.calls).toHaveLength(2);
  });

  it("頁面載入時有分析中的泡泡就開始輪詢該則", async () => {
    testApp = createTestApp({ analysisAgent: { enabled: true } });
    testApp.analysisRunner.setBehavior("manual");
    const created = testApp.deps.analysisAgent.service.ask("問題");
    if (!created.ok) throw new Error("ask 失敗");
    await loadPage(`/agent?c=${created.conversationId}`);
    expect(button().disabled).toBe(true);

    fakeFetch.reply({ status: 200, body: message("done", { id: created.id, answer: "好了" }) });
    await vi.advanceTimersByTimeAsync(1500);
    expect(fakeFetch.calls[0]?.url).toBe(`./agent/api/messages/${created.id}`);
    expect(agentBubbles()[0]?.textContent).toBe("好了");
    testApp.analysisRunner.release({ ok: true, value: "好了" });
  });
});

describe("伺服器拒絕（FR2.3）", () => {
  it("回 409 時顯示伺服器的訊息、移除剛加的泡泡、恢復輸入文字與按鈕", async () => {
    await loadPage();
    fakeFetch.reply({
      status: 409,
      body: { error: { code: "busy", message: "代理正在回答其他問題，請稍後再問" } },
    });
    type("第二個問題");
    pressKey("Enter");
    await flush();

    expect(byTestId("chat-error").textContent).toBe("代理正在回答其他問題，請稍後再問");
    expect(byTestId("chat-error").getAttribute("role")).toBe("alert");
    expect(userBubbles()).toHaveLength(0);
    expect(agentBubbles()).toHaveLength(0);
    expect(input().value).toBe("第二個問題");
    expect(button().disabled).toBe(false);
    expect(byTestId("chat-empty").hidden).toBe(false);
  });
});

describe("開新對話（FR5.1；AC5）", () => {
  it("清空對話區域與對話編號，網址改回 ./agent，不換頁", async () => {
    await loadPage();
    fakeFetch.reply(accepted, { status: 200, body: message("done", { answer: "回答" }) });
    type("問題");
    pressKey("Enter");
    await flush();
    await vi.advanceTimersByTimeAsync(1500);
    expect(win().location.search).toBe("?c=c-1");

    const click = new (win().MouseEvent)("click", { bubbles: true, cancelable: true });
    byTestId("chat-new-conversation").dispatchEvent(click);

    expect(click.defaultPrevented).toBe(true);
    expect(userBubbles()).toHaveLength(0);
    expect(agentBubbles()).toHaveLength(0);
    expect(byTestId("chat-empty").hidden).toBe(false);
    expect(byTestId<HTMLInputElement>("chat-conversation-id").value).toBe("");
    expect(byTestId("chat").getAttribute("data-conversation-id")).toBe("");
    expect(win().location.pathname).toBe("/agent");
    expect(win().location.search).toBe("");

    fakeFetch.reply(accepted);
    type("新問題");
    pressKey("Enter");
    expect(JSON.parse(fakeFetch.calls[2]?.body ?? "")).toEqual({ question: "新問題" });
  });
});

describe("回答呈現（FR6.1、FR6.2；AC6）", () => {
  it("回答中的 HTML 只以文字出現：沒有 img 元素，**粗體** 成為 strong", async () => {
    await loadPage();
    fakeFetch.reply(accepted, {
      status: 200,
      body: message("done", { answer: "<img src=x onerror=alert(1)>**粗體**" }),
    });
    type("問題");
    pressKey("Enter");
    await flush();
    await vi.advanceTimersByTimeAsync(1500);

    const bubble = agentBubbles()[0];
    expect(bubble?.querySelector("img")).toBeNull();
    expect(bubble?.querySelector("strong")?.textContent).toBe("粗體");
    expect(bubble?.textContent).toBe("<img src=x onerror=alert(1)>粗體");
  });

  it("<script> 只以文字出現", async () => {
    await loadPage();
    const rendered = chatApi().renderAnswer("<script>alert(1)</script>");
    expect(rendered.querySelector("script")).toBeNull();
    expect(rendered.textContent).toBe("<script>alert(1)</script>");
  });

  it("Markdown 表格產生 table、th、td", async () => {
    await loadPage();
    const rendered = chatApi().renderAnswer("| 系統 | P1 |\n|---|---|\n| 付款 | 3 |");
    expect(rendered.querySelector("table")).not.toBeNull();
    expect([...rendered.querySelectorAll("th")].map((cell) => cell.textContent)).toEqual([
      "系統",
      "P1",
    ]);
    expect([...rendered.querySelectorAll("tbody td")].map((cell) => cell.textContent)).toEqual([
      "付款",
      "3",
    ]);
  });

  it("清單、有序清單、標題與行內程式碼", async () => {
    await loadPage();
    const rendered = chatApi().renderAnswer(
      "# 總覽\n- 第一項\n- 第二項\n\n1. 先修 `CVE-1`\n2. 再修\n### 小節\n其他文字\n第二行",
    );
    expect([...rendered.querySelectorAll("ul > li")].map((li) => li.textContent)).toEqual([
      "第一項",
      "第二項",
    ]);
    expect(rendered.querySelectorAll("ol > li")).toHaveLength(2);
    expect(rendered.querySelector("ol code")?.textContent).toBe("CVE-1");
    expect(rendered.querySelector("h3")?.textContent).toBe("總覽");
    expect(rendered.querySelector("h5")?.textContent).toBe("小節");
    expect(rendered.querySelector("p")?.textContent).toBe("其他文字\n第二行");
  });

  it("伺服器輸出的已完成回答在載入後以 Markdown 子集呈現", async () => {
    testApp = createTestApp({ analysisAgent: { enabled: true } });
    testApp.analysisRunner.setBehavior({ answer: "- 第一項\n- 第二項" });
    const created = testApp.deps.analysisAgent.service.ask("問題");
    if (!created.ok) throw new Error("ask 失敗");
    await created.done;
    await loadPage(`/agent?c=${created.conversationId}`);
    expect(agentBubbles()[0]?.querySelectorAll("li")).toHaveLength(2);
  });

  it("原始碼不含 innerHTML、outerHTML、insertAdjacentHTML、document.write、eval(", () => {
    for (const forbidden of [
      "innerHTML",
      "outerHTML",
      "insertAdjacentHTML",
      "document.write",
      "eval(",
    ]) {
      expect(source).not.toContain(forbidden);
    }
  });
});
