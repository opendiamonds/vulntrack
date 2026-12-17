/**
 * 新增與編輯漏洞表單的 zod 驗證（Issue #12：US6.1 AC6.1.3、AC6.1.4、AC6.1.5、AC6.1.7、AC6.1.8，
 * US6.2 AC6.2.2、AC6.2.3，US2.3 AC2.3.2、AC2.3.4；functional-spec FS1～FS3、
 * security-design 第 1 節、NFR1.1、NFR1.2、NFR1.5）。
 * - 只接受字串值：Hono 解析後的值若不是字串（例如 File）一律當成未填。
 *   同名欄位送多次時，只看 Hono 解析後留下的單一值，不另處理。
 * - 先去除前後空白再驗證；字數以 Unicode 字元（code point）計算，剛好上限通過。
 * - 只挑出已知欄位；其他欄位（含編輯時的 source、sourceUrl、status）不進入結果。
 * - 錯誤只回原因代碼，繁中訊息在 messages.ts。發現日期晚於今天交給登錄層判斷（新增與編輯一致）。
 */
import { z } from "zod";
import { severities, triStates, type TriState } from "../../contracts/domain";
import type { EditVulnInput, NewVulnerabilityInput } from "../../contracts/registry";
import type { ValidationReason } from "../../contracts/result";
import { isIsoDate } from "../../dates";

/** 表單欄位，依畫面由上到下的順序（錯誤摘要依這個順序列出）。 */
export const formFields = [
  "title",
  "affectedSystem",
  "severity",
  "exposure",
  "exploitAvailable",
  "discoveredOn",
  "assignee",
  "source",
  "sourceUrl",
] as const;
export type FormField = (typeof formFields)[number];

/** 欄位旁可顯示的原因代碼：zod 驗證的三種，加上登錄層與 checkEdit 標在欄位上的原因。 */
export type FieldErrorCode =
  ValidationReason | "discovered_after_today" | "cannot_revert_to_unknown";
export type FieldErrors = Partial<Record<FormField, FieldErrorCode>>;

/** 重新顯示表單用的輸入值（未去除空白，保留使用者送出的原樣）。 */
export type FormValues = Partial<Record<FormField, string>>;

export type FormParseResult<T> = { ok: true; value: T } | { ok: false; errors: FieldErrors };

/** 字數上限（requirements A1）。 */
export const fieldMaxLengths = {
  title: 200,
  affectedSystem: 100,
  assignee: 100,
  sourceUrl: 2000,
} as const;

/** 新增表單可選的來源（FR1.3）；其他值一律 invalid_format。 */
export const manualSourceCodes = ["manual", "aws_security_agent"] as const;
/** 新增時曝露與攻擊程式只有是／否（AC6.1.2）。 */
export const createTriStates = ["yes", "no"] as const satisfies readonly TriState[];

const validationReasons: readonly ValidationReason[] = [
  "required",
  "invalid_format",
  "out_of_range",
];

function isValidationReason(code: string): code is ValidationReason {
  return validationReasons.some((reason) => reason === code);
}

/** 非字串（缺值、File）視為空字串；字串去除前後空白。 */
function trimmedString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function codePointLength(text: string): number {
  return [...text].length;
}

function requiredText(maxLength: number) {
  return z.preprocess(
    trimmedString,
    z.string().superRefine((text, ctx) => {
      if (text === "") ctx.addIssue({ code: "custom", message: "required" });
      else if (codePointLength(text) > maxLength) {
        ctx.addIssue({ code: "custom", message: "out_of_range" });
      }
    }),
  );
}

function optionalText(maxLength: number) {
  return z
    .preprocess(
      trimmedString,
      z.string().superRefine((text, ctx) => {
        if (codePointLength(text) > maxLength) {
          ctx.addIssue({ code: "custom", message: "out_of_range" });
        }
      }),
    )
    .transform((text) => (text === "" ? null : text));
}

