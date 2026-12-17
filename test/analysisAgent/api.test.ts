/**
 * 漏洞分析代理的 JSON API（261217-agent-chat：FR8.1～FR8.7、FR9.2、NFR2；Issue #49 AC2～AC5、AC8、AC9）。
 * 一律經 app.request()，使用記憶體 SQLite 與假 runner，不執行真正的 claude。
 */
import { afterEach, describe, expect, it } from "vitest";
import { DATA_BEGIN_MARKER, HISTORY_BEGIN_MARKER } from "../../src/analysisAgent/prompt";
import { agentFailureKinds } from "../../src/analysisAgent/types";
import type { ApiMessage } from "../../src/analysisAgent/web/api";
import { createFakeAnalysisRunner, type FakeRunnerBehavior } from "../fakes/fakeAnalysisRunner";
import { createTestApp, type TestApp } from "../helpers/createTestApp";

let testApp: TestApp | undefined;

afterEach(async () => {
  await testApp?.deps.analysisAgent.service.whenIdle();
  testApp?.db.$client.close();
  testApp = undefined;
});

function setup(behavior?: FakeRunnerBehavior, enabled = true): TestApp {
  testApp = createTestApp({
    analysisAgent: { enabled, runner: createFakeAnalysisRunner(behavior) },
  });
  return testApp;
}

const sameOrigin = { "sec-fetch-site": "same-origin" } as const;
const jsonHeaders = { ...sameOrigin, "content-type": "application/json" } as const;

interface PostResponse {
  conversationId: string;
  message: ApiMessage;
}

interface ErrorResponse {
  error: { code: string; message: string };
}

