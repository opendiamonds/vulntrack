/**
 * 假的漏洞分析 runner（261217-analysis-agent NFR4）：不執行真正的 claude。
 * 行為可以設定成立即回答、回報指定的失敗、永不結束（測逾時），或由測試手動放行；
 * 記錄收到的提示詞與呼叫次數。
 */
import type { AgentRunResult, AnalysisAgentRunner } from "../../src/analysisAgent/ports";
import type { AgentFailureKind } from "../../src/analysisAgent/types";

export type FakeRunnerBehavior =
  | { answer: string }
  | { failure: AgentFailureKind }
  /** 永不結束，也不理會 signal（測服務端的逾時）。 */
  | "hang"
  /** 等測試呼叫 release(...) 才結束。 */
  | "manual";

export interface FakeAnalysisRunner extends AnalysisAgentRunner {
  prompts: string[];
  calls(): number;
  setBehavior(behavior: FakeRunnerBehavior): void;
  /** 放行所有等待中的呼叫（manual 模式）。 */
  release(result: AgentRunResult): void;
}

export function createFakeAnalysisRunner(
  initial: FakeRunnerBehavior = { answer: "測試回答" },
): FakeAnalysisRunner {
  let behavior = initial;
  const prompts: string[] = [];
  let waiting: ((result: AgentRunResult) => void)[] = [];
  return {
    prompts,
    calls: () => prompts.length,
    setBehavior: (next) => {
      behavior = next;
    },
    release: (result) => {
      const pending = waiting;
      waiting = [];
      for (const resolve of pending) resolve(result);
    },
    ask(prompt) {
      prompts.push(prompt);
      if (behavior === "hang") return new Promise(() => undefined);
      if (behavior === "manual") {
        return new Promise((resolve) => {
          waiting.push(resolve);
        });
      }
      if ("answer" in behavior) return Promise.resolve({ ok: true, value: behavior.answer });
      return Promise.resolve({ ok: false, reason: behavior.failure });
    },
  };
}
