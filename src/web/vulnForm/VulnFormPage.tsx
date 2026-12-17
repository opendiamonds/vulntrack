/**
 * S4 新增漏洞、S3 編輯漏洞／補齊分級、S3-closed 已關閉不能編輯的畫面（Issue #12：
 * US6.1 AC6.1.2、AC6.1.3、AC6.1.10，US6.2 AC6.2.3、AC6.2.5，US2.3 AC2.3.4；
 * frontend-components.md、refined-mockups mockups.md、interaction-spec.md、NFR5、NFR7）。
 * - 所有文字以 JSX 插值輸出（Hono JSX 預設跳脫），不使用 raw()；不寫前端 JavaScript（CSP）。
 * - 表單 action 與連結由 rootPrefix(requestPath) 組出；驗證失敗重新顯示時傳入的是實際的 POST 路徑。
 * - 錯誤摘要以 autofocus 讓焦點落在摘要上，不需腳本。
 */
import type { Child } from "hono/jsx";
import {
  severities,
  severityLabels,
  triStateLabels,
  triStates,
  type IsoDate,
  type Vulnerability,
} from "../../contracts/domain";
import { ExternalLink } from "../externalLink";
import { Layout, renderDocument } from "../layout";
import { rootPrefix } from "../paths";
import { closedLockedMessage, fieldLabels, type FormErrorView } from "./messages";
import { createTriStates, type FormField, type FormValues } from "./schema";

export interface SourceOption {
  code: string;
  label: string;
}

export type VulnFormMode =
  | { mode: "create"; sourceOptions: readonly SourceOption[] }
  | { mode: "edit"; vuln: Vulnerability; sourceLabel: string };

export type VulnFormPageProps = VulnFormMode & {
  requestPath: string;
  values: FormValues;
  errors?: FormErrorView;
};

interface ChoiceOption {
  value: string;
  label: string;
}

const noErrors: FormErrorView = { summary: [], fieldMessages: {} };

function fieldId(field: FormField): string {
  return `field-${field}`;
}

function errorId(field: FormField): string {
  return `${field}-error`;
}

/** 錯誤欄位的 aria 屬性（加在控制項或 radio 群組的 fieldset 上）。 */
function invalidProps(field: FormField, errors: FormErrorView) {
  const invalid = errors.fieldMessages[field] !== undefined;
  return {
    "aria-invalid": invalid ? "true" : undefined,
    "aria-describedby": invalid ? errorId(field) : undefined,
  };
}

function FieldError({ field, errors }: { field: FormField; errors: FormErrorView }) {
  const message = errors.fieldMessages[field];
  if (message === undefined) return null;
  return (
    <p class="form-error" id={errorId(field)} data-testid={`vuln-form-${field}-error`}>
      <span aria-hidden="true">✕</span> {message}
    </p>
  );
}

