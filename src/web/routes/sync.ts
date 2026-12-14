/**
 * POST /sync（W3、BR6.1、BR6.6、C15）。沒有 GET /sync。
 * 預期中的失敗一律 303 重導並帶 notice 代碼，不回 500（BR7.3）；網址只由 notices.ts 組出。
 */
import type { Hono } from "hono";
import type { AppDeps } from "../../contracts/app";
import { buildNoticeUrl } from "../../contracts/notices";
import type { Result } from "../../contracts/result";
import type { SyncFailureReason, SyncSummary } from "../../contracts/sync";

export function syncRedirectUrl(result: Result<SyncSummary, SyncFailureReason>): string {
  if (result.ok) {
    return buildNoticeUrl({
      notice: "sync",
      added: result.value.added,
      fixed: result.value.fixed,
      securityAgentAccountUnset: result.value.securityAgentAccountUnset,
    });
  }
  switch (result.reason) {
    case "github_not_configured":
      return buildNoticeUrl({ notice: "no_token" });
    case "sync_busy":
      // U1 沒有同步鎖，不會回 sync_busy；它的 notice 代碼由 U10 加入 notices.ts。
      return "/";
    default:
      return buildNoticeUrl({ notice: "sync_error", reason: result.reason });
  }
}

export function register(app: Hono, deps: AppDeps): void {
  app.post("/sync", async (c) => {
    const result = await deps.sync.run(deps.clock.today());
    return c.redirect(syncRedirectUrl(result), 303);
  });
}
