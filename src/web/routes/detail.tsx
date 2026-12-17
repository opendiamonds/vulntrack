/**
 * S2 漏洞詳細頁 GET /vulns/:id（U3：FR1.3、US6.3、AC6.3.1、AC6.3.2；functional-spec.md W1、第 4～6 節；
 * frontend-components.md 2.1～2.7）。
 * 流程：parseVulnId → registry.getById 一次 → sources.getSource 一次 → 渲染（NFR10.5）；
 * id 不合法或找不到時回 S6（404），不呼叫登錄、不寫 log（NFR10.6、NFR9.4）。
 * 不讀 deps.settings（NFR3.4）、不呼叫 isOverdue（C5）；期限天數只讀 TriageRules 的 dueDays 對照。
 * 文字一律以 JSX 插值輸出（自動跳脫，NFR4.5），外部連結經 ExternalLink（NFR4.6、NFR4.7）。
 * 261217-dev2-vuln-forms（Issue #12，主線 U7）只新增：「編輯」／「補齊分級」按鈕 EditButton
 * （AC6.2.5、AC6.2.7、AC2.3.4）與 ?notice=created|updated 的成功通知（FS12、W5）。
 */
import type { Hono } from "hono";
import type { AppDeps } from "../../contracts/app";
import {
  severityLabels,
  triStateLabels,
  vulnStatusLabels,
  type StatusChange,
  type TriState,
  type Vulnerability,
} from "../../contracts/domain";
import {
  detailNoticeMessages,
  parseDetailNotice,
  type DetailNoticeCode,
} from "../../contracts/notices";
import type { SourceCatalog } from "../../contracts/sources";
import { dueDays } from "../../triage/triageRules";
import { ExternalLink } from "../externalLink";
import { Layout, NoticeArea, renderDocument } from "../layout";
import { renderNotFoundPage } from "../notFoundPage";
import { rootPrefix } from "../paths";
import { parseVulnId } from "../vulnId";

const emptyValue = "—";

/** 待分級時缺的欄位，依嚴重度、對外曝露、公開攻擊程式的順序；依漏洞自己的資料判斷（NFR7）。 */
export function missingTriageLabels(vuln: Vulnerability): string[] {
  const missing: string[] = [];
  if (vuln.severity === null) missing.push("嚴重度");
  if (vuln.exposure === "unknown") missing.push("對外曝露");
  if (vuln.exploitAvailable === "unknown") missing.push("公開攻擊程式");
  return missing;
}

/** 修補期限：「<期限>（<優先級>：發現日 + <天數> 天）」；待分級時「—」。 */
export function dueDateText(vuln: Vulnerability): string {
  if (vuln.priority === null || vuln.dueDate === null) return emptyValue;
  return `${vuln.dueDate}（${vuln.priority}：發現日 + ${dueDays[vuln.priority]} 天）`;
}

function PriorityBadge({ vuln }: { vuln: Vulnerability }) {
  if (vuln.priority === null) {
    return (
      <span class="priority priority-untriaged" data-testid="detail-priority">
        待分級
      </span>
    );
  }
  return (
    <span class={`priority priority-${vuln.priority.toLowerCase()}`} data-testid="detail-priority">
      {vuln.priority}
    </span>
  );
}

function BackLink({ prefix }: { prefix: string }) {
  return (
    <p class="detail-back">
      <a href={prefix} data-testid="detail-back-link">
        <span aria-hidden="true">←</span> 回漏洞列表
      </a>
    </p>
  );
}

/** U7：未關閉時顯示；待分級「補齊分級」、其他「編輯」，連到編輯頁（AC6.2.5、AC6.2.7、AC2.3.4）。 */
export function EditButton({ vuln, prefix }: { vuln: Vulnerability; prefix: string }) {
  if (vuln.status === "closed") return null;
  return (
    <p class="form-edit-row">
      <a
        href={`${prefix}vulns/${vuln.id}/edit`}
        class="button-primary form-edit-button"
        data-testid="detail-edit-button"
      >
        {vuln.priority === null ? "補齊分級" : "編輯"}
      </a>
    </p>
  );
}

/** U7：?notice=created|updated 的成功通知（role="status"，FS12）。 */
function SuccessNotice({ notice }: { notice: DetailNoticeCode | undefined }) {
  return <NoticeArea lines={detailNoticeMessages(notice)} tone="success" />;
}

function DetailHeader({ vuln, prefix }: { vuln: Vulnerability; prefix: string }) {
  return (
    <div class="detail-header">
      <div class="detail-title-row">
        <h1>{vuln.title}</h1>
        <PriorityBadge vuln={vuln} />
        {/* U5：逾期標籤 OverdueTag 放在這裡。 */}
      </div>
      <p class="detail-status">{`狀態：${vulnStatusLabels[vuln.status]}`}</p>
      <EditButton vuln={vuln} prefix={prefix} />
    </div>
  );
}

