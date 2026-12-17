/**
 * 問答服務與記憶體 store（261217-analysis-agent：FR2.2、FR2.5、FR5.1～FR5.3、FR6.4、NFR3；
 * Issue #20 AC5、AC6、AC10）。一律用假 runner，不執行真正的 claude。
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createMemoryAgentQuestionStore } from "../../src/analysisAgent/memoryStore";
import type { AgentQuestionStore } from "../../src/analysisAgent/ports";
import { AGENT_TIMEOUT_MS, createAnalysisAgentService } from "../../src/analysisAgent/service";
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

function createService(runner: FakeAnalysisRunner, timeoutMs?: number) {
  let counter = 0;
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
    ...(timeoutMs !== undefined && { timeoutMs }),
  });
}

function askOrThrow(service: ReturnType<typeof createService>, text = question) {
  const result = service.ask(text);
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

describe("MemoryAgentQuestionStore（FR6.1、FR6.4）", () => {
  it("新的在前，listRecent 依上限截取，回傳複本", () => {
    for (let i = 1; i <= 3; i++) {
      store.create({ id: `q-${i}`, askedAt: new Date(2026, 11, 17, 9, i), question: `問題 ${i}` });
      store.finish(`q-${i}`, `回答 ${i}`);
    }
    const recent = store.listRecent(2);
    expect(recent.map((item) => item.id)).toEqual(["q-3", "q-2"]);
    const [newest] = recent;
    if (newest !== undefined) newest.answer = "被改掉";
    expect(store.listRecent(1)[0]?.answer).toBe("回答 3");
  });

  it("已結束的紀錄不會再被改；hasRunning 反映是否有分析中", () => {
    store.create({ id: "q-1", askedAt: new Date(), question: "問題" });
    expect(store.hasRunning()).toBe(true);
    store.fail("q-1", "timeout");
    store.finish("q-1", "晚到的回答");
    expect(store.hasRunning()).toBe(false);
    expect(store.listRecent(1)[0]).toEqual(
      expect.objectContaining({ status: "failed", failure: "timeout", answer: null }),
    );
  });
});
