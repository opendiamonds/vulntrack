/**
 * 問答紀錄的記憶體 store（261217-analysis-agent：FR6.1、FR6.4；
 * 261217-agent-chat：FR4.1、FR5.2、FR8.2、FR8.3、NFR3；Issue #49 AC4、AC5）。
 */
import { beforeEach, describe, expect, it } from "vitest";
import {
  createMemoryAgentQuestionStore,
  MAX_CONVERSATIONS,
} from "../../src/analysisAgent/memoryStore";
import type { AgentQuestionStore } from "../../src/analysisAgent/ports";

let store: AgentQuestionStore;

beforeEach(() => {
  store = createMemoryAgentQuestionStore();
});

function at(minute: number): Date {
  return new Date(2026, 11, 17, 9, minute);
}

describe("MemoryAgentQuestionStore（FR6.1、FR6.4）", () => {
  it("新的在前，listRecent 依上限截取，回傳複本", () => {
    store.createConversation({ id: "c-1", createdAt: at(0) });
    for (let i = 1; i <= 3; i++) {
      store.create({ id: `q-${i}`, conversationId: "c-1", askedAt: at(i), question: `問題 ${i}` });
      store.finish(`q-${i}`, `回答 ${i}`);
    }
    const recent = store.listRecent(2);
    expect(recent.map((item) => item.id)).toEqual(["q-3", "q-2"]);
    const [newest] = recent;
    if (newest !== undefined) newest.answer = "被改掉";
    expect(store.listRecent(1)[0]?.answer).toBe("回答 3");
  });

  it("已結束的紀錄不會再被改；hasRunning 反映是否有分析中", () => {
    store.createConversation({ id: "c-1", createdAt: at(0) });
    store.create({ id: "q-1", conversationId: "c-1", askedAt: at(1), question: "問題" });
    expect(store.hasRunning()).toBe(true);
    store.fail("q-1", "timeout");
    store.finish("q-1", "晚到的回答");
    expect(store.hasRunning()).toBe(false);
    expect(store.listRecent(1)[0]).toEqual(
      expect.objectContaining({ status: "failed", failure: "timeout", answer: null }),
    );
  });
});

describe("依編號讀取與對話（agent-chat FR4.1、FR8.2、FR8.3）", () => {
  it("get 回傳該則問答的複本；找不到為 undefined", () => {
    store.createConversation({ id: "c-1", createdAt: at(0) });
    store.create({ id: "q-1", conversationId: "c-1", askedAt: at(1), question: "問題" });
    const found = store.get("q-1");
    expect(found).toEqual(
      expect.objectContaining({ id: "q-1", conversationId: "c-1", status: "running" }),
    );
    if (found !== undefined) found.question = "被改掉";
    expect(store.get("q-1")?.question).toBe("問題");
    expect(store.get("q-404")).toBeUndefined();
  });

  it("getConversation 記錄建立時間、最後使用時間與問題編號；找不到為 undefined", () => {
    store.createConversation({ id: "c-1", createdAt: at(0) });
    expect(store.getConversation("c-1")).toEqual({
      id: "c-1",
      createdAt: at(0),
      lastUsedAt: at(0),
      questionIds: [],
    });
    store.create({ id: "q-1", conversationId: "c-1", askedAt: at(5), question: "問題" });
    expect(store.getConversation("c-1")).toEqual(
      expect.objectContaining({ lastUsedAt: at(5), questionIds: ["q-1"] }),
    );
    expect(store.getConversation("c-404")).toBeUndefined();
  });

  it("listConversation 依送出順序列出，不混入其他對話；找不到對話時為空陣列", () => {
    store.createConversation({ id: "c-1", createdAt: at(0) });
    store.createConversation({ id: "c-2", createdAt: at(0) });
    store.create({ id: "q-1", conversationId: "c-1", askedAt: at(1), question: "一" });
    store.create({ id: "q-2", conversationId: "c-2", askedAt: at(2), question: "別的對話" });
    store.create({ id: "q-3", conversationId: "c-1", askedAt: at(3), question: "二" });
    expect(store.listConversation("c-1").map((item) => item.id)).toEqual(["q-1", "q-3"]);
    expect(store.listConversation("c-2").map((item) => item.id)).toEqual(["q-2"]);
    expect(store.listConversation("c-404")).toEqual([]);
  });

  it("對話不存在時 create 視為程式錯誤", () => {
    expect(() =>
      store.create({ id: "q-1", conversationId: "c-404", askedAt: at(1), question: "問題" }),
    ).toThrow();
  });
});

describe("對話上限（agent-chat NFR3）", () => {
  it("預設上限為 100 個對話", () => {
    expect(MAX_CONVERSATIONS).toBe(100);
  });

  it("超過上限時淘汰最久沒用的對話及其問答", () => {
    store = createMemoryAgentQuestionStore({ maxConversations: 2 });
    store.createConversation({ id: "c-1", createdAt: at(0) });
    store.createConversation({ id: "c-2", createdAt: at(1) });
    store.create({ id: "q-1", conversationId: "c-1", askedAt: at(2), question: "一" });
    store.finish("q-1", "回答");
    // c-1 剛用過，c-2 最久沒用。
    store.createConversation({ id: "c-3", createdAt: at(3) });
    expect(store.getConversation("c-2")).toBeUndefined();
    expect(store.getConversation("c-1")).toBeDefined();
    expect(store.getConversation("c-3")).toBeDefined();
    expect(store.get("q-1")).toBeDefined();

    store.createConversation({ id: "c-4", createdAt: at(4) });
    expect(store.getConversation("c-1")).toBeUndefined();
    expect(store.get("q-1")).toBeUndefined();
    expect(store.listRecent(10)).toEqual([]);
  });

  it("有「分析中」問題的對話不淘汰，改淘汰下一個最久沒用的", () => {
    store = createMemoryAgentQuestionStore({ maxConversations: 2 });
    store.createConversation({ id: "c-1", createdAt: at(0) });
    store.create({ id: "q-1", conversationId: "c-1", askedAt: at(1), question: "分析中" });
    store.createConversation({ id: "c-2", createdAt: at(2) });
    store.createConversation({ id: "c-3", createdAt: at(3) });
    expect(store.getConversation("c-1")).toBeDefined();
    expect(store.get("q-1")?.status).toBe("running");
    expect(store.getConversation("c-2")).toBeUndefined();
    expect(store.getConversation("c-3")).toBeDefined();
  });
});
