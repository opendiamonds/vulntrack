/**
 * 趨勢頁 GET /trends 的查詢參數（Issue #19：FR2.2、AC4）。
 * weeks 只接受 4、12、26；缺少或不合法一律退回 12，不回 400 或 500（照 listQuery.ts 的 .catch(undefined) 寫法）。
 */
import { z } from "zod";
import { defaultTrendWeeks, type TrendWeeks } from "../analytics/trends";

export const trendsQuerySchema = z.object({
  weeks: z.enum(["4", "12", "26"]).optional().catch(undefined),
});

export interface TrendsQuery {
  weeks: TrendWeeks;
}

export function parseTrendsQuery(query: Record<string, string | undefined>): TrendsQuery {
  const parsed = trendsQuerySchema.parse(query);
  switch (parsed.weeks) {
    case "4":
      return { weeks: 4 };
    case "12":
      return { weeks: 12 };
    case "26":
      return { weeks: 26 };
    case undefined:
      return { weeks: defaultTrendWeeks };
  }
}
