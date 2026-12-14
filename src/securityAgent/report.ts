/**
 * AWS Security Agent 報告的解析（FR4.11、AC1.7.3、AC1.7.4）。
 * 支援 `aws securityagent list-findings --output json` 的輸出格式。
 * 報告內容一律當成不受信任的資料：先檢查大小，再以 zod 驗證。
 */
import { z } from "zod";

export const MAX_REPORT_BYTES = 1024 * 1024;

const findingSchema = z.object({
  findingId: z.string().min(1).max(200),
  name: z.string().min(1).max(5000),
  status: z.string().max(50),
  riskLevel: z.string().max(50).optional(),
  riskType: z.string().max(200).optional(),
  confidence: z.string().max(50).optional(),
  createdAt: z.string().max(100),
});

const reportSchema = z.object({
  findingsSummaries: z.array(findingSchema).max(5000),
});

export type ReportFinding = z.infer<typeof findingSchema>;

export type ReportError = "missing" | "too_large" | "not_json" | "invalid_format";

export type ReportResult =
  { ok: true; findings: ReportFinding[] } | { ok: false; error: ReportError };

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
  return { ok: true, findings: result.data.findingsSummaries };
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
