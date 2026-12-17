/**
 * SOC 通報格式、上傳檔案讀取與解析（Issue #18：FR3.1、FR3.4、FR3.5）。
 * 規則依 Issue #18「假設 1」；cveIds 與 keywords 合計至少 1 個，receivedOn 必須是有效的日曆日。
 * 所有函式回結果型別，不丟例外；錯誤說明是固定的繁中文字，不回顯使用者輸入的值。
 */
import { z } from "zod";
import type { SocReport } from "../contracts/soc";
import { isIsoDate } from "../dates";

export const socSeverities = ["Critical", "High", "Medium", "Low"] as const;

const CVE_ID_PATTERN = /^CVE-\d{4}-\d{4,}$/;

export const socAdvisorySchema = z
  .object({
    title: z.string().min(1).max(200),
    severity: z.enum(socSeverities).optional(),
    cveIds: z.array(z.string().regex(CVE_ID_PATTERN)).max(20).default([]),
    keywords: z.array(z.string().min(2).max(100)).max(20).default([]),
  })
  .superRefine((advisory, context) => {
    if (advisory.cveIds.length + advisory.keywords.length === 0) {
      context.addIssue({ code: "custom", message: "match_terms_required" });
    }
  });

export const socReportSchema = z.object({
  reportId: z.string().min(1).max(100),
  // 含月份天數檢查（例如不接受 2026-13-40、2026-02-30）。
  receivedOn: z.string().refine(isIsoDate),
  source: z.string().min(1).max(100),
  advisories: z.array(socAdvisorySchema).min(1).max(100),
});

/** 上傳檔案大小上限（FR3.5）：1 MB。 */
export const SOC_REPORT_MAX_BYTES = 1_048_576;

export type SocUploadResult =
  { ok: true; text: string } | { ok: false; reason: "missing_file" | "too_large" };

export type SocParseResult =
  | { ok: true; report: SocReport }
  | { ok: false; reason: "not_json" }
  | { ok: false; reason: "invalid"; message: string };

/**
 * 取出上傳檔案的文字（FR3.4、FR3.5）。
 * 沒有選檔（瀏覽器會送出檔名空白、0 byte 的檔案）或不是 Blob 時回 missing_file；
 * 超過上限時回 too_large，這時不讀取內容。
 */
export async function readSocUpload(value: unknown): Promise<SocUploadResult> {
  if (!(value instanceof Blob)) return { ok: false, reason: "missing_file" };
  if (value instanceof File && value.name === "" && value.size === 0) {
    return { ok: false, reason: "missing_file" };
  }
  if (value.size > SOC_REPORT_MAX_BYTES) return { ok: false, reason: "too_large" };
  return { ok: true, text: await value.text() };
}

/** 把 zod 的欄位路徑寫成 `advisories[0].keywords[1]` 這種形式；路徑只來自 schema，不含輸入值。 */
function formatPath(path: readonly PropertyKey[]): string {
  let text = "";
  for (const segment of path) {
    if (typeof segment === "number") {
      text += `[${segment}]`;
    } else {
      text += text === "" ? String(segment) : `.${String(segment)}`;
    }
  }
  return text;
}

/** 依第一個錯誤的欄位路徑查固定的繁中說明；不回顯使用者輸入的值（FR3.4）。 */
export function describeSocIssue(issue: { code: string; path: readonly PropertyKey[] }): string {
  const { path } = issue;
  if (path.length === 0) return "通報內容必須是 JSON 物件";
  const last = path[path.length - 1];
  const isElement = typeof last === "number";
  const key = isElement ? path[path.length - 2] : last;
  const fieldPath = formatPath(isElement ? path.slice(0, -1) : path);
  const elementPath = formatPath(path);
  switch (key) {
    case "reportId":
      return "reportId 必須是 1～100 字元";
    case "receivedOn":
      return "receivedOn 必須是 YYYY-MM-DD 日期";
    case "source":
      return "source 必須是 1～100 字元";
    case "advisories":
      if (isElement) {
        return issue.code === "custom"
          ? `${elementPath} 的 cveIds 與 keywords 合計至少要有 1 個`
          : `${elementPath} 必須是物件`;
      }
      if (issue.code === "too_small") return "advisories 至少要有 1 筆";
      if (issue.code === "too_big") return "advisories 最多只能有 100 筆";
      return "advisories 必須是陣列";
    case "title":
      return `${fieldPath} 必須是 1～200 字元`;
    case "severity":
      return `${fieldPath} 只能是 Critical、High、Medium 或 Low`;
    case "cveIds":
      return isElement
        ? `${fieldPath} 每個 CVE 編號必須符合 CVE-YYYY-NNNN 格式`
        : `${fieldPath} 必須是最多 20 個 CVE 編號的陣列`;
    case "keywords":
      return isElement
        ? `${fieldPath} 每個比對詞必須是 2～100 字元`
        : `${fieldPath} 必須是最多 20 個比對詞的陣列`;
    default:
      return `${elementPath} 格式不正確`;
  }
}

/** 解析並驗證通報文字（FR3.1、FR3.4）。不丟例外，一律回結果。 */
export function parseSocReport(text: string): SocParseResult {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, reason: "not_json" };
  }
  const parsed = socReportSchema.safeParse(value);
  if (parsed.success) return { ok: true, report: parsed.data };
  const [first] = parsed.error.issues;
  return {
    ok: false,
    reason: "invalid",
    message: first === undefined ? "通報內容格式不正確" : describeSocIssue(first),
  };
}
