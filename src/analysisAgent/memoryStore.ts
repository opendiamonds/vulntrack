/**
 * 問答紀錄的記憶體 store（261217-analysis-agent：FR6.1、FR6.4）。
 * 重新啟動後消失；最近的排在最前面。回傳的是複本，呼叫端改了也不影響 store。
 */
import type { AgentQuestionStore } from "./ports";
import type { AgentQuestion } from "./types";

export function createMemoryAgentQuestionStore(): AgentQuestionStore {
  /** 新的在前。 */
  const items: AgentQuestion[] = [];

  const findRunning = (id: string) =>
    items.find((item) => item.id === id && item.status === "running");

  return {
    create({ id, askedAt, question }) {
      const record: AgentQuestion = {
        id,
        askedAt,
        question,
        status: "running",
        answer: null,
        failure: null,
      };
      items.unshift(record);
      return { ...record };
    },
    finish(id, answer) {
      const record = findRunning(id);
      if (record === undefined) return;
      record.status = "done";
      record.answer = answer;
    },
    fail(id, failure) {
      const record = findRunning(id);
      if (record === undefined) return;
      record.status = "failed";
      record.failure = failure;
    },
    listRecent(limit) {
      return items.slice(0, Math.max(limit, 0)).map((item) => ({ ...item }));
    },
    hasRunning() {
      return items.some((item) => item.status === "running");
    },
  };
}
