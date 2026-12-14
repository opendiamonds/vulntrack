/**
 * 骨架同步（GitHubSync 的 U1 版本，C10、BR6.2～BR6.5）。
 * 先完成所有讀取（設定、Dependabot 警示），最後才做唯一一次寫入；讀取失敗時不寫入任何資料。
 * U10 以正式實作取代並刪除本檔；securityAgentAccountUnset 仍依 AppSettings 判斷。
 */
import { severities, type Severity } from "../contracts/domain";
import type { DependabotAlert, GitHubClient } from "../contracts/github";
import type { Logger } from "../contracts/logger";
import type { NewVulnerabilityInput, VulnRegistry } from "../contracts/registry";
import { fail, ok } from "../contracts/result";
import type { AppSettings } from "../contracts/settings";
import type { GitHubSync } from "../contracts/sync";
import { localDateOf } from "../dates";

export interface SkeletonSyncDeps {
  settings: AppSettings;
  githubClient: GitHubClient;
  registry: VulnRegistry;
  logger: Logger;
}

/** 匯入時標題的上限（字元數）。 */
export const importedTitleMaxLength = 200;

function truncate(text: string, maxLength: number): string {
  const characters = Array.from(text);
  return characters.length > maxLength ? characters.slice(0, maxLength).join("") : text;
}

function toSeverity(value: string): Severity | null {
  return severities.find((severity) => severity === value) ?? null;
}

/** BR6.5：Dependabot 警示 → 待分級漏洞的新增內容。 */
export function mapDependabotAlert(alert: DependabotAlert): NewVulnerabilityInput {
  return {
    title: truncate(alert.summary, importedTitleMaxLength),
    affectedSystem: `${alert.packageName}（${alert.manifestPath}）`,
    severity: toSeverity(alert.severity),
    exposure: "unknown",
    exploitAvailable: "unknown",
    discoveredOn: localDateOf(new Date(alert.createdAt)),
    source: "dependabot",
    sourceUrl: alert.url,
    sourceKey: alert.url,
  };
}

export function createSkeletonSync({
  settings,
  githubClient,
  registry,
  logger,
}: SkeletonSyncDeps): GitHubSync {
  return {
    async run(today) {
      // BR6.2：沒設定 token 或 repo 不同步，也不呼叫 GitHubClient。
      const github = settings.github();
      if (!github.ok) {
        logger.error({ event: "sync_failed", reason: "github_not_configured" });
        return fail("github_not_configured");
      }

      // BR6.3：取資料失敗就結束，不寫入。
      const alerts = await githubClient.listOpenDependabotAlerts();
      if (!alerts.ok) {
        logger.error({ event: "sync_failed", reason: alerts.reason });
        return fail(alerts.reason);
      }

      let added = 0;
      const [first] = alerts.value;
      // BR6.4：已匯入過的警示略過。
      if (first !== undefined && !registry.existsBySourceKey("dependabot", first.url)) {
        const created = registry.create(mapDependabotAlert(first), today, "sync");
        if (!created.ok) {
          // 只帶原因代碼，不帶匯入內容（BR7.4）。
          throw new Error(`骨架同步無法寫入第一則警示：${created.reason}`);
        }
        added = 1;
      }

      logger.info({ event: "synced", added, fixed: 0 });
      return ok({
        added,
        fixed: 0,
        securityAgentAccountUnset: settings.securityAgentAccount().isPlaceholder,
      });
    },
  };
}
