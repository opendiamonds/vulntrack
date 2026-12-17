/**
 * 問答服務（261217-analysis-agent：FR2.2、FR2.5、FR5.1～FR5.3、FR6.4、NFR3；Issue #20 AC2、AC5、AC6、AC10）。
 * 比照 scanService：先建立「分析中」紀錄並立即回應，在背景取快照 → 組提示詞 → 呼叫 runner，
 * 結束時一定解除執行中的狀態。同一時間只分析一則；逾時以 AbortController 中止。
 * 任何失敗只記成「失敗」與類別，不拋到 HTTP 層。log 只記問題編號、對話編號、狀態、失敗類別與耗時。
 * 261217-agent-chat（Issue #49 AC4、AC5、AC8）：每則問題屬於一個對話（FR4.1）；提示詞帶同一個對話
 * 已完成的前幾輪（FR4.2、FR4.4、FR5.1）；每個對話最多 50 輪（NFR3）；log 加上對話編號（NFR2）。
 */
import { randomUUID } from "node:crypto";
import type { Logger } from "../contracts/logger";
import type { VulnRegistry } from "../contracts/registry";
import { fail, type Result } from "../contracts/result";
import type { Clock } from "../contracts/settings";
import type { AgentRunResult, AgentQuestionStore, AnalysisAgentRunner } from "./ports";
import { buildPrompt, buildSnapshot, type ConversationTurn } from "./prompt";
import type { AgentFailureKind } from "./types";

/** 逾時預設 180 秒（FR5.2）。 */
export const AGENT_TIMEOUT_MS = 180_000;

/** 每個對話最多的輪數（agent-chat NFR3）。 */
export const MAX_CONVERSATION_TURNS = 50;

export interface AnalysisAgentServiceOptions {
  runner: AnalysisAgentRunner;
  store: AgentQuestionStore;
  registry: VulnRegistry;
  clock: Clock;
  logger: Logger;
  now?: () => Date;
  newId?: () => string;
  /** 對話編號；預設與 newId 相同（agent-chat NFR4）。 */
  newConversationId?: () => string;
  timeoutMs?: number;
  /** 每個對話最多的輪數；預設 MAX_CONVERSATION_TURNS。 */
  maxTurns?: number;
}

export type AskFailureReason = "busy" | "conversation_full";

export type AskResult =
  | { ok: true; id: string; conversationId: string; done: Promise<void> }
  | { ok: false; reason: AskFailureReason };

export interface AnalysisAgentService {
  /**
   * question 已由路由驗證（去掉前後空白、1～500 字）。
   * conversationId 沒帶或找不到時建立新對話（agent-chat FR4.1、FR7.2、FR7.3）。
   */
  ask(question: string, conversationId?: string): AskResult;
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

/** 同一個對話中、這一題之前已完成的問答（agent-chat FR4.2：失敗或分析中的輪次不放）。 */
function historyBefore(
  store: AgentQuestionStore,
  conversationId: string,
  questionId: string,
): ConversationTurn[] {
  const items = store.listConversation(conversationId);
  const index = items.findIndex((item) => item.id === questionId);
  return items
    .slice(0, index === -1 ? items.length : index)
    .flatMap((item) =>
      item.status === "done" && item.answer !== null
        ? [{ question: item.question, answer: item.answer }]
        : [],
    );
}

interface RunInput {
  id: string;
  conversationId: string;
  question: string;
}

export function createAnalysisAgentService({
  runner,
  store,
  registry,
  clock,
  logger,
  now = () => new Date(),
  newId = randomUUID,
  newConversationId = newId,
  timeoutMs = AGENT_TIMEOUT_MS,
  maxTurns = MAX_CONVERSATION_TURNS,
}: AnalysisAgentServiceOptions): AnalysisAgentService {
  let current: Promise<void> | null = null;

  const askRunner = async (input: RunInput, signal: AbortSignal): Promise<AgentRunResult> => {
    const today = clock.today();
    const snapshot = buildSnapshot(registry.list({ untriaged: false }, 1, today).items, today);
    const history = historyBefore(store, input.conversationId, input.id);
    return raceWithAbort(
      runner.ask(buildPrompt(input.question, snapshot, history), signal),
      signal,
    );
  };

  const run = async (input: RunInput): Promise<void> => {
    const { id, conversationId } = input;
    const startedAt = now().getTime();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let result: Result<string, AgentFailureKind>;
    try {
      const outcome = await askRunner(input, controller.signal);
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
      conversationId,
      status: result.ok ? "done" : "failed",
      failure: result.ok ? null : result.reason,
      durationMs: Math.max(now().getTime() - startedAt, 0),
    });
  };

  /** 找到既有對話並檢查輪數；找不到時建立新對話。 */
  const resolveConversation = (
    requested: string | undefined,
    askedAt: Date,
  ): Result<string, "conversation_full"> => {
    const existing = requested === undefined ? undefined : store.getConversation(requested);
    if (existing !== undefined) {
      return existing.questionIds.length >= maxTurns
        ? fail("conversation_full")
        : { ok: true, value: existing.id };
    }
    const id = newConversationId();
    store.createConversation({ id, createdAt: askedAt });
    return { ok: true, value: id };
  };

  return {
    ask(question, requestedConversationId) {
      if (current !== null || store.hasRunning()) return { ok: false, reason: "busy" };
      const askedAt = now();
      const conversation = resolveConversation(requestedConversationId, askedAt);
      if (!conversation.ok) return { ok: false, reason: conversation.reason };
      const conversationId = conversation.value;
      const id = newId();
      store.create({ id, conversationId, askedAt, question });
      const done = run({ id, conversationId, question })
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
      return { ok: true, id, conversationId, done };
    },
    whenIdle() {
      return current ?? Promise.resolve();
    },
  };
}
