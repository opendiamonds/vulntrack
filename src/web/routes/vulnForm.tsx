/**
 * 新增與編輯漏洞的表單路由（Issue #12，主線 U7；契約 C15；functional-spec W1～W4、FS5、FS11～FS13；
 * US6.1 AC6.1.1～AC6.1.10、US6.2 AC6.2.1～AC6.2.9、US2.3 AC2.3.1～AC2.3.5；NFR2.1、NFR2.2）。
 * - registerNew：GET /vulns/new、POST /vulns（註冊在 registerDetail 之前，否則 /vulns/new 會被詳細頁接走）。
 * - registerEdit：GET /vulns/:id/edit、POST /vulns/:id（註冊在 registerVulnNotFound 之前）。
 * - 成功 303 導向相對網址（只由數字 id 與固定代碼組成，沒有開放式重導）；驗證失敗與規則拒絕 400；
 *   找不到 404（沿用既有 404 頁）。業務規則只在登錄與 checkEdit；這裡只轉換代碼與訊息。
 * - 不寫 log（NFR3.1）；程式錯誤交給 app.onError。
 */
import type { Context, Hono } from "hono";
import type { AppDeps } from "../../contracts/app";
import type { IsoDate, Vulnerability } from "../../contracts/domain";
import { buildNoticeUrl } from "../../contracts/notices";
import type { VulnDetail } from "../../contracts/registry";
import type { StatusWorkflowReason } from "../../contracts/result";
import { renderNotFoundPage } from "../notFoundPage";
import { buildErrorView } from "../vulnForm/messages";
import {
  formFields,
  formValuesFrom,
  parseCreateForm,
  parseEditForm,
  type FieldErrorCode,
  type FieldErrors,
  type FormValues,
} from "../vulnForm/schema";
import { renderClosedPage, renderVulnFormPage, type SourceOption } from "../vulnForm/VulnFormPage";
import { parseVulnId } from "../vulnId";

/** 讀表單本文；無法解析時當成全部欄位空白，走一般驗證失敗（security-design 第 1 節）。 */
async function readForm(c: Context): Promise<Record<string, unknown>> {
  try {
    return await c.req.parseBody();
  } catch {
    // 刻意忽略：本文壞掉與全部欄位空白同樣回 400，不回 500。
    return {};
  }
}

const fieldErrorCodes: readonly FieldErrorCode[] = [
  "required",
  "invalid_format",
  "out_of_range",
  "discovered_after_today",
  "cannot_revert_to_unknown",
];

/** 登錄與 checkEdit 回傳的 fields → 表單欄位錯誤；invalid_source 視為來源欄 invalid_format。 */
function toFieldErrors(fields: Record<string, string> | undefined): FieldErrors {
  const errors: FieldErrors = {};
  if (fields === undefined) return errors;
  for (const field of formFields) {
    const code = fields[field];
    if (code === undefined) continue;
    const known = fieldErrorCodes.find((candidate) => candidate === code);
    errors[field] = known ?? "invalid_format";
  }
  return errors;
}

/** 失敗原因中屬於規則層的部分（目前只有接受風險變 P1 需要另列摘要）。 */
function ruleReasonsOf(reasons: readonly string[]): StatusWorkflowReason[] {
  return reasons.includes("accepted_risk_edit_would_be_p1")
    ? ["accepted_risk_edit_would_be_p1"]
    : [];
}

/** S3-closed 的關閉日期：狀態紀錄由新到舊，取最近一次改成已關閉的日期；沒有紀錄時不顯示。 */
function closedOnOf(detail: VulnDetail): IsoDate | undefined {
  return detail.changes.find((change) => change.toStatus === "closed")?.changedOn;
}

function sourceOptionsOf(deps: AppDeps): SourceOption[] {
  return deps.sources.listManualSources().map(({ code, label }) => ({ code, label }));
}

function createDefaults(today: IsoDate): FormValues {
  return { exposure: "no", exploitAvailable: "no", discoveredOn: today, source: "manual" };
}

function editDefaults(vuln: Vulnerability): FormValues {
  return {
    title: vuln.title,
    affectedSystem: vuln.affectedSystem,
    severity: vuln.severity ?? undefined,
    exposure: vuln.exposure,
    exploitAvailable: vuln.exploitAvailable,
    discoveredOn: vuln.discoveredOn,
    assignee: vuln.assignee ?? "",
  };
}

