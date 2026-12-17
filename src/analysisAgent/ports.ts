/**
 * 漏洞分析代理的外部依賴介面（port）（261217-analysis-agent：FR4.1、FR4.5、FR6.4、NFR4）。
 * 261217-agent-chat（Issue #49 AC3～AC5）：store 新增依編號讀取與對話（FR4.1、FR5.2、FR8.2、FR8.3）。
 * 真實作放在 claudeCodeRunner.ts 與 memoryStore.ts；測試換成假的實作，不執行真正的 claude。
 */
import type { Result } from "../contracts/result";
import type { AgentConversation, AgentFailureKind, AgentQuestion } from "./types";

/**
 * runner 的結果。cleanupFailed 表示暫存目錄刪除失敗：不改變結果本身，
 * 由問答服務寫進 log（FR4.5），不靜默吞掉。
 */
export type AgentRunResult = Result<string, AgentFailureKind> & { cleanupFailed?: true };

/** 以本機代理回答一個提示詞（FR4.1）。逾時時呼叫端以 signal 中止。 */
export interface AnalysisAgentRunner {
  ask(prompt: string, signal: AbortSignal): Promise<AgentRunResult>;
}

export interface NewAgentQuestion {
  id: string;
  /** 必須是已用 createConversation 建立的對話。 */
  conversationId: string;
  askedAt: Date;
  question: string;
}

export interface NewAgentConversation {
  id: string;
  createdAt: Date;
}

/** 問答紀錄（FR6.4）：以介面注入，正式執行用記憶體 store。回傳的都是複本。 */
export interface AgentQuestionStore {
  /** 建立一則「分析中」的紀錄，並加到對話的最後（agent-chat FR4.1）。 */
  create(input: NewAgentQuestion): AgentQuestion;
  /** 「分析中」→「完成」；找不到或已結束時不變。 */
  finish(id: string, answer: string): void;
  /** 「分析中」→「失敗」；找不到或已結束時不變。 */
  fail(id: string, failure: AgentFailureKind): void;
  /** 最近的 limit 則，新的在前（FR6.1）。 */
  listRecent(limit: number): AgentQuestion[];
  /** 是否有「分析中」的紀錄（FR2.5）。 */
  hasRunning(): boolean;
  /** 依編號讀取一則問答；找不到為 undefined（agent-chat FR8.2）。 */
  get(id: string): AgentQuestion | undefined;
  /** 建立一個空的對話（agent-chat FR4.1、FR5.1）。 */
  createConversation(input: NewAgentConversation): void;
  /** 依編號讀取對話；找不到（或已被淘汰）為 undefined（agent-chat FR7.3、FR8.3）。 */
  getConversation(id: string): AgentConversation | undefined;
  /** 對話中的問答，依送出順序；找不到對話時為空陣列（agent-chat FR4.1）。 */
  listConversation(conversationId: string): readonly AgentQuestion[];
}
