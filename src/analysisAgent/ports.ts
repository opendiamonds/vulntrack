/**
 * 漏洞分析代理的外部依賴介面（port）（261217-analysis-agent：FR4.1、FR4.5、FR6.4、NFR4）。
 * 真實作放在 claudeCodeRunner.ts 與 memoryStore.ts；測試換成假的實作，不執行真正的 claude。
 */
import type { Result } from "../contracts/result";
import type { AgentFailureKind, AgentQuestion } from "./types";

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
  askedAt: Date;
  question: string;
}

/** 問答紀錄（FR6.4）：以介面注入，正式執行用記憶體 store。 */
export interface AgentQuestionStore {
  /** 建立一則「分析中」的紀錄。 */
  create(input: NewAgentQuestion): AgentQuestion;
  /** 「分析中」→「完成」；找不到或已結束時不變。 */
  finish(id: string, answer: string): void;
  /** 「分析中」→「失敗」；找不到或已結束時不變。 */
  fail(id: string, failure: AgentFailureKind): void;
  /** 最近的 limit 則，新的在前（FR6.1）。 */
  listRecent(limit: number): AgentQuestion[];
  /** 是否有「分析中」的紀錄（FR2.5）。 */
  hasRunning(): boolean;
}
