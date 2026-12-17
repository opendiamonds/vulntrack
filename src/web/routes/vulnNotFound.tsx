/**
 * `/vulns/:id/*` 萬用 404 路由（U3：AC6.3.2、functional-spec.md W4、NFR1.12、NFR4.9、NFR10.6）。
 * 任何方法、任何子路徑都回 S6（404），不論 :id 存不存在；不使用 deps.registry、不寫 log。
 * Hono 的 `/vulns/:id/*` 也比對 `/vulns/:id` 本身（含 POST /vulns/1），所以它必須註冊在
 * registerDetail 與 U6／U7／U13 的 `/vulns/:id` 路由之後、serveStatic 之前（security-design.md 第 3 節）。
 */
import type { Hono } from "hono";
import { renderNotFoundPage } from "../notFoundPage";

export function register(app: Hono): void {
  app.all("/vulns/:id/*", (c) => c.html(renderNotFoundPage(c.req.path), 404));
}
