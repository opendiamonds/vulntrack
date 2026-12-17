/**
 * S7「掃描」頁（U2 u2-scan-web；US1.7、FR4.11、AC1.7.1～AC1.7.4）：
 * GET /scans（上傳表單與掃描紀錄）、POST /scans/upload（選擇系統並上傳報告）、GET /scans/:id（單次紀錄）。
 * 自動掃描（POST /scans，US1.6）尚未接上，頁面不顯示開始掃描表單。
 * 報告內容一律當成不受信任的資料：文字以 {value} 跳脫輸出（NFR4.1），不使用 raw()。
 * 預期中的錯誤（沒選系統、檔案不合格）回 400 並重畫表單，不回 500（AC1.7.3）。
 */
import type { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { AppDeps } from "../../contracts/app";
import { severityLabels } from "../../contracts/domain";
import { Layout, NoticeArea, renderDocument } from "../../web/layout";
import { rootPrefix } from "../../web/paths";
import type { ScanCreatedVuln } from "../drizzle/scanStore";
import type { ScanRecord } from "../importer";
import { MAX_REPORT_BYTES, readReportUpload, reportErrorMessage } from "../report";
import { failureMessage } from "../scanService";
import type { ScanMethod, ScanStatus } from "../types";

/** multipart 的邊界與其他欄位另外保留的空間；超過就不解析（檔案本身的上限是 1 MB）。 */
const MULTIPART_OVERHEAD_BYTES = 64 * 1024;
const SCAN_ID_PATTERN = /^[A-Za-z0-9-]{1,64}$/;
const emptyValue = "—";

const statusLabels: Readonly<Record<ScanStatus, string>> = {
  running: "⏳ 進行中",
  completed: "✓ 完成",
  failed: "✕ 失敗",
  timed_out: "✕ 逾時",
};

const methodLabels: Readonly<Record<ScanMethod, string>> = {
  auto: "自動",
  upload: "上傳",
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** 本機時間 YYYY-MM-DD HH:MM。 */
export function formatDateTime(instant: Date): string {
  return `${instant.getFullYear()}-${pad(instant.getMonth() + 1)}-${pad(instant.getDate())} ${pad(
    instant.getHours(),
  )}:${pad(instant.getMinutes())}`;
}

interface UploadFormState {
  /** 目前選的系統（重畫表單時保留） */
  system: string;
  systemError?: string;
  fileError?: string;
  /** 表單以外的錯誤（例如寫入失敗） */
  formError?: string;
}

function UploadForm({
  prefix,
  systems,
  state,
}: {
  prefix: string;
  systems: readonly string[];
  state: UploadFormState;
}) {
  if (systems.length === 0) {
    return (
      <section class="card" aria-labelledby="upload-heading">
        <h2 id="upload-heading">上傳報告</h2>
        <p class="empty-state" data-testid="no-systems">
          還沒有任何受影響系統，請先新增一筆漏洞，再回來上傳報告。
        </p>
      </section>
    );
  }
  return (
    <section class="card" aria-labelledby="upload-heading">
      <h2 id="upload-heading">上傳報告</h2>
      <form
        method="post"
        action={`${prefix}scans/upload`}
        enctype="multipart/form-data"
        data-testid="upload-form"
      >
        <p>
          <label for="system">系統</label>
          <br />
          <select
            id="system"
            name="system"
            required
            aria-invalid={state.systemError === undefined ? undefined : "true"}
            aria-describedby={state.systemError === undefined ? undefined : "system-error"}
            data-testid="system-select"
          >
            <option value="" selected={!systems.includes(state.system)}>
              請選擇系統
            </option>
            {systems.map((name) => (
              <option value={name} selected={name === state.system}>
                {name}
              </option>
            ))}
          </select>
          {state.systemError !== undefined && (
            <>
              <br />
              <strong id="system-error" data-testid="system-error">
                {state.systemError}
              </strong>
            </>
          )}
        </p>
        <p>
          <label for="report-file">報告檔（JSON，1 MB 以內）</label>
          <br />
          <input
            id="report-file"
            name="report"
            type="file"
            accept="application/json,.json"
            required
            aria-invalid={state.fileError === undefined ? undefined : "true"}
            aria-describedby={state.fileError === undefined ? undefined : "report-file-error"}
          />
          {state.fileError !== undefined && (
            <>
              <br />
              <strong id="report-file-error" data-testid="file-error">
                {state.fileError}
              </strong>
            </>
          )}
        </p>
        <p>
          至少支援 <code>aws securityagent list-findings --output json</code> 的輸出；只匯入狀態為
          ACTIVE 的 finding，匯入的漏洞受影響系統就是選的系統，已匯入過的不會重複建立。
        </p>
        <button type="submit" class="button-primary" data-testid="upload-button">
          上傳報告
        </button>
      </form>
    </section>
  );
}

function ScanHistory({ records, prefix }: { records: readonly ScanRecord[]; prefix: string }) {
  if (records.length === 0) {
    return (
      <div class="card">
        <p class="empty-state">還沒有掃描紀錄。上傳 AWS Security Agent 的報告後會出現在這裡。</p>
      </div>
    );
  }
  return (
    <div class="card table-scroll">
      <table class="vuln-table">
        <caption>掃描紀錄（新到舊）</caption>
        <thead>
          <tr>
            <th scope="col">時間</th>
            <th scope="col">系統</th>
            <th scope="col">方式</th>
            <th scope="col">狀態</th>
            <th scope="col">新增</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            <tr data-testid="scan-row">
              <td>
                <a href={`${prefix}scans/${record.scanId}`}>{formatDateTime(record.startedAt)}</a>
              </td>
              <td>{record.targetRepo}</td>
              <td>{methodLabels[record.method]}</td>
              <td>{statusLabels[record.status]}</td>
              <td>{record.status === "completed" ? record.createdCount : emptyValue}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function renderScansPage({
  requestPath,
  records,
  systems,
  state,
}: {
  requestPath: string;
  records: readonly ScanRecord[];
  systems: readonly string[];
  state: UploadFormState;
}) {
  const prefix = rootPrefix(requestPath);
  return renderDocument(
    <Layout title="掃描" requestPath={requestPath} current="scans">
      <div class="page-heading">
        <h1>掃描</h1>
        <span>實驗功能</span>
      </div>
      <NoticeArea lines={state.formError === undefined ? [] : [state.formError]} tone="error" />
      <UploadForm prefix={prefix} systems={systems} state={state} />
      <h2>掃描紀錄</h2>
      <ScanHistory records={records} prefix={prefix} />
    </Layout>,
  );
}

function summaryLine(record: ScanRecord): string {
  const c = record.severityCounts;
  const total = c.Critical + c.High + c.Medium + c.Low + c.unrated;
  const parts = [`Critical ${c.Critical}`, `High ${c.High}`, `Medium ${c.Medium}`, `Low ${c.Low}`];
  if (c.unrated > 0) parts.push(`未標嚴重度 ${c.unrated}`);
  return `報告中有 ${total} 筆 ACTIVE finding（${parts.join("、")}）。`;
}

function importLine(record: ScanRecord): string {
  const parts = [`新增 ${record.createdCount} 筆漏洞`];
  if (record.skippedExistingCount > 0)
    parts.push(`${record.skippedExistingCount} 筆已存在，未重複建立`);
  if (record.skippedMissingIdCount > 0) {
    parts.push(`${record.skippedMissingIdCount} 筆缺少 findingId，已略過`);
  }
  return `${parts.join("；")}。`;
}

function CreatedVulnTable({
  items,
  prefix,
}: {
  items: readonly ScanCreatedVuln[];
  prefix: string;
}) {
  return (
    <div class="card table-scroll">
      <table class="vuln-table">
        <caption>這次建立的漏洞（待分級）</caption>
        <thead>
          <tr>
            <th scope="col">優先級</th>
            <th scope="col">標題</th>
            <th scope="col">嚴重度</th>
            <th scope="col">說明</th>
          </tr>
        </thead>
        <tbody>
          {items.map(({ vuln, description }) => (
            <tr data-testid="scan-vuln-row">
              <td>
                {vuln.priority === null ? (
                  <span class="priority priority-untriaged">待分級</span>
                ) : (
                  <span class={`priority priority-${vuln.priority.toLowerCase()}`}>
                    {vuln.priority}
                  </span>
                )}
              </td>
              <td>
                <a href={`${prefix}vulns/${vuln.id}`}>{vuln.title}</a>
              </td>
              <td>{vuln.severity === null ? emptyValue : severityLabels[vuln.severity]}</td>
              <td>{description ?? emptyValue}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function renderScanDetailPage({
  requestPath,
  record,
  created,
  showUploadNotice,
}: {
  requestPath: string;
  record: ScanRecord;
  created: readonly ScanCreatedVuln[];
  showUploadNotice: boolean;
}) {
  const prefix = rootPrefix(requestPath);
  const finished = record.finishedAt === null ? "" : `～${formatDateTime(record.finishedAt)}`;
  const meta = [`方式：${methodLabels[record.method]}`];
  if (record.commit !== null) meta.push(`commit ${record.commit.slice(0, 7)}`);
  meta.push(`${formatDateTime(record.startedAt)}${finished}`);
  return renderDocument(
    <Layout title={`${record.targetRepo} 的掃描`} requestPath={requestPath} current="scans">
      <p>
        <a href={`${prefix}scans`}>← 回掃描</a>
      </p>
      <div class="page-heading">
        <h1>{`${record.targetRepo} 的掃描`}</h1>
        <span data-testid="scan-status">{statusLabels[record.status]}</span>
      </div>
      {showUploadNotice && record.status === "completed" && (
        <NoticeArea lines={[`已匯入報告：新增 ${record.createdCount} 筆漏洞。`]} tone="success" />
      )}
      <p>{meta.join(" · ")}</p>
      {record.status === "completed" ? (
        <>
          <p data-testid="scan-summary">{summaryLine(record)}</p>
          <p data-testid="scan-import">{importLine(record)}</p>
          {record.detailsFailed && <p>細節取得失敗，以摘要匯入。</p>}
          {created.length > 0 && <CreatedVulnTable items={created} prefix={prefix} />}
        </>
      ) : record.status === "running" ? (
        <NoticeArea lines={["掃描進行中，完成後重新整理即可看到結果。"]} tone="warning" />
      ) : (
        <NoticeArea
          lines={[
            "AWS Security Agent 掃描失敗",
            record.failureKind === null
              ? failureMessage("other")
              : failureMessage(record.failureKind),
            "這次掃描沒有建立任何漏洞",
          ]}
          tone="error"
        />
      )}
    </Layout>,
  );
}

function renderNotFoundPage({ requestPath }: { requestPath: string }) {
  return renderDocument(
    <Layout title="找不到掃描紀錄" requestPath={requestPath} current="scans">
      <h1>找不到這筆掃描紀錄</h1>
      <p>
        <a href={`${rootPrefix(requestPath)}scans`}>回掃描</a>
      </p>
    </Layout>,
  );
}

export function register(app: Hono, deps: AppDeps): void {
  const { scans } = deps;

  const renderPage = async (requestPath: string, state: UploadFormState) =>
    renderScansPage({
      requestPath,
      records: await scans.queries.list(),
      systems: scans.systems(),
      state,
    });

  app.get("/scans", async (c) => c.html(await renderPage(c.req.path, { system: "" })));

  app.post(
    "/scans/upload",
    bodyLimit({
      maxSize: MAX_REPORT_BYTES + MULTIPART_OVERHEAD_BYTES,
      onError: async (c) =>
        c.html(
          await renderPage(c.req.path, { system: "", fileError: reportErrorMessage("too_large") }),
          400,
        ),
    }),
    async (c) => {
      const requestPath = c.req.path;
      const renderForm = async (state: UploadFormState, status: 400 | 500) =>
        c.html(await renderPage(requestPath, state), status);

      let body: Record<string, string | File | (string | File)[]>;
      try {
        body = await c.req.parseBody({ all: true });
      } catch {
        return renderForm({ system: "", formError: "表單格式不正確，請重新選擇檔案後上傳" }, 400);
      }
      const rawSystem = body.system;
      const system = typeof rawSystem === "string" ? rawSystem.trim() : "";

      // 只能選資料庫中已有的受影響系統；表單被竄改時也擋下。
      if (!scans.systems().includes(system)) {
        return renderForm({ system: "", systemError: "請從清單選擇系統" }, 400);
      }

      const upload = await readReportUpload(Array.isArray(body.report) ? undefined : body.report);
      if (!upload.ok) {
        return renderForm({ system, fileError: reportErrorMessage(upload.error) }, 400);
      }

      const result = await scans.uploadForSystem(system, upload.text);
      if (!result.ok) {
        switch (result.reason) {
          case "store_failed":
            return renderForm({ system, formError: "無法寫入掃描結果，請稍後再試" }, 500);
          case "invalid_system":
            return renderForm({ system: "", systemError: "請從清單選擇系統" }, 400);
          default:
            return renderForm({ system, fileError: reportErrorMessage(result.reason) }, 400);
        }
      }

      const { record } = result;
      const notice = new URLSearchParams({
        notice: "upload_done",
        added: String(record.createdCount),
      });
      // 相對網址：/scans/upload → /scans/<id>（FR9.1）。
      return c.redirect(`./${record.scanId}?${notice.toString()}`, 303);
    },
  );

  app.get("/scans/:id", (c) => {
    const scanId = c.req.param("id");
    const record = SCAN_ID_PATTERN.test(scanId) ? scans.queries.get(scanId) : undefined;
    if (record === undefined) {
      return c.html(renderNotFoundPage({ requestPath: c.req.path }), 404);
    }
    return c.html(
      renderScanDetailPage({
        requestPath: c.req.path,
        record,
        created: scans.queries.createdVulnerabilities(scanId),
        showUploadNotice: c.req.query("notice") === "upload_done",
      }),
    );
  });
}