export function registerNew(app: Hono, deps: AppDeps): void {
  // W1
  app.get("/vulns/new", (c) =>
    c.html(
      renderVulnFormPage({
        mode: "create",
        sourceOptions: sourceOptionsOf(deps),
        requestPath: c.req.path,
        values: createDefaults(deps.clock.today()),
      }),
    ),
  );

  // W2
  app.post("/vulns", async (c) => {
    const requestPath = c.req.path;
    const today = deps.clock.today();
    const body = await readForm(c);
    const renderErrors = (errors: FieldErrors) =>
      c.html(
        renderVulnFormPage({
          mode: "create",
          sourceOptions: sourceOptionsOf(deps),
          requestPath,
          values: formValuesFrom(body),
          errors: buildErrorView(errors, [], today),
        }),
        400,
      );

    const parsed = parseCreateForm(body);
    if (!parsed.ok) return renderErrors(parsed.errors);

    const created = deps.registry.create(parsed.value, today, "user");
    if (!created.ok) {
      const errors = toFieldErrors(created.fields);
      if (Object.keys(errors).length === 0) {
        throw new Error(`新增漏洞失敗且沒有欄位原因：${created.reason}`);
      }
      return renderErrors(errors);
    }
    // FS12：相對於 /vulns 解析為 /vulns/<id>。
    return c.redirect(buildNoticeUrl({ notice: "created" }, `vulns/${created.value.id}`), 303);
  });
}

export function registerEdit(app: Hono, deps: AppDeps): void {
  // W3
  app.get("/vulns/:id/edit", (c) => {
    const requestPath = c.req.path;
    const id = parseVulnId(c.req.param("id"));
    if (id === null) return c.html(renderNotFoundPage(requestPath), 404);
    const found = deps.registry.getById(id);
    if (!found.ok) return c.html(renderNotFoundPage(requestPath), 404);
    const { vuln } = found.value;
    if (vuln.status === "closed") {
      return c.html(
        renderClosedPage({ vuln, closedOn: closedOnOf(found.value), requestPath }),
        400,
      );
    }
    return c.html(
      renderVulnFormPage({
        mode: "edit",
        vuln,
        sourceLabel: deps.sources.getSource(vuln.source)?.label ?? vuln.source,
        requestPath,
        values: editDefaults(vuln),
      }),
    );
  });

  // W4
  app.post("/vulns/:id", async (c) => {
    const requestPath = c.req.path;
    const today = deps.clock.today();
    const id = parseVulnId(c.req.param("id"));
    if (id === null) return c.html(renderNotFoundPage(requestPath), 404);
    const found = deps.registry.getById(id);
    if (!found.ok) return c.html(renderNotFoundPage(requestPath), 404);
    const { vuln } = found.value;
    const renderClosed = () =>
      c.html(renderClosedPage({ vuln, closedOn: closedOnOf(found.value), requestPath }), 400);
    // FS5：先擋已關閉，不驗證表單、不寫入。
    if (vuln.status === "closed") return renderClosed();

    const body = await readForm(c);
    const renderErrors = (errors: FieldErrors, ruleReasons: StatusWorkflowReason[]) =>
      c.html(
        renderVulnFormPage({
          mode: "edit",
          vuln,
          sourceLabel: deps.sources.getSource(vuln.source)?.label ?? vuln.source,
          requestPath,
          values: formValuesFrom(body),
          errors: buildErrorView(errors, ruleReasons, today),
        }),
        400,
      );

    const parsed = parseEditForm(body);
    if (!parsed.ok) return renderErrors(parsed.errors, []);

    const updated = deps.registry.update(id, parsed.value, today);
    if (!updated.ok) {
      if (updated.reason === "not_found") return c.html(renderNotFoundPage(requestPath), 404);
      if (updated.reason === "closed_locked") return renderClosed();
      const reasons = updated.reasons ?? [updated.reason];
      return renderErrors(toFieldErrors(updated.fields), ruleReasonsOf(reasons));
    }
    // FS12：相對於 /vulns/<id> 解析為 /vulns/<id>。
    return c.redirect(buildNoticeUrl({ notice: "updated" }, String(id)), 303);
  });
}