/** 空白 → required；不在清單內 → invalid_format。 */
function requiredEnum<const T extends readonly [string, ...string[]]>(values: T) {
  return z.preprocess(
    trimmedString,
    z.enum(values, { error: (issue) => (issue.input === "" ? "required" : "invalid_format") }),
  );
}

/** 編輯時的嚴重度：可省略（null），由登錄層判斷原本有值時不能清空（FS4）。 */
function optionalEnum<const T extends readonly [string, ...string[]]>(values: T) {
  return z
    .preprocess(
      (value) => {
        const text = trimmedString(value);
        return text === "" ? undefined : text;
      },
      z.enum(values, { error: () => "invalid_format" }).optional(),
    )
    .transform((value) => value ?? null);
}

/** 有效的 YYYY-MM-DD（2026-02-30 不合法）。 */
const discoveredOnField = z.preprocess(
  trimmedString,
  z.string().superRefine((text, ctx) => {
    if (text === "") ctx.addIssue({ code: "custom", message: "required" });
    else if (!isIsoDate(text)) ctx.addIssue({ code: "custom", message: "invalid_format" });
  }),
);

const httpUrlPrefix = /^https?:\/\//i;

/** 選填；有填時須為 http:// 或 https:// 開頭、能被 URL 解析的網址。 */
const sourceUrlField = z
  .preprocess(
    trimmedString,
    z.string().superRefine((text, ctx) => {
      if (text === "") return;
      if (codePointLength(text) > fieldMaxLengths.sourceUrl) {
        ctx.addIssue({ code: "custom", message: "out_of_range" });
      } else if (!httpUrlPrefix.test(text) || !URL.canParse(text)) {
        ctx.addIssue({ code: "custom", message: "invalid_format" });
      }
    }),
  )
  .transform((text) => (text === "" ? null : text));

/** 新增與編輯共用的欄位定義。 */
const sharedFields = {
  title: requiredText(fieldMaxLengths.title),
  affectedSystem: requiredText(fieldMaxLengths.affectedSystem),
  discoveredOn: discoveredOnField,
  assignee: optionalText(fieldMaxLengths.assignee),
};

export const createFormSchema = z.object({
  ...sharedFields,
  severity: requiredEnum(severities),
  exposure: requiredEnum(createTriStates),
  exploitAvailable: requiredEnum(createTriStates),
  source: requiredEnum(manualSourceCodes),
  sourceUrl: sourceUrlField,
});

export const editFormSchema = z.object({
  ...sharedFields,
  severity: optionalEnum(severities),
  exposure: requiredEnum(triStates),
  exploitAvailable: requiredEnum(triStates),
});

function isFormField(key: unknown): key is FormField {
  return typeof key === "string" && (formFields as readonly string[]).includes(key);
}

/** zod 錯誤 → { 欄位: 原因代碼 }；每個欄位只取第一個原因。 */
function toFieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (!isFormField(field) || errors[field] !== undefined) continue;
    errors[field] = isValidationReason(issue.message) ? issue.message : "invalid_format";
  }
  return errors;
}

export function parseCreateForm(
  body: Record<string, unknown>,
): FormParseResult<NewVulnerabilityInput> {
  const parsed = createFormSchema.safeParse(body);
  if (!parsed.success) return { ok: false, errors: toFieldErrors(parsed.error) };
  return { ok: true, value: parsed.data };
}

export function parseEditForm(body: Record<string, unknown>): FormParseResult<EditVulnInput> {
  const parsed = editFormSchema.safeParse(body);
  if (!parsed.success) return { ok: false, errors: toFieldErrors(parsed.error) };
  return { ok: true, value: parsed.data };
}

/** 重新顯示用：只取已知欄位的字串值，不去除空白（保留全部輸入，FS13）。 */
export function formValuesFrom(body: Record<string, unknown>): FormValues {
  const values: FormValues = {};
  for (const field of formFields) {
    const value = body[field];
    if (typeof value === "string") values[field] = value;
  }
  return values;
}