export function ErrorSummary({ errors }: { errors: FormErrorView }) {
  if (errors.summary.length === 0) return null;
  return (
    <div class="form-summary" role="alert" data-testid="vuln-form-error-summary">
      <h2 tabindex={-1} autofocus>
        <span aria-hidden="true">✕</span> {`有 ${errors.summary.length} 個欄位需要修正`}
      </h2>
      <ul>
        {errors.summary.map((item) => (
          <li>
            {item.target === undefined ? (
              `${item.label}：${item.message}`
            ) : (
              <a href={`#${fieldId(item.target)}`}>{`${item.label}：${item.message}`}</a>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function TextField({
  field,
  label,
  type = "text",
  values,
  errors,
  hint,
}: {
  field: FormField;
  label: string;
  type?: "text" | "date" | "url";
  values: FormValues;
  errors: FormErrorView;
  hint?: string;
}) {
  const invalid = errors.fieldMessages[field] !== undefined;
  return (
    <div class="form-field">
      <label for={fieldId(field)}>{label}</label>
      <FieldError field={field} errors={errors} />
      <input
        id={fieldId(field)}
        name={field}
        type={type}
        value={values[field] ?? ""}
        class={invalid ? "form-field--invalid" : undefined}
        data-testid={`vuln-form-${field}-input`}
        {...invalidProps(field, errors)}
      />
      {hint !== undefined && <p class="form-hint">{hint}</p>}
    </div>
  );
}

export function RadioGroup({
  field,
  legend,
  options,
  selected,
  errors,
  hint,
}: {
  field: FormField;
  legend: string;
  options: readonly ChoiceOption[];
  selected: string | undefined;
  errors: FormErrorView;
  hint?: string;
}) {
  const invalid = errors.fieldMessages[field] !== undefined;
  return (
    <fieldset
      id={fieldId(field)}
      class={invalid ? "form-choice-group form-field--invalid" : "form-choice-group"}
      data-testid={`vuln-form-${field}-group`}
      {...invalidProps(field, errors)}
    >
      <legend>{legend}</legend>
      <FieldError field={field} errors={errors} />
      {hint !== undefined && <p class="form-hint">{hint}</p>}
      {options.map((option) => (
        <span class="form-choice">
          <input
            type="radio"
            id={`${fieldId(field)}-${option.value}`}
            name={field}
            value={option.value}
            checked={option.value === selected}
            data-testid={`vuln-form-${field}-${option.value}`}
          />
          <label for={`${fieldId(field)}-${option.value}`}>{option.label}</label>
        </span>
      ))}
    </fieldset>
  );
}

export function ReadOnlySource({
  vuln,
  sourceLabel,
}: {
  vuln: Vulnerability;
  sourceLabel: string;
}) {
  return (
    <dl class="form-readonly" data-testid="vuln-form-readonly-source">
      <dt>來源</dt>
      <dd>{sourceLabel}</dd>
      <dt>來源連結</dt>
      <dd>
        {vuln.sourceUrl === null || vuln.sourceUrl === "" ? (
          "無"
        ) : (
          <ExternalLink url={vuln.sourceUrl} label={vuln.sourceUrl} />
        )}
      </dd>
    </dl>
  );
}

const severityOptions: readonly ChoiceOption[] = severities.map((value) => ({
  value,
  label: severityLabels[value],
}));
const createTriStateOptions: readonly ChoiceOption[] = createTriStates.map((value) => ({
  value,
  label: triStateLabels[value],
}));
const editTriStateOptions: readonly ChoiceOption[] = triStates.map((value) => ({
  value,
  label: triStateLabels[value],
}));

export const severityBlankHint = "這筆漏洞還沒有嚴重度；選了之後就不能再清空";
export const triageHint = "說明：兩欄都選「是」或「否」，且有嚴重度，才會算出優先級。";

function VulnForm(props: VulnFormPageProps & { errors: FormErrorView }) {
  const { requestPath, values, errors } = props;
  const prefix = rootPrefix(requestPath);
  const isCreate = props.mode === "create";
  const action = isCreate ? `${prefix}vulns` : `${prefix}vulns/${props.vuln.id}`;
  const cancelHref = isCreate ? prefix : `${prefix}vulns/${props.vuln.id}`;
  const triStateOptions = isCreate ? createTriStateOptions : editTriStateOptions;
  return (
    <form method="post" action={action} class="card form-card" data-testid="vuln-form">
      <TextField field="title" label={fieldLabels.title} values={values} errors={errors} />
      <TextField
        field="affectedSystem"
        label={fieldLabels.affectedSystem}
        values={values}
        errors={errors}
      />
      <RadioGroup
        field="severity"
        legend={fieldLabels.severity}
        options={severityOptions}
        selected={values.severity}
        errors={errors}
        hint={!isCreate && props.vuln.severity === null ? severityBlankHint : undefined}
      />
      <div class="form-row">
        <RadioGroup
          field="exposure"
          legend={fieldLabels.exposure}
          options={triStateOptions}
          selected={values.exposure}
          errors={errors}
        />
        <RadioGroup
          field="exploitAvailable"
          legend={fieldLabels.exploitAvailable}
          options={triStateOptions}
          selected={values.exploitAvailable}
          errors={errors}
        />
      </div>
      {!isCreate && <p class="form-hint">{triageHint}</p>}
      <TextField
        field="discoveredOn"
        label={fieldLabels.discoveredOn}
        type="date"
        values={values}
        errors={errors}
        hint="格式 YYYY-MM-DD，不能晚於今天"
      />
      <TextField field="assignee" label="處理人（選填）" values={values} errors={errors} />
      {props.mode === "create" ? (
        <>
          <RadioGroup
            field="source"
            legend={fieldLabels.source}
            options={props.sourceOptions.map(({ code, label }) => ({ value: code, label }))}
            selected={values.source}
            errors={errors}
          />
          <TextField
            field="sourceUrl"
            label="來源連結（選填，http:// 或 https:// 開頭）"
            type="url"
            values={values}
            errors={errors}
          />
        </>
      ) : (
        <ReadOnlySource vuln={props.vuln} sourceLabel={props.sourceLabel} />
      )}
      <div class="form-actions">
        <a href={cancelHref} class="form-cancel" data-testid="vuln-form-cancel">
          取消
        </a>
        <button type="submit" class="button-primary" data-testid="vuln-form-submit">
          {isCreate ? "新增" : "儲存"}
        </button>
      </div>
    </form>
  );
}

/** 編輯頁標題：待分級「補齊分級：<標題>」，其他「編輯漏洞：<標題>」（W3）。 */
export function editPageTitle(vuln: Vulnerability): string {
  return vuln.priority === null ? `補齊分級：${vuln.title}` : `編輯漏洞：${vuln.title}`;
}

export function VulnFormPage(props: VulnFormPageProps) {
  const errors = props.errors ?? noErrors;
  const title = props.mode === "create" ? "新增漏洞" : editPageTitle(props.vuln);
  return (
    <Layout
      title={title}
      requestPath={props.requestPath}
      current={props.mode === "create" ? "new" : undefined}
    >
      <h1>{title}</h1>
      <p>所有欄位都必填，標示「選填」的除外。</p>
      <ErrorSummary errors={errors} />
      <VulnForm {...props} errors={errors} />
    </Layout>
  );
}

export function renderVulnFormPage(props: VulnFormPageProps) {
  return renderDocument(<VulnFormPage {...props} />);
}

/** S3-closed：不顯示表單；有關閉日期時顯示，沒有則只顯示訊息與回詳細頁連結（FS5）。 */
export function ClosedNotice({
  vuln,
  closedOn,
  requestPath,
}: {
  vuln: Vulnerability;
  closedOn?: IsoDate;
  requestPath: string;
}) {
  const detailHref = `${rootPrefix(requestPath)}vulns/${vuln.id}`;
  const back: Child = (
    <a href={detailHref} data-testid="vuln-form-closed-back-link">
      回到詳細頁
    </a>
  );
  return (
    <div class="notice notice-error" role="alert" data-testid="vuln-form-closed">
      <p>
        <span aria-hidden="true">✕</span> {closedLockedMessage}
      </p>
      <p>
        {closedOn === undefined ? null : `這筆漏洞已在 ${closedOn} 關閉。`} {back}
      </p>
    </div>
  );
}

export function renderClosedPage({
  vuln,
  closedOn,
  requestPath,
}: {
  vuln: Vulnerability;
  closedOn?: IsoDate;
  requestPath: string;
}) {
  const title = `編輯漏洞：${vuln.title}`;
  return renderDocument(
    <Layout title={title} requestPath={requestPath}>
      <h1>{title}</h1>
      <ClosedNotice vuln={vuln} closedOn={closedOn} requestPath={requestPath} />
    </Layout>,
  );
}
