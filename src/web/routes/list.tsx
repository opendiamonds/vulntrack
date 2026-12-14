/**
 * S1-a 漏洞列表（GET /，W2）。篩選與分頁由 U4、逾期標籤由 U5 加入。
 * 中文名稱只從對照表與 SourceCatalog 取（NFR7.2）；文字一律跳脫輸出（BR7.2）。
 */
import type { Hono } from "hono";
import type { AppDeps } from "../../contracts/app";
import { severityLabels, vulnStatusLabels, type Vulnerability } from "../../contracts/domain";
import { noticeMessages } from "../../contracts/notices";
import type { SourceCatalog } from "../../contracts/sources";
import { Layout, NoticeArea, renderDocument } from "../layout";
import { parseListQuery } from "../listQuery";

/** 列表中標題的顯示上限（字元數）；完整標題在詳細頁（U3）。 */
export const listTitleMaxLength = 80;
const emptyValue = "—";

function truncateTitle(title: string): string {
  const characters = Array.from(title);
  return characters.length > listTitleMaxLength
    ? `${characters.slice(0, listTitleMaxLength).join("")}…`
    : title;
}

function VulnRow({ vuln, sources }: { vuln: Vulnerability; sources: SourceCatalog }) {
  return (
    <tr data-testid="vuln-row">
      <td>
        {vuln.priority === null ? (
          <span class="priority priority-untriaged">待分級</span>
        ) : (
          <span class={`priority priority-${vuln.priority.toLowerCase()}`}>{vuln.priority}</span>
        )}
      </td>
      <td>
        <a href={`/vulns/${vuln.id}`} title={vuln.title}>
          {truncateTitle(vuln.title)}
        </a>
      </td>
      <td>{vuln.affectedSystem}</td>
      <td>{vuln.severity === null ? emptyValue : severityLabels[vuln.severity]}</td>
      <td>{vulnStatusLabels[vuln.status]}</td>
      <td>{vuln.dueDate ?? emptyValue}</td>
      <td>{sources.getSource(vuln.source)?.label ?? vuln.source}</td>
      <td>{vuln.assignee ?? emptyValue}</td>
    </tr>
  );
}

export function register(app: Hono, deps: AppDeps): void {
  app.get("/", (c) => {
    const query = parseListQuery(c.req.query());
    const { items } = deps.registry.list({ untriaged: false }, 1, deps.clock.today());
    return c.html(
      renderDocument(
        <Layout title="漏洞列表">
          <div class="page-heading">
            <h1>漏洞列表</h1>
            <form method="post" action="/sync">
              <button type="submit" class="button-primary" data-testid="sync-button">
                同步 GitHub
              </button>
            </form>
          </div>
          <NoticeArea lines={noticeMessages(query.notice)} />
          {items.length === 0 ? (
            <p class="empty-state">目前沒有漏洞</p>
          ) : (
            <table class="vuln-table">
              <thead>
                <tr>
                  <th scope="col">優先級</th>
                  <th scope="col">標題</th>
                  <th scope="col">受影響系統</th>
                  <th scope="col">嚴重度</th>
                  <th scope="col">狀態</th>
                  <th scope="col">修補期限</th>
                  <th scope="col">來源</th>
                  <th scope="col">處理人</th>
                </tr>
              </thead>
              <tbody>
                {items.map((vuln) => (
                  <VulnRow vuln={vuln} sources={deps.sources} />
                ))}
              </tbody>
            </table>
          )}
        </Layout>,
      ),
    );
  });
}
