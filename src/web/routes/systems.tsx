/**
 * 受影響系統彙總頁（GET /systems，261217-systems-summary FR1、FR4、FR5、NFR1、NFR4；Issue #15 AC1～AC8）。
 * 資料只從 VulnRegistry.summarizeOpenBySystem() 取，路由不直接查資料庫（FR6、ADR-002）。
 * 系統名稱以 {value} 輸出（Hono JSX 預設跳脫），不使用 raw()；不用 inline style 或 JavaScript。
 */
import type { Hono } from "hono";
import type { AppDeps } from "../../contracts/app";
import type { SystemSummary } from "../../contracts/registry";
import { Layout, renderDocument } from "../layout";

const pageTitle = "受影響系統";

function SystemRow({ summary }: { summary: SystemSummary }) {
  // FR1.3：0 也以數字顯示，不留空。
  return (
    <tr data-testid="system-row">
      <td>{summary.affectedSystem}</td>
      <td>{String(summary.p1)}</td>
      <td>{String(summary.p2)}</td>
      <td>{String(summary.p3)}</td>
      <td>{String(summary.p4)}</td>
      <td>{String(summary.untriaged)}</td>
      <td>{String(summary.total)}</td>
    </tr>
  );
}

export function register(app: Hono, deps: AppDeps): void {
  app.get("/systems", (c) => {
    const summaries = deps.registry.summarizeOpenBySystem();
    return c.html(
      renderDocument(
        <Layout title={pageTitle} requestPath={c.req.path} current="systems">
          <div class="page-heading">
            <h1>{pageTitle}</h1>
          </div>
          {summaries.length === 0 ? (
            <div class="card">
              <p class="empty-state">目前沒有未關閉的漏洞</p>
            </div>
          ) : (
            <div class="card table-scroll">
              <table class="vuln-table">
                <thead>
                  <tr>
                    <th scope="col">受影響系統</th>
                    <th scope="col">P1</th>
                    <th scope="col">P2</th>
                    <th scope="col">P3</th>
                    <th scope="col">P4</th>
                    <th scope="col">待分級</th>
                    <th scope="col">未關閉合計</th>
                  </tr>
                </thead>
                <tbody>
                  {summaries.map((summary) => (
                    <SystemRow summary={summary} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Layout>,
      ),
    );
  });
}
