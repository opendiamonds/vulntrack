/**
 * 問答服務（261217-analysis-agent：FR2.2、FR2.5、FR5.1～FR5.3、FR6.4、NFR3；Issue #20 AC2、AC5、AC6、AC10）。
 * 比照 scanService：先建立「分析中」紀錄並立即回應，在背景取快照 → 組提示詞 → 呼叫 runner，
 * 結束時一定解除執行中的狀態。同一時間只分析一則；逾時以 AbortController 中止。
 * 任何失敗只記成「失敗」與類別，不拋到 HTTP 層。log 只記問題編號、狀態、失敗類別與耗時。
 */
import { randomUUID } from "node:crypto";
import type { Logger } from "../contracts/logger";
import type { VulnRegistry } from "../contracts/registry";
import { fail, type Result } from "../contracts/result";
import type { Clock } from "../contracts/settings";
import type { AgentRunResult, AgentQuestionStore, AnalysisAgentRunner } from "./ports";
import { buildPrompt, buildSnapshot } from "./prompt";
import type { AgentFailureKind } from "./types";

/** 逾時預設 180 秒（FR5.2）。 */
export const AGENT_TIMEOUT_MS = 180_000;

export interface AnalysisAgentServiceOptions {
  runner: AnalysisAgentRunner;
  store: AgentQuestionStore;
  registry: VulnRegistry;
  clock: Clock;
  logger: Logger;
  now?: () => Date;
  newId?: () => string;
  timeoutMs?: number;
}

export type AskResult =
  { ok: true; id: string; done: Promise<void> } | { ok: false; reason: "busy" };

export interface AnalysisAgentService {
  /** question 已由路由驗證（去掉前後空白、1～500 字）。 */
  ask(question: string): AskResult;
  /** 目前背景分析結束時 resolve；沒有在跑的就立即 resolve。不會 reject（測試用）。 */
  whenIdle(): Promise<void>;
}

/** 逾時時以 timeout 結束；runner 之後才回來的結果不採用。 */
function raceWithAbort(run: Promise<AgentRunResult>, signal: AbortSignal): Promise<AgentRunResult> {
  return new Promise((resolve) => {
    const onAbort = () => resolve(fail("timeout"));
    if (signal.aborted) onAbort();
    else signal.addEventListener("abort", onAbort, { once: true });
    run.then(
      (result) => resolve(signal.aborted ? fail("timeout") : result),
      () => resolve(fail(signal.aborted ? "timeout" : "runner_failed")),
    );
  });
}

export function createAnalysisAgentService({
  runner,
  store,
  registry,
  clock,
  logger,
  now = () => new Date(),
  newId = randomUUID,
  timeoutMs = AGENT_TIMEOUT_MS,
}: AnalysisAgentServiceOptions): AnalysisAgentService {
  let current: Promise<void> | null = null;

  const askRunner = async (question: string, signal: AbortSignal): Promise<AgentRunResult> => {
    const today = clock.today();
    const snapshot = buildSnapshot(registry.list({ untriaged: false }, 1, today).items, today);
    return raceWithAbort(runner.ask(buildPrompt(question, snapshot), signal), signal);
  };

  const run = async (id: string, question: string): Promise<void> => {
    const startedAt = now().getTime();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let result: Result<string, AgentFailureKind>;
    try {
      const outcome = await askRunner(question, controller.signal);
      if (outcome.cleanupFailed === true) {
        logger.error({ event: "agent_workspace_cleanup_failed", questionId: id });
      }
      result = outcome;
    } catch {
      // 取快照或組提示詞時的程式錯誤：記成執行失敗，不讓背景工作中止程式（FR5.3）。
      result = fail("runner_failed");
    } finally {
      clearTimeout(timer);
    }
    if (result.ok) store.finish(id, result.value);
    else store.fail(id, result.reason);
    logger.info({
      event: "agent_question_finished",
      questionId: id,
      status: result.ok ? "done" : "failed",
      failure: result.ok ? null : result.reason,
      durationMs: Math.max(now().getTime() - startedAt, 0),
    });
  };

  return {
    ask(question) {
      if (current !== null || store.hasRunning()) return { ok: false, reason: "busy" };
      const id = newId();
      store.create({ id, askedAt: now(), question });
      const done = run(id, question)
        .catch(() => {
          // run 內已處理所有預期中的失敗；這裡只防 store 或 logger 本身丟錯，避免未處理的 rejection。
          try {
            store.fail(id, "runner_failed");
          } catch {
            // 刻意忽略：store 本身壞掉時已無處可記，done 仍須 resolve。
          }
        })
        .finally(() => {
          current = null;
        });
      current = done;
      return { ok: true, id, done };
    },
    whenIdle() {
      return current ?? Promise.resolve();
    },
  };
}