async function post(
  { app }: TestApp,
  body: unknown,
  headers: Record<string, string> = jsonHeaders,
): Promise<Response> {
  return await app.request("/agent/api/messages", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function postOk(instance: TestApp, body: unknown): Promise<PostResponse> {
  const response = await post(instance, body);
  expect(response.status).toBe(202);
  return (await response.json()) as PostResponse;
}

async function getMessage({ app }: TestApp, id: string): Promise<ApiMessage> {
  const response = await app.request(`/agent/api/messages/${id}`, { headers: sameOrigin });
  expect(response.status).toBe(200);
  return (await response.json()) as ApiMessage;
}

async function expectError(response: Response, status: number, code: string): Promise<void> {
  expect(response.status).toBe(status);
  expect(response.headers.get("content-type")).toContain("application/json");
  const body = (await response.json()) as ErrorResponse;
  expect(body.error.code).toBe(code);
  // 訊息為繁中（含中日韓統一表意文字）。
  expect(body.error.message).toMatch(/[一-鿿]/);
}

describe("POST /agent/api/messages 與輪詢（FR8.1、FR8.2；AC2、AC3）", () => {
  it("回 202 與 pending 的問答；背景完成後 GET 該問答為 done 並有 answer", async () => {
    const instance = setup({ answer: "付款系統有 3 筆 P1。" });
    const created = await postOk(instance, { question: "  哪個系統的 P1 最多？  " });
    expect(created.message).toEqual({
      id: expect.any(String),
      conversationId: created.conversationId,
      question: "哪個系統的 P1 最多？",
      status: "pending",
      askedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    });

    await instance.deps.analysisAgent.service.whenIdle();
    const done = await getMessage(instance, created.message.id);
    expect(done).toEqual(
      expect.objectContaining({ status: "done", answer: "付款系統有 3 筆 P1。" }),
    );
    expect(done.failure).toBeUndefined();
  });

  it.each(agentFailureKinds.filter((kind) => kind !== "timeout"))(
    "%s → failed 與固定訊息",
    async (kind) => {
      const instance = setup({ failure: kind });
      const created = await postOk(instance, { question: "問題" });
      await instance.deps.analysisAgent.service.whenIdle();
      const failed = await getMessage(instance, created.message.id);
      expect(failed.status).toBe("failed");
      expect(failed.answer).toBeUndefined();
      expect(failed.failure).toEqual({
        kind,
        message: {
          runner_missing: "找不到本機的 Claude Code",
          runner_failed: "Claude Code 執行失敗",
          invalid_output: "代理回覆格式不正確",
        }[kind],
      });
    },
  );

  it("timeout → failed 與「分析逾時」", async () => {
    testApp = createTestApp({
      analysisAgent: { enabled: true, runner: createFakeAnalysisRunner("hang"), timeoutMs: 5 },
    });
    const created = await postOk(testApp, { question: "問題" });
    await testApp.deps.analysisAgent.service.whenIdle();
    expect((await getMessage(testApp, created.message.id)).failure).toEqual({
      kind: "timeout",
      message: "分析逾時",
    });
  });
});

describe("多輪對話（FR4.2、FR4.4、FR5.1；AC4、AC5）", () => {
  it("第二題帶 conversationId 時，runner 收到的提示詞含第一題的問答；對話端點列出兩輪", async () => {
    const instance = setup({ answer: "付款系統有 3 筆 P1。" });
    const first = await postOk(instance, { question: "哪個系統的 P1 最多？" });
    await instance.deps.analysisAgent.service.whenIdle();

    instance.analysisRunner.setBehavior({ answer: "排程主機有 2 筆。" });
    const second = await postOk(instance, {
      question: "那排程主機呢？",
      conversationId: first.conversationId,
    });
    expect(second.conversationId).toBe(first.conversationId);
    await instance.deps.analysisAgent.service.whenIdle();

    const prompt = instance.analysisRunner.prompts[1] ?? "";
    expect(prompt).toContain(HISTORY_BEGIN_MARKER);
    expect(prompt).toContain("哪個系統的 P1 最多？");
    expect(prompt).toContain("付款系統有 3 筆 P1。");

    const response = await instance.app.request(
      `/agent/api/conversations/${first.conversationId}`,
      { headers: sameOrigin },
    );
    expect(response.status).toBe(200);
    const conversation = (await response.json()) as {
      conversationId: string;
      messages: ApiMessage[];
    };
    expect(conversation.conversationId).toBe(first.conversationId);
    expect(conversation.messages.map((item) => [item.question, item.status])).toEqual([
      ["哪個系統的 P1 最多？", "done"],
      ["那排程主機呢？", "done"],
    ]);
  });

  it("不帶 conversationId 時建立新對話，提示詞不含舊對話", async () => {
    const instance = setup({ answer: "付款系統有 3 筆 P1。" });
    const first = await postOk(instance, { question: "哪個系統的 P1 最多？" });
    await instance.deps.analysisAgent.service.whenIdle();
    const second = await postOk(instance, { question: "那排程主機呢？" });
    await instance.deps.analysisAgent.service.whenIdle();

    expect(second.conversationId).not.toBe(first.conversationId);
    const prompt = instance.analysisRunner.prompts[1] ?? "";
    expect(prompt).not.toContain(HISTORY_BEGIN_MARKER);
    expect(prompt).not.toContain("付款系統有 3 筆 P1。");
  });
});

describe("錯誤（FR8.4～FR8.6；AC8）", () => {
  it("忙碌時回 409 busy，runner 不再被呼叫", async () => {
    const instance = setup("manual");
    const first = await postOk(instance, { question: "第一題" });
    await expectError(
      await post(instance, { question: "第二題", conversationId: first.conversationId }),
      409,
      "busy",
    );
    expect(instance.analysisRunner.calls()).toBe(1);
    instance.analysisRunner.release({ ok: true, value: "回答" });
  });

  it("忙碌訊息為「代理正在回答其他問題，請稍後再問」", async () => {
    const instance = setup("manual");
    await postOk(instance, { question: "第一題" });
    const body = (await (await post(instance, { question: "第二題" })).json()) as ErrorResponse;
    expect(body.error.message).toBe("代理正在回答其他問題，請稍後再問");
    instance.analysisRunner.release({ ok: true, value: "回答" });
  });

  it("對話已滿回 409 conversation_full", async () => {
    testApp = createTestApp({ analysisAgent: { enabled: true } });
    const instance = testApp;
    const first = await postOk(instance, { question: "第 1 題" });
    await instance.deps.analysisAgent.service.whenIdle();
    for (let turn = 2; turn <= 50; turn++) {
      await postOk(instance, { question: `第 ${turn} 題`, conversationId: first.conversationId });
      await instance.deps.analysisAgent.service.whenIdle();
    }
    await expectError(
      await post(instance, { question: "第 51 題", conversationId: first.conversationId }),
      409,
      "conversation_full",
    );
    expect(instance.analysisRunner.calls()).toBe(50);
  });

  it.each([
    ["空字串", { question: "" }],
    ["只有空白", { question: "   " }],
    ["501 字", { question: "字".repeat(501) }],
    ["沒有 question", { conversationId: "x" }],
    ["question 不是字串", { question: 1 }],
    ["conversationId 超過 100 字", { question: "問題", conversationId: "c".repeat(101) }],
    ["不是合法 JSON", "{"],
  ])("%s → 400 invalid_question，不呼叫 runner", async (_name, body) => {
    const instance = setup();
    await expectError(await post(instance, body), 400, "invalid_question");
    expect(instance.analysisRunner.calls()).toBe(0);
  });

  it.each(["application/x-www-form-urlencoded", "text/plain", undefined])(
    "Content-Type 為 %s → 415 unsupported_media_type",
    async (contentType) => {
      const instance = setup();
      const headers: Record<string, string> = { ...sameOrigin };
      if (contentType !== undefined) headers["content-type"] = contentType;
      await expectError(
        await post(instance, { question: "問題" }, headers),
        415,
        "unsupported_media_type",
      );
      expect(instance.analysisRunner.calls()).toBe(0);
    },
  );

  it("Content-Type 帶 charset 仍可接受", async () => {
    const instance = setup();
    const response = await post(
      instance,
      { question: "問題" },
      { ...sameOrigin, "content-type": "application/json; charset=utf-8" },
    );
    expect(response.status).toBe(202);
  });

  it("超過 16 KB 的 body → 413，不呼叫 runner", async () => {
    const instance = setup();
    await expectError(
      await post(instance, { question: "問題", padding: "x".repeat(17 * 1024) }),
      413,
      "payload_too_large",
    );
    expect(instance.analysisRunner.calls()).toBe(0);
  });

  it("找不到的問答或對話回 404 not_found", async () => {
    const instance = setup();
    for (const path of ["/agent/api/messages/q-404", "/agent/api/conversations/c-404"]) {
      await expectError(
        await instance.app.request(path, { headers: sameOrigin }),
        404,
        "not_found",
      );
    }
  });
});

describe("同源檢查（FR8.4；AC8）", () => {
  it("Sec-Fetch-Site: cross-site → 403 cross_origin，不呼叫 runner", async () => {
    const instance = setup();
    await expectError(
      await post(
        instance,
        { question: "問題" },
        { "sec-fetch-site": "cross-site", "content-type": "application/json" },
      ),
      403,
      "cross_origin",
    );
    expect(instance.analysisRunner.calls()).toBe(0);
  });

  it("沒有 Sec-Fetch-Site、Origin 與 Host 不同 → 403", async () => {
    const instance = setup();
    await expectError(
      await post(
        instance,
        { question: "問題" },
        {
          origin: "https://evil.example",
          host: "127.0.0.1:3000",
          "content-type": "application/json",
        },
      ),
      403,
      "cross_origin",
    );
    expect(instance.analysisRunner.calls()).toBe(0);
  });

  it("沒有 Sec-Fetch-Site、Origin 與 Host 相同 → 202", async () => {
    const instance = setup();
    const response = await post(
      instance,
      { question: "問題" },
      {
        origin: "http://127.0.0.1:3000",
        host: "127.0.0.1:3000",
        "content-type": "application/json",
      },
    );
    expect(response.status).toBe(202);
  });

  it("兩個標頭都沒有 → 403（GET 也一樣）", async () => {
    const instance = setup();
    await expectError(
      await post(instance, { question: "問題" }, { "content-type": "application/json" }),
      403,
      "cross_origin",
    );
    await expectError(await instance.app.request("/agent/api/messages/q-1"), 403, "cross_origin");
  });
});

describe("回應內容（FR8.7；AC8）", () => {
  it("回應不含提示詞的標記文字、系統指示或漏洞快照", async () => {
    const instance = setup({ answer: "回答" });
    const postResponse = await post(instance, { question: "哪個系統的 P1 最多？" });
    const created = (await postResponse.clone().json()) as PostResponse;
    await instance.deps.analysisAgent.service.whenIdle();
    const message = await instance.app.request(`/agent/api/messages/${created.message.id}`, {
      headers: sameOrigin,
    });
    const conversation = await instance.app.request(
      `/agent/api/conversations/${created.conversationId}`,
      { headers: sameOrigin },
    );
    const texts = [await postResponse.text(), await message.text(), await conversation.text()];
    for (const text of texts) {
      expect(text).not.toContain(DATA_BEGIN_MARKER);
      expect(text).not.toContain("系統指示");
      expect(text).not.toContain("affectedSystem");
      expect(text).not.toContain("vulnerabilities");
    }
  });
});

describe("關閉時（FR9.2；AC9）", () => {
  it("三個端點都回 403 agent_disabled，runner 未被呼叫", async () => {
    const instance = setup(undefined, false);
    await expectError(await post(instance, { question: "問題" }), 403, "agent_disabled");
    for (const path of ["/agent/api/messages/q-1", "/agent/api/conversations/c-1"]) {
      await expectError(
        await instance.app.request(path, { headers: sameOrigin }),
        403,
        "agent_disabled",
      );
    }
    expect(instance.analysisRunner.calls()).toBe(0);
    expect(instance.deps.analysisAgent.store.listRecent(10)).toEqual([]);
  });

  it("CSP 仍為 script-src 'none'", async () => {
    const response = await setup().app.request("/agent/api/messages/q-1", {
      headers: sameOrigin,
    });
    expect(response.headers.get("content-security-policy")).toContain("script-src 'none'");
  });
});
