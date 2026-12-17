/**
 * 問答紀錄的記憶體 store（261217-analysis-agent：FR6.1、FR6.4）。
 * 261217-agent-chat（Issue #49 AC4、AC5）：以 Map 保存問答與對話（FR4.1、FR5.2）；
 * 對話最多 100 個，超過時淘汰最久沒用、且沒有「分析中」問題的對話及其問答（NFR3）。
 * 重新啟動後消失。回傳的都是複本，呼叫端改了也不影響 store。
 */
import type { AgentQuestionStore } from "./ports";
import type { AgentConversation, AgentQuestion } from "./types";

/** 記憶體中最多保留的對話數（agent-chat NFR3）。 */
export const MAX_CONVERSATIONS = 100;

export interface MemoryAgentQuestionStoreOptions {
  maxConversations?: number;
}

function copyQuestion(item: AgentQuestion): AgentQuestion {
  return { ...item };
}

function copyConversation(item: AgentConversation): AgentConversation {
  return { ...item, questionIds: [...item.questionIds] };
}

export function createMemoryAgentQuestionStore({
  maxConversations = MAX_CONVERSATIONS,
}: MemoryAgentQuestionStoreOptions = {}): AgentQuestionStore {
  /** Map 保留插入順序：先送出的在前。 */
  const questions = new Map<string, AgentQuestion>();
  const conversations = new Map<string, AgentConversation>();

  const findRunning = (id: string) => {
    const record = questions.get(id);
    return record?.status === "running" ? record : undefined;
  };

  const hasRunningQuestion = (conversation: AgentConversation) =>
    conversation.questionIds.some((id) => questions.get(id)?.status === "running");

  /** 超過上限時，淘汰 lastUsedAt 最舊、且沒有分析中問題的對話（NFR3）。 */
  const evictIfNeeded = () => {
    while (conversations.size > maxConversations) {
      let oldest: AgentConversation | undefined;
      for (const conversation of conversations.values()) {
        if (hasRunningQuestion(conversation)) continue;
        if (oldest === undefined || conversation.lastUsedAt < oldest.lastUsedAt) {
          oldest = conversation;
        }
      }
      // 每個對話都有分析中的問題（實務上不會發生，忙碌鎖只允許一則）：暫時超過上限。
      if (oldest === undefined) return;
      for (const id of oldest.questionIds) questions.delete(id);
      conversations.delete(oldest.id);
    }
  };

  return {
    create({ id, conversationId, askedAt, question }) {
      const conversation = conversations.get(conversationId);
      if (conversation === undefined) {
        // 呼叫端（service）一定先建立對話；走到這裡是程式錯誤。
        throw new Error("conversation_not_found");
      }
      const record: AgentQuestion = {
        id,
        conversationId,
        askedAt,
        question,
        status: "running",
        answer: null,
        failure: null,
      };
      questions.set(id, record);
      conversation.questionIds.push(id);
      conversation.lastUsedAt = askedAt;
      return copyQuestion(record);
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
      return [...questions.values()].reverse().slice(0, Math.max(limit, 0)).map(copyQuestion);
    },
    hasRunning() {
      for (const item of questions.values()) if (item.status === "running") return true;
      return false;
    },
    get(id) {
      const record = questions.get(id);
      return record === undefined ? undefined : copyQuestion(record);
    },
    createConversation({ id, createdAt }) {
      conversations.set(id, { id, createdAt, lastUsedAt: createdAt, questionIds: [] });
      evictIfNeeded();
    },
    getConversation(id) {
      const conversation = conversations.get(id);
      return conversation === undefined ? undefined : copyConversation(conversation);
    },
    listConversation(conversationId) {
      const conversation = conversations.get(conversationId);
      if (conversation === undefined) return [];
      return conversation.questionIds.flatMap((id) => {
        const record = questions.get(id);
        return record === undefined ? [] : [copyQuestion(record)];
      });
    },
  };
}
