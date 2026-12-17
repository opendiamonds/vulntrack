/**
 * 問答服務與記憶體 store（261217-analysis-agent：FR2.2、FR2.5、FR5.1～FR5.3、FR6.4、NFR3；
 * Issue #20 AC5、AC6、AC10）。一律用假 runner，不執行真正的 claude。
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createMemoryAgentQuestionStore } from "../../src/analysisAgent/memoryStore";
// 261217-agent-chat：store 本身的測試移到 memoryStore.test.ts；這裡另測多輪對話。
import type { AgentQuestionStore } from "../../src/analysisAgent/ports";
import {
  AGENT_TIMEOUT_MS,
  createAnalysisAgentService,
  MAX_CONVERSATION_TURNS,
} from "../../src/analysisAgent/service";
import { agentFailureKinds } from "../../src/analysisAgent/types";
import type { AppDatabase } from "../../src/contracts/app";
import type { VulnRegistry } from "../../src/contracts/registry";
import { formatLogEvent } from "../../src/logger";
import { createVulnRegistry } from "../../src/registry/vulnRegistry";
import { seedData } from "../../src/seed/seedData";
import { fixedClock } from "../../src/settings";
import { sourceCatalog } from "../../src/sources/sourceCatalog";
import { createFakeAnalysisRunner, type FakeAnalysisRunner } from "../fakes/fakeAnalysisRunner";
import { createFakeLogger, type FakeLogger } from "../fakes/fakeLogger";
import { createTestDb } from "../helpers/createTestDb";

const today = "2026-12-17";
const question = "哪個系統的 P1 最多？";

let db: AppDatabase;
let registry: VulnRegistry;
let store: AgentQuestionStore;
let logger: FakeLogger;

beforeEach(() => {
  db = createTestDb();
  registry = createVulnRegistry({ db, sources: sourceCatalog });
  seedData(registry, today);
  store = createMemoryAgentQuestionStore();
  logger = createFakeLogger();
});

afterEach(() => {
  db.$client.close();
});

function createService(runner: FakeAnalysisRunner, timeoutMs?: number, maxTurns?: number) {
  let counter = 0;
  let conversationCounter = 0;
  let tick = 0;
  return createAnalysisAgentService({
    runner,
    store,
    registry,
    clock: fixedClock(today),
    logger,
    // 每次呼叫前進 250 ms，讓耗時可重現。
    now: () => new Date(Date.UTC(2026, 11, 17, 1, 0, 0) + 250 * tick++),
    newId: () => `q-${++counter}`,
    newConversationId: () => `c-${++conversationCounter}`,
    ...(timeoutMs !== undefined && { timeoutMs }),
    ...(maxTurns !== undefined && { maxTurns }),
  });
}

function askOrThrow(
  service: ReturnType<typeof createService>,
  text = question,
  conversationId?: string,
) {
  const result = service.ask(text, conversationId);
  if (!result.ok) throw new Error(`ask 失敗：${result.reason}`);
  return result;
}

describe("AnalysisAgentService", () => {
  it("立即回傳並建立「分析中」紀錄，完成後狀態變成完成並保存回答（FR2.2）", async () => {
    const runner = createFakeAnalysisRunner("manual");
    const service = createService(runner);

    const result = askOrThrow(service);

    expect(result.id).toBe("q-1");
    expect(store.listRecent(10)).toEqual([
      expect.objectContaining({ id: "q-1", question, status: "running", answer: null }),
    ]);
    runner.release({ ok: true, value: "排程主機最多。" });
    await result.done;
    expect(store.listRecent(10)[0]).toEqual(
      expect.objectContaining({ status: "done", answer: "排程主機最多。", failure: null }),
    );
  });

  it("提示詞包含問題與快照（FR3.1）", async () => {
    const runner = createFakeAnalysisRunner();
    const service = createService(runner);
    await askOrThrow(service).done;
    expect(runner.prompts).toHaveLength(1);
    expect(runner.prompts[0]).toContain(question);
    expect(runner.prompts[0]).toContain(`"today": "${today}"`);
  });

  it.each(agentFailureKinds.filter((kind) => kind !== "timeout"))(
    "runner 回報 %s 時記成失敗並保存類別（AC6）",
    async (kind) => {
      const service = createService(createFakeAnalysisRunner({ failure: kind }));
      await askOrThrow(service).done;
      expect(store.listRecent(1)[0]).toEqual(
        expect.objectContaining({ status: "failed", failure: kind, answer: null }),
      );
    },
  );

  it("runner 永不結束時，逾時後記成 timeout，並且可以再問（FR5.2、AC6）", async () => {
    const runner = createFakeAnalysisRunner("hang");
    const service = createService(runner, 5);
    await askOrThrow(service).done;
    expect(store.listRecent(1)[0]).toEqual(
      expect.objectContaining({ status: "failed", failure: "timeout" }),
    );
    runner.setBehavior({ answer: "第二次的回答" });
    await askOrThrow(service, "第二個問題").done;
    expect(store.listRecent(1)[0]).toEqual(
      expect.objectContaining({ question: "第二個問題", status: "done" }),
    );
  });

  it("逾時預設為 180 秒（FR5.2）", () => {
    expect(AGENT_TIMEOUT_MS).toBe(180_000);
  });

  it("分析中再送出回 busy，不呼叫 runner、不建立紀錄（FR2.5、AC5）", async () => {
    const runner = createFakeAnalysisRunner("manual");
    const service = createService(runner);
    const first = askOrThrow(service);

    expect(service.ask("另一個問題")).toEqual({ ok: false, reason: "busy" });
    expect(runner.calls()).toBe(1);
    expect(store.listRecent(10)).toHaveLength(1);

    runner.release({ ok: true, value: "回答" });
    await first.done;
    await service.whenIdle();
  });

  it("失敗之後可以再問（FR5.3）", async () => {
    const runner = createFakeAnalysisRunner({ failure: "runner_missing" });
    const service = createService(runner);
    await askOrThrow(service).done;
    runner.setBehavior({ answer: "好了" });
    const second = service.ask("再問一次");
    expect(second.ok).toBe(true);
    await service.whenIdle();
    expect(runner.calls()).toBe(2);
    expect(store.listRecent(2).map((item) => item.status)).toEqual(["done", "failed"]);
  });

  it("取快照時丟錯也記成 runner_failed，done 不會 reject（FR5.3）", async () => {
    const runner = createFakeAnalysisRunner();
    const service = createAnalysisAgentService({
      runner,
      store,
      registry: {
        ...registry,
        list: () => {
          throw new Error("db broken");
        },
      },
      clock: fixedClock(today),
      logger,
      newId: () => "q-x",
    });
    await askOrThrow(service).done;
    expect(store.listRecent(1)[0]).toEqual(
      expect.objectContaining({ id: "q-x", status: "failed", failure: "runner_failed" }),
    );
    expect(runner.calls()).toBe(0);
  });
});

describe("log（NFR3、AC10）", () => {
  it("只記問題編號、狀態、失敗類別與耗時，不含問題、回答與提示詞", async () => {
    const answer = "秘密回答內容";
    const runner = createFakeAnalysisRunner({ answer });
    const service = createService(runner);
    await askOrThrow(service).done;

    expect(logger.events()).toEqual([
      {
        event: "agent_question_finished",
        questionId: "q-1",
        conversationId: "c-1",
        status: "done",
        failure: null,
        // now() 依序用於提問時間、開始、結束；開始到結束前進一次 250 ms。
        durationMs: 250,
      },
    ]);
    const serialized = JSON.stringify(logger.entries) + logger.events().map(formatLogEvent).join();
    expect(serialized).not.toContain(question);
    expect(serialized).not.toContain(answer);
    expect(serialized).not.toContain("資料區塊");
    expect(serialized).not.toContain(runner.prompts[0] ?? "<no prompt>");
  });

  it("失敗時記失敗類別", async () => {
    const service = createService(createFakeAnalysisRunner({ failure: "invalid_output" }));
    await askOrThrow(service).done;
    expect(logger.events()).toEqual([
      expect.objectContaining({
        event: "agent_question_finished",
        status: "failed",
        failure: "invalid_output",
      }),
    ]);
  });

  it("暫存目錄刪除失敗時另記一筆，結果不變（FR4.5）", async () => {
    const runner = createFakeAnalysisRunner("manual");
    const service = createService(runner);
    const result = askOrThrow(service);
    runner.release({ ok: true, value: "回答", cleanupFailed: true });
    await result.done;
    expect(store.listRecent(1)[0]?.status).toBe("done");
    expect(logger.entries).toContainEqual({
      level: "error",
      event: { event: "agent_workspace_cleanup_failed", questionId: "q-1" },
    });
  });
});

describe("多輪對話（261217-agent-chat FR4.2、FR4.4、FR5.1、FR8.5、NFR2、NFR3；Issue #49 AC4、AC5、AC8）", () => {
  const first = "哪個系統的 P1 最多？";
  const firstAnswer = "付款系統有 3 筆 P1。";
  const second = "那排程主機呢？";

  it("沒帶 conversationId 時建立新對話，回傳問題與對話編號", async () => {
    const service = createService(createFakeAnalysisRunner());
    const result = askOrThrow(service);
    expect(result).toEqual(expect.objectContaining({ id: "q-1", conversationId: "c-1" }));
    await result.done;
    expect(store.getConversation("c-1")?.questionIds).toEqual(["q-1"]);
    expect(store.get("q-1")?.conversationId).toBe("c-1");
  });

  it("第二題的提示詞包含第一題的問答；失敗的輪次不包含", async () => {
    const runner = createFakeAnalysisRunner({ answer: firstAnswer });
    const service = createService(runner);
    const { conversationId } = askOrThrow(service, first);
    await service.whenIdle();

    runner.setBehavior({ failure: "runner_failed" });
    await askOrThrow(service, "這題會失敗的問題", conversationId).done;

    runner.setBehavior({ answer: "排程主機有 2 筆。" });
    const third = askOrThrow(service, second, conversationId);
    expect(third.conversationId).toBe(conversationId);
    await third.done;

    const prompt = runner.prompts[2] ?? "";
    expect(prompt).toContain("# 先前對話紀錄");
    expect(prompt).toContain(first);
    expect(prompt).toContain(firstAnswer);
    expect(prompt).not.toContain("這題會失敗的問題");
    expect(prompt).toContain(`# 使用者問題\n${second}`);
    // 第一題沒有歷史。
    expect(runner.prompts[0]).not.toContain("# 先前對話紀錄");
  });

  it("另一個對話的提示詞不含前一個對話的內容（FR4.4、FR5.1）", async () => {
    const runner = createFakeAnalysisRunner({ answer: firstAnswer });
    const service = createService(runner);
    await askOrThrow(service, first).done;

    const other = askOrThrow(service, second);
    expect(other.conversationId).toBe("c-2");
    await other.done;
    expect(runner.prompts[1]).not.toContain(first);
    expect(runner.prompts[1]).not.toContain(firstAnswer);
    expect(runner.prompts[1]).not.toContain("# 先前對話紀錄");
  });

  it("找不到的 conversationId 會建立新對話", async () => {
    const service = createService(createFakeAnalysisRunner());
    const result = askOrThrow(service, question, "c-404");
    expect(result.conversationId).toBe("c-1");
    await result.done;
    expect(store.getConversation("c-404")).toBeUndefined();
    expect(store.getConversation("c-1")?.questionIds).toEqual(["q-1"]);
  });

  it("對話已有上限輪數時回 conversation_full，不呼叫 runner、不建立紀錄", async () => {
    const runner = createFakeAnalysisRunner();
    const service = createService(runner, undefined, 2);
    const { conversationId } = askOrThrow(service);
    await service.whenIdle();
    await askOrThrow(service, "第二題", conversationId).done;

    expect(service.ask("第三題", conversationId)).toEqual({
      ok: false,
      reason: "conversation_full",
    });
    expect(runner.calls()).toBe(2);
    expect(store.listConversation(conversationId)).toHaveLength(2);
    // 開新對話仍可以問。
    expect(service.ask("第三題").ok).toBe(true);
    await service.whenIdle();
  });

  it("預設每個對話最多 50 輪", () => {
    expect(MAX_CONVERSATION_TURNS).toBe(50);
  });

  it("分析中帶同一個對話再送出回 busy，runner 只被呼叫一次", async () => {
    const runner = createFakeAnalysisRunner("manual");
    const service = createService(runner);
    const firstAsk = askOrThrow(service);
    expect(service.ask("追問", firstAsk.conversationId)).toEqual({ ok: false, reason: "busy" });
    expect(runner.calls()).toBe(1);
    expect(store.listConversation(firstAsk.conversationId)).toHaveLength(1);
    runner.release({ ok: true, value: "回答" });
    await firstAsk.done;
  });

  it("log 含 conversationId，不含問題與前幾輪的文字（NFR2）", async () => {
    const runner = createFakeAnalysisRunner({ answer: firstAnswer });
    const service = createService(runner);
    const { conversationId } = askOrThrow(service, first);
    await service.whenIdle();
    await askOrThrow(service, second, conversationId).done;

    expect(logger.events()).toEqual([
      expect.objectContaining({ questionId: "q-1", conversationId: "c-1" }),
      expect.objectContaining({ questionId: "q-2", conversationId: "c-1" }),
    ]);
    const serialized = JSON.stringify(logger.entries) + logger.events().map(formatLogEvent).join();
    for (const text of [first, firstAnswer, second, "先前對話紀錄"]) {
      expect(serialized).not.toContain(text);
    }
  });
});
