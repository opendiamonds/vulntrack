/**
 * 列表頁 GET / 的查詢參數（NFR4.3、BR7.1）。每個欄位各自 .catch(undefined)：
 * 單一欄位不合法只忽略那個欄位，不回錯誤、不回 500。
 * U1 只使用訊息相關欄位；篩選欄位（priority、status、source、overdue、untriaged、page）由 U4 加入。
 */
import { z } from "zod";
import { noticeCodes, reasonInUrlValues, type NoticeQuery } from "../contracts/notices";

const nonNegativeInteger = z
  .string()
  .regex(/^\d{1,15}$/)
  .transform(Number)
  .pipe(z.number().int().nonnegative());

export const listQuerySchema = z.object({
  notice: z.enum(noticeCodes).optional().catch(undefined),
  added: nonNegativeInteger.optional().catch(undefined),
  fixed: nonNegativeInteger.optional().catch(undefined),
  reason: z.enum(reasonInUrlValues).optional().catch(undefined),
  sa_unset: z.literal("1").optional().catch(undefined),
});

export interface ListQuery {
  notice: NoticeQuery;
}

export function parseListQuery(query: Record<string, string | undefined>): ListQuery {
  const parsed = listQuerySchema.parse(query);
  return {
    notice: {
      notice: parsed.notice,
      added: parsed.added,
      fixed: parsed.fixed,
      reason: parsed.reason,
      saUnset: parsed.sa_unset === "1" ? true : undefined,
    },
  };
}
