/**
 * SOC 通報頁與立即漏洞盤點（Issue #18：FR1～FR4、FR6、NFR1、NFR3）。
 * - GET /soc：上傳表單與最近 20 份通報（FR2）。
 * - POST /soc：驗證、存入、303 導向結果頁；格式錯誤 400、太大 413，都重新顯示表單（FR3）。
 * - GET /soc/:id：每次開啟都以當下的漏洞資料重新盤點（FR4）。
 * 文字一律以 {value} 跳脫輸出，不用 raw()、inline style 或 JavaScript（NFR1、CSP）。
 * 指向本站的網址一律由 rootPrefix 算出的相對網址（FR1.1、FR4.3）。
 * 紀錄只寫事件、內部編號與筆數，不寫通報內容（NFR3）。
 */
import type { Context, Hono } from "hono";
import type { AppDeps } from "../../contracts/app";
import { vulnStatusLabels, type Vulnerability } from "../../contracts/domain";
import type { SocReportSummary, StoredSocReport } from "../../contracts/soc";
import { localDateOf } from "../../dates";
import { inventorySocReport, type AdvisoryInventory } from "../../soc/inventory";
import { parseSocReport, readSocUpload } from "../../soc/socReport";
import { Layout, NoticeArea, renderDocument, type NoticeTone } from "../layout";
import { rootPrefix } from "../paths";

/** `/soc` 列出的通報數（FR2.3）。 */
export const socRecentLimit = 20;
const emptyValue = "—";
const listSeparator = "、";

const invalidFormatMessage = "SOC 通報格式不正確";
const tooLargeMessage = "檔案超過 1 MB";
const duplicateMessage = "這份 SOC 通報已上傳過";
const needsReviewMessage = "平台中沒有找到相關的未關閉漏洞，請人工確認是否受影響";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** 上傳時間以本機時區顯示到分鐘（例如 2026-12-17 09:05）。 */
export function formatUploadedAt(uploadedAt: string): string {
  const instant = new Date(uploadedAt);
  if (Number.isNaN(instant.getTime())) return uploadedAt;
  return `${localDateOf(instant)} ${pad(instant.getHours())}:${pad(instant.getMinutes())}`;
}

function joinOrEmpty(values: readonly string[]): string {
  return values.length === 0 ? emptyValue : values.join(listSeparator);
}

interface SocPageNotice {
  lines: string[];
  tone: NoticeTone;
}