function UntriagedHint({ vuln }: { vuln: Vulnerability }) {
  if (vuln.priority !== null) return null;
  const missing = missingTriageLabels(vuln)
    .map((label) => `「${label}」`)
    .join("、");
  return (
    <div class="notice notice-warning" role="status" data-testid="detail-untriaged-hint">
      <p>
        <span aria-hidden="true">ℹ</span>{" "}
        {`這筆漏洞還沒分級：缺${missing}。補齊後系統會算出優先級與期限。`}
      </p>
    </div>
  );
}

function TriStateValue({ value }: { value: TriState }) {
  if (value !== "unknown") return <>{triStateLabels[value]}</>;
  return (
    <>
      {triStateLabels.unknown}{" "}
      <span class="unknown-mark" aria-hidden="true">
        ？
      </span>
    </>
  );
}

function SourceUrlValue({ url }: { url: string | null }) {
  if (url === null || url === "") return <>{emptyValue}</>;
  return <ExternalLink url={url} label={url} />;
}

function BasicInfo({ vuln, sources }: { vuln: Vulnerability; sources: SourceCatalog }) {
  return (
    <section class="card detail-section" aria-labelledby="detail-basic-info-heading">
      <h2 id="detail-basic-info-heading">基本資料</h2>
      <dl class="detail-list" data-testid="detail-basic-info">
        <dt>受影響系統</dt>
        <dd>{vuln.affectedSystem}</dd>
        <dt>嚴重度</dt>
        <dd>{vuln.severity === null ? emptyValue : severityLabels[vuln.severity]}</dd>
        <dt>對外曝露</dt>
        <dd>
          <TriStateValue value={vuln.exposure} />
        </dd>
        <dt>公開攻擊程式</dt>
        <dd>
          <TriStateValue value={vuln.exploitAvailable} />
        </dd>
        <dt>發現日期</dt>
        <dd>{vuln.discoveredOn}</dd>
        <dt>修補期限</dt>
        <dd>{dueDateText(vuln)}</dd>
        <dt>處理人</dt>
        <dd>{vuln.assignee ?? emptyValue}</dd>
        <dt>來源</dt>
        <dd>{sources.getSource(vuln.source)?.label ?? vuln.source}</dd>
        <dt>來源連結</dt>
        <dd>
          <SourceUrlValue url={vuln.sourceUrl} />
        </dd>
      </dl>
    </section>
  );
}

function IssueSection({ vuln }: { vuln: Vulnerability }) {
  const { issueNumber, issueUrl } = vuln;
  return (
    <section class="card detail-section" aria-labelledby="detail-issue-heading">
      <h2 id="detail-issue-heading">GitHub Issue</h2>
      <div data-testid="detail-issue">
        {issueNumber !== null && issueUrl !== null && issueUrl !== "" ? (
          <p>
            {`#${issueNumber}`} <ExternalLink url={issueUrl} label={issueUrl} />
          </p>
        ) : (
          <p>尚未開 GitHub Issue</p>
        )}
        {/* U13：「開 GitHub Issue」按鈕與停用原因放在這裡。 */}
      </div>
    </section>
  );
}

function StatusHistory({ changes }: { changes: StatusChange[] }) {
  return (
    <section class="card detail-section" aria-labelledby="detail-history-heading">
      <h2 id="detail-history-heading">狀態變更紀錄</h2>
      <div data-testid="detail-history">
        {/* U6 建立紀錄後在這裡由新到舊列出；U3 時 changes 一律為空。 */}
        {changes.length === 0 ? <p>尚無狀態變更紀錄</p> : null}
      </div>
    </section>
  );
}

export function DetailPage({
  vuln,
  changes,
  sources,
  requestPath,
  notice,
}: {
  vuln: Vulnerability;
  changes: StatusChange[];
  sources: SourceCatalog;
  requestPath: string;
  /** U7：已解析的詳細頁通知代碼；未傳或不認得時不顯示。 */
  notice?: DetailNoticeCode;
}) {
  const prefix = rootPrefix(requestPath);
  return (
    <Layout title={vuln.title} requestPath={requestPath}>
      {/* U6／U7／U13：詳細頁的結果訊息（NoticeArea）由加入 notice 代碼的 Unit 放在這裡。 */}
      <SuccessNotice notice={notice} />
      <BackLink prefix={prefix} />
      <DetailHeader vuln={vuln} prefix={prefix} />
      <UntriagedHint vuln={vuln} />
      <BasicInfo vuln={vuln} sources={sources} />
      <IssueSection vuln={vuln} />
      {/* U6：變更狀態區塊 StatusChangeForm 放在這裡。 */}
      <StatusHistory changes={changes} />
    </Layout>
  );
}

export function register(app: Hono, deps: AppDeps): void {
  app.get("/vulns/:id", (c) => {
    const requestPath = c.req.path;
    const id = parseVulnId(c.req.param("id"));
    if (id === null) return c.html(renderNotFoundPage(requestPath), 404);
    const found = deps.registry.getById(id);
    if (!found.ok) return c.html(renderNotFoundPage(requestPath), 404);
    const { vuln, changes } = found.value;
    return c.html(
      renderDocument(
        <DetailPage
          vuln={vuln}
          changes={changes}
          sources={deps.sources}
          requestPath={requestPath}
          notice={parseDetailNotice(c.req.query("notice"))}
        />,
      ),
    );
  });
}
