/**
 * 組裝「漏洞分析代理」頁的依賴（261217-analysis-agent：FR1.1、FR6.4、NFR5）。
 * src/server.ts 與 test/helpers/createTestApp.ts 共用；結果放進 AppDeps.analysisAgent。
 */
import type { Logger } from "../../contracts/logger";
import type { VulnRegistry } from "../../contracts/registry";
import type { AppSettings, Clock } from "../../contracts/settings";
import { createMemoryAgentQuestionStore } from "../memoryStore";
import type { AgentQuestionStore, AnalysisAgentRunner } from "../ports";
import { createAnalysisAgentService, type AnalysisAgentService } from "../service";

export interface AnalysisAgentWebDeps {
  /** settings.analysisAgentEnabled() 的值；關閉時路由不呼叫 service。 */
  enabled: boolean;
  service: AnalysisAgentService;
  store: AgentQuestionStore;
}

export interface AnalysisAgentWebOptions {
  settings: AppSettings;
  runner: AnalysisAgentRunner;
  registry: VulnRegistry;
  clock: Clock;
  logger: Logger;
  store?: AgentQuestionStore;
  now?: () => Date;
  newId?: () => string;
  timeoutMs?: number;
}

export function createAnalysisAgentWeb(options: AnalysisAgentWebOptions): AnalysisAgentWebDeps {
  const store = options.store ?? createMemoryAgentQuestionStore();
  const service = createAnalysisAgentService({
    runner: options.runner,
    store,
    registry: options.registry,
    clock: options.clock,
    logger: options.logger,
    ...(options.now !== undefined && { now: options.now }),
    ...(options.newId !== undefined && { newId: options.newId }),
    ...(options.timeoutMs !== undefined && { timeoutMs: options.timeoutMs }),
  });
  return { enabled: options.settings.analysisAgentEnabled(), service, store };
}