function SocReportList({ reports, prefix }: { reports: SocReportSummary[]; prefix: string }) {
  if (reports.length === 0) {
    return (
      <div class="card">
        <p class="empty-state">尚未上傳任何 SOC 通報</p>
      </div>
    );
  }
  return (
    <div class="card table-scroll">
      <table class="vuln-table">
        <thead>
          <tr>
            <th scope="col">通報編號</th>
            <th scope="col">來源</th>
            <th scope="col">收到日期</th>
            <th scope="col">上傳時間</th>
          </tr>
        </thead>
        <tbody>
          {reports.map((report) => (
            <tr data-testid="soc-report-row">
              <td>
                <a href={`${prefix}soc/${report.id}`}>{report.reportId}</a>
              </td>
              <td>{report.source}</td>
              <td>{report.receivedOn}</td>
              <td>{formatUploadedAt(report.uploadedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function renderSocPage(c: Context, deps: AppDeps, notice?: SocPageNotice) {
  const requestPath = c.req.path;
  const prefix = rootPrefix(requestPath);
  return renderDocument(
    <Layout title="SOC 通報" requestPath={requestPath} current="soc">
      <div class="page-heading">
        <h1>SOC 通報</h1>
      </div>
      <NoticeArea lines={notice?.lines ?? []} tone={notice?.tone} />
      <div class="card">
        <form
          method="post"
          action={`${prefix}soc`}
          enctype="multipart/form-data"
          class="soc-upload-form"
        >
          <p>
            <label for="soc-report-file">SOC 通報 JSON 檔（1 MB 以內）</label>
          </p>
          <p>
            <input
              id="soc-report-file"
              type="file"
              name="report"
              accept="application/json,.json"
              data-testid="soc-file-input"
            />
          </p>
          <p>
            <button type="submit" class="button-primary" data-testid="soc-upload-button">
              上傳並盤點
            </button>
          </p>
        </form>
      </div>
      <h2>最近上傳的通報</h2>
      <SocReportList reports={deps.socReports.listRecent(socRecentLimit)} prefix={prefix} />
    </Layout>,
  );
}

function PriorityCell({ vuln }: { vuln: Vulnerability }) {
  return vuln.priority === null ? (
    <span class="priority priority-untriaged">待分級</span>
  ) : (
    <span class={`priority priority-${vuln.priority.toLowerCase()}`}>{vuln.priority}</span>
  );
}

function AdvisorySection({ item, prefix }: { item: AdvisoryInventory; prefix: string }) {
  const { advisory } = item;
  const terms = [...advisory.keywords, ...advisory.cveIds];
  return (
    <section class="card soc-advisory" data-testid="soc-advisory">
      <h2>{advisory.title}</h2>
      <p>{`嚴重度：${advisory.severity ?? emptyValue}`}</p>
      <p>{`比對詞：${joinOrEmpty(terms)}`}</p>
      <p data-testid="soc-advisory-count">{`相關未關閉漏洞 ${item.count} 筆`}</p>
      <p>{`受影響系統：${joinOrEmpty(item.affectedSystems)}`}</p>
      {item.count === 0 ? (
        <p class="empty-state" data-testid="soc-needs-review">
          {needsReviewMessage}
        </p>
      ) : (
        <div class="table-scroll">
          <table class="vuln-table">
            <thead>
              <tr>
                <th scope="col">優先級</th>
                <th scope="col">標題</th>
                <th scope="col">受影響系統</th>
                <th scope="col">狀態</th>
                <th scope="col">修補期限</th>
              </tr>
            </thead>
            <tbody>
              {item.vulns.map((vuln) => (
                <tr data-testid="soc-vuln-row">
                  <td>
                    <PriorityCell vuln={vuln} />
                  </td>
                  <td>
                    <a href={`${prefix}vulns/${vuln.id}`}>{vuln.title}</a>
                  </td>
                  <td>{vuln.affectedSystem}</td>
                  <td>{vulnStatusLabels[vuln.status]}</td>
                  <td>{vuln.dueDate ?? emptyValue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function renderInventoryPage(c: Context, deps: AppDeps, stored: StoredSocReport) {
  const requestPath = c.req.path;
  const prefix = rootPrefix(requestPath);
  // 每次開啟都取當下的漏洞資料重新盤點，不存盤點結果（FR4.2）。
  const { items } = deps.registry.list({ untriaged: false }, 1, deps.clock.today());
  const inventory = inventorySocReport(stored.report, items);
  const notice = c.req.query("notice") === "duplicate" ? [duplicateMessage] : [];
  return renderDocument(
    <Layout title={`SOC 通報 ${stored.reportId}`} requestPath={requestPath} current="soc">
      <div class="page-heading">
        <h1>{`SOC 通報盤點：${stored.reportId}`}</h1>
      </div>
      <NoticeArea lines={notice} tone="warning" />
      <div class="card">
        <dl class="soc-meta" data-testid="soc-meta">
          <dt>通報編號</dt>
          <dd>{stored.reportId}</dd>
          <dt>來源</dt>
          <dd>{stored.source}</dd>
          <dt>收到日期</dt>
          <dd>{stored.receivedOn}</dd>
          <dt>上傳時間</dt>
          <dd>{formatUploadedAt(stored.uploadedAt)}</dd>
        </dl>
      </div>
      <section class="card soc-summary" data-testid="soc-summary">
        <h2>盤點摘要</h2>
        <p>{`相關未關閉漏洞 ${inventory.distinctVulnCount} 筆`}</p>
        <p>{`受影響系統：${joinOrEmpty(inventory.affectedSystems)}`}</p>
        <p>{`需人工確認 ${inventory.needsReviewCount} 則`}</p>
      </section>
      {inventory.advisories.map((item) => (
        <AdvisorySection item={item} prefix={prefix} />
      ))}
    </Layout>,
  );
}

/** 網址上的內部編號：只接受正整數（FR4.6）。 */
function parseInternalId(value: string): number | undefined {
  if (!/^[1-9]\d*$/.test(value)) return undefined;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : undefined;
}

async function readUploadField(c: Context): Promise<unknown> {
  try {
    const body = await c.req.parseBody();
    return body["report"];
  } catch {
    // 刻意忽略：壞掉的 multipart 內容視為沒有選檔案，回 400 而不是 500（FR3.4）。
    return undefined;
  }
}

export function register(app: Hono, deps: AppDeps): void {
  app.get("/soc", (c) => c.html(renderSocPage(c, deps)));

  app.post("/soc", async (c) => {
    const upload = await readSocUpload(await readUploadField(c));
    if (!upload.ok) {
      deps.logger.info({ event: "soc_rejected", reason: upload.reason });
      if (upload.reason === "too_large") {
        return c.html(renderSocPage(c, deps, { lines: [tooLargeMessage], tone: "error" }), 413);
      }
      return c.html(
        renderSocPage(c, deps, {
          lines: [invalidFormatMessage, "請選擇要上傳的 SOC 通報 JSON 檔"],
          tone: "error",
        }),
        400,
      );
    }

    const parsed = parseSocReport(upload.text);
    if (!parsed.ok) {
      deps.logger.info({ event: "soc_rejected", reason: parsed.reason });
      const detail = parsed.reason === "invalid" ? parsed.message : "檔案內容不是有效的 JSON";
      return c.html(
        renderSocPage(c, deps, { lines: [invalidFormatMessage, detail], tone: "error" }),
        400,
      );
    }

    const saved = deps.socReports.save(parsed.report);
    if (!saved.ok) {
      deps.logger.info({ event: "soc_duplicate", reportInternalId: saved.existingId });
      return c.redirect(`./soc/${saved.existingId}?notice=duplicate`, 303);
    }
    deps.logger.info({
      event: "soc_uploaded",
      reportInternalId: saved.id,
      advisories: parsed.report.advisories.length,
    });
    return c.redirect(`./soc/${saved.id}`, 303);
  });

  app.get("/soc/:id", (c) => {
    const id = parseInternalId(c.req.param("id"));
    const stored = id === undefined ? undefined : deps.socReports.findById(id);
    if (stored === undefined) return c.notFound();
    return c.html(renderInventoryPage(c, deps, stored));
  });
}
