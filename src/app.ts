/**
 * 組裝處 createApp(deps)（C14、C15）。所有路由只從 deps 取服務，不自己建立。
 * 後續 Unit 在自己的 src/web/routes/*.tsx 匯出 register(app, deps)，在這裡加一行呼叫（NFR7.4）。
 * U3 加入詳細頁 GET /vulns/:id 與 /vulns/:id/* 萬用 404 路由（FR1.3、AC6.3.2、NFR1.12）。
 * 261217-agent-chat（Issue #49 FR10.1、FR10.3）：只有代理啟用時的 GET /agent 放寬為 script-src 'self'。
 */
import { fileURLToPath } from "node:url";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono, type Context } from "hono";
import { routePath } from "hono/route";
import { secureHeaders } from "hono/secure-headers";
import { register as registerAnalysisAgent } from "./analysisAgent/web/routes";
import type { AppDeps } from "./contracts/app";
import { register as registerScans } from "./securityAgent/web/routes";
import { renderErrorPage, renderNotFoundPage } from "./web/layout";
import { register as registerDetail } from "./web/routes/detail";
import { register as registerList } from "./web/routes/list";
import { register as registerSoc } from "./web/routes/soc";
import { register as registerSync } from "./web/routes/sync";
import { registerEdit, registerNew } from "./web/routes/vulnForm";
import { register as registerSystems } from "./web/routes/systems";
import { register as registerTrends } from "./web/routes/trends";
import { register as registerVulnNotFound } from "./web/routes/vulnNotFound";

const publicDir = fileURLToPath(new URL("../public", import.meta.url));

/**
 * 只有代理啟用時的 GET /agent 允許載入本站的外部 JS（261217-agent-chat FR10.1）；
 * 其他回應一律 script-src 'none'。'self' 仍禁止 inline script 與 eval。
 */
function scriptSrcFor(deps: AppDeps, c: Context): string {
  const isAgentChatPage = c.req.method === "GET" && c.req.path === "/agent";
  return isAgentChatPage && deps.analysisAgent.enabled ? "'self'" : "'none'";
}

export function createApp(deps: AppDeps): Hono {
  const app = new Hono();

  // 安全標頭（security-design.md 第 2 節），所有回應都套用，含重導與錯誤頁。
  // 跨站請求偽造（NFR6.2）是已接受的風險；要防護時在這後面加一個只檢查 POST 的 middleware。
  app.use(
    "*",
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        scriptSrc: [(c) => scriptSrcFor(deps, c)],
        styleSrc: ["'self'"],
        imgSrc: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        baseUri: ["'none'"],
        objectSrc: ["'none'"],
      },
      xFrameOptions: "DENY",
      xContentTypeOptions: "nosniff",
      referrerPolicy: "no-referrer",
      strictTransportSecurity: false,
    }),
  );

  // 程式錯誤：回 500 與一般中文錯誤頁；紀錄只有錯誤類別與路由路徑（NFR9.2）。
  app.onError((error, c) => {
    // routePath 是註冊的路由樣式（例如 /sync），不含查詢參數。
    deps.logger.error({ event: "app_error", errorName: error.name, path: routePath(c) });
    return c.html(renderErrorPage(c.req.path), 500);
  });

  registerList(app, deps);
  registerSync(app, deps);
  registerSystems(app, deps);
  registerSoc(app, deps);
  registerTrends(app, deps);
  registerScans(app, deps);
  // U7（Issue #12，C15）：`/vulns/new` 必須在詳細頁 `/vulns/:id` 之前，否則會被當成編號 "new"。
  registerNew(app, deps);
  registerDetail(app, deps);
  // U7（Issue #12，C15）：`/vulns/:id/edit`、`POST /vulns/:id` 在詳細頁之後、萬用 404 之前。
  registerEdit(app, deps);
  // 漏洞分析代理（261217-analysis-agent NFR5）：在萬用 404 與 serveStatic 之前。
  registerAnalysisAgent(app, deps);

  // 路由順序（U3：NFR1.12、security-design.md 第 3 節）：萬用 404 路由也會接走 /vulns/:id 本身。
  // U6／U7／U13 的 `/vulns/:id` 路由註冊在這一行之前；U7 的 `/vulns/new` 註冊在 `registerDetail` 之前。
  registerVulnNotFound(app);

  app.get("*", serveStatic({ root: publicDir }));

  // 全站繁中 404 頁（Issue #18 FR6.1）：未知路徑與 c.notFound() 都用這一頁。
  app.notFound((c) => c.html(renderNotFoundPage(c.req.path), 404));

  return app;
}
