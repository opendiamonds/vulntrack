/**
 * AWS Security Agent 報告的解析（FR2.1、FR2.5、FR2.6、AC1.1.4、AC1.2.3、AC3.2.1～AC3.2.3）。
 * 支援 `aws securityagent list-findings --output json` 的輸出格式，以及審查指示約定的
 * plugin 輸出（外層多了 codeReviewId、codeReviewJobId、detailsFailed，finding 多了細節欄位）。
 * 報告內容一律當成不受信任的資料：先檢查大小（1 MB），再解析 JSON，以 zod 驗證。
 */
import { z } from "zod";

export const MAX_REPORT_BYTES = 1024 * 1024;

export const CODE_REVIEW_ID_PATTERN = /^cr-[A-Za-z0-9-]{1,80}$/;
export const CODE_REVIEW_JOB_ID_PATTERN = /^cj-[A-Za-z0-9-]{1,80}$/;

/** 選擇性欄位：型別或格式不符時當成沒有，不讓整份報告被拒收（ADR-005）。 */
function lenient<T extends z.ZodType>(schema: T) {
  return schema.optional().catch(undefined);
}

const lineNumber = z.number().int().min(1).max(10_000_000);

const findingSchema = z.object({
  /** 缺少時那一筆略過並計數，不整份拒收（FR2.5） */
  findingId: z.string().max(200).optional(),
  name: z.string().min(1).max(5000),
  status: z.string().max(50),
  riskLevel: z.string().max(50).optional(),
  riskType: z.string().max(200).optional(),
  confidence: z.string().max(50).optional(),
  createdAt: z.string().max(100),
  // 細節（plugin 以 batch-get-findings 取得，上傳報告可能沒有）；長度由 mapping 截斷
  filePath: lenient(z.string().max(1000)),
  startLine: lenient(lineNumber),
  endLine: lenient(lineNumber),
  remediation: lenient(z.string()),
});

const reportSchema = z.object({
  findingsSummaries: z.array(findingSchema).max(5000),
  codeReviewId: lenient(z.string().regex(CODE_REVIEW_ID_PATTERN)),
  codeReviewJobId: lenient(z.string().regex(CODE_REVIEW_JOB_ID_PATTERN)),
  detailsFailed: lenient(z.boolean()),
});

export type ReportFinding = z.infer<typeof findingSchema>;

export type ReportError = "missing" | "too_large" | "not_json" | "invalid_format";

export type ReportResult =
  | {
      ok: true;
      findings: ReportFinding[];
      codeReviewId?: string;
      codeReviewJobId?: string;
      detailsFailed?: boolean;
    }
  | { ok: false; error: ReportError };

export function parseReport(text: string): ReportResult {
  if (Buffer.byteLength(text, "utf8") > MAX_REPORT_BYTES) {
    return { ok: false, error: "too_large" };
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "not_json" };
  }
  const result = reportSchema.safeParse(data);
  if (!result.success) return { ok: false, error: "invalid_format" };
  const { findingsSummaries, codeReviewId, codeReviewJobId, detailsFailed } = result.data;
  return {
    ok: true,
    findings: findingsSummaries,
    ...(codeReviewId !== undefined && { codeReviewId }),
    ...(codeReviewJobId !== undefined && { codeReviewJobId }),
    ...(detailsFailed !== undefined && { detailsFailed }),
  };
}

/**
 * 讀取表單上傳的報告檔（`FormData.get()` 的值）。先用檔案大小判斷，超過上限就不讀內容。
 * 不依賴 Hono，路由拿到表單後直接呼叫。
 */
export async function readReportUpload(
  value: unknown,
): Promise<{ ok: true; text: string } | { ok: false; error: "missing" | "too_large" }> {
  if (!(value instanceof Blob) || value.size === 0) return { ok: false, error: "missing" };
  if (value.size > MAX_REPORT_BYTES) return { ok: false, error: "too_large" };
  return { ok: true, text: await value.text() };
}

export function reportErrorMessage(error: ReportError): string {
  switch (error) {
    case "missing":
      return "請選擇要上傳的報告檔";
    case "too_large":
      return "檔案超過 1 MB";
    case "not_json":
    case "invalid_format":
      return "檔案不是有效的 AWS Security Agent 報告（JSON）";
  }
}
