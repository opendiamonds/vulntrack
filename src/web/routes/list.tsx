/**
 * S1-a 漏洞列表（GET /，W2）。篩選與分頁由 U4、逾期標籤由 U5 加入。
 * 中文名稱只從對照表與 SourceCatalog 取（NFR7.2）；文字一律跳脫輸出（BR7.2）。
 * 版面改版（261214-ui-style-refresh）：訊息種類（FR5.2、FR5.3）、表格捲動卡片（FR3.2、FR6.3）、
 * 空狀態卡片（FR6.4）；優先級 class 名稱不變（FR7.3）；標題連結與同步表單用相對網址（FR9.1）。
 * 待分級列於標籤後列出缺值的分級欄位（261214-dev2-priority-rules U1：FR2.4、BR4.1、NFR8.2）。
 */
import type { Hono } from "hono";
import type { AppDeps } from "../../contracts/app";
import { severityLabels, vulnStatusLabels, type Vulnerability } from "../../contracts/domain";
import { noticeMessages, type NoticeCode } from "../../contracts/notices";
import type { SourceCatalog } from "../../contracts/sources";
import { formatMissingFields } from "../../triage/triageMessages";
import { missingTriageFields } from "../../triage/triageRules";
import { Layout, NoticeArea, renderDocument, type NoticeTone } from "../layout";
import { parseListQuery } from "../listQuery";
import { rootPrefix } from "../paths";

/** 列表中標題的顯示上限（字元數）；完整標題在詳細頁（U3）。 */
export const listTitleMaxLength = 80;
const emptyValue = "—";

function truncateTitle(title: string): string {
  const characters = Array.from(title);
  return characters.length > listTitleMaxLength
    ? `${characters.slice(0, listTitleMaxLength).join("")}…`
    : title;
}

/**
 * 訊息代碼 → 訊息區種類（FR5.2）；在畫面層判斷，不改 contracts/notices.ts。
 * sync（含 sa_unset）為成功；沒有代碼時訊息為空、本來就不顯示。
 */
export function noticeTone(code: NoticeCode | undefined): NoticeTone {
  switch (code) {
    case "no_token":
      return "warning";
    case "sync_error":
      return "error";
    // created、updated（Issue #12）只在詳細頁顯示；列表頁的訊息為空、本來就不顯示。
    case "sync":
    case "created":
    case "updated":
    case undefined:
      return "success";
  }
}

function VulnRow({
  vuln,
  sources,
  prefix,
}: {
  vuln: Vulnerability;
  sources: SourceCatalog;
  /** 回到網站根目錄的相對前綴（FR9.1）。 */
  prefix: string;
}) {
  return (
    <tr data-testid="vuln-row">
      <td>
        {vuln.priority === null ? (
          <>
            <span class="priority priority-untriaged">待分級</span>
            <span class="priority-missing" data-testid="missing-fields">
              {formatMissingFields(missingTriageFields(vuln))}
            </span>
          </>
        ) : (
          <span class={`priority priority-${vuln.priority.toLowerCase()}`}>{vuln.priority}</span>
        )}
      </td>
      <td>
        <a href={`${prefix}vulns/${vuln.id}`} title={vuln.title}>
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
    const requestPath = c.req.path;
    const prefix = rootPrefix(requestPath);
    return c.html(
      renderDocument(
        <Layout title="漏洞列表" requestPath={requestPath} current="list">
          <div class="page-heading">
            <h1>漏洞列表</h1>
            <form method="post" action={`${prefix}sync`}>
              <button type="submit" class="button-primary" data-testid="sync-button">
                同步 GitHub
              </button>
            </form>
          </div>
          <NoticeArea lines={noticeMessages(query.notice)} tone={noticeTone(query.notice.notice)} />
          {items.length === 0 ? (
            <div class="card">
              <p class="empty-state">目前沒有漏洞</p>
            </div>
          ) : (
            <div class="card table-scroll">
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
                    <VulnRow vuln={vuln} sources={deps.sources} prefix={prefix} />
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
