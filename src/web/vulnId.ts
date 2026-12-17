/**
 * 網址 `:id` 的解析（U3：AC6.3.2、functional-spec.md W3、NFR4.8、NFR10.6）。
 * 純函式、不依賴 Hono；U3 的詳細頁與之後 U6、U7、U13 的 `/vulns/:id` 路由共用。
 * 回 null 表示「當成不存在」，呼叫端一律回 S6（404），不呼叫登錄。
 */

/** 第一位 1～9、後面 0～9，最多 16 位數；先擋掉超長字串、前導 0、小數、指數與空白。 */
const vulnIdPattern = /^[1-9][0-9]{0,15}$/;

export function parseVulnId(raw: string): number | null {
  if (!vulnIdPattern.test(raw)) return null;
  const id = Number(raw);
  // 16 位數仍可能超過 2^53 - 1（例如 9007199254740992），一樣當成不存在。
  return Number.isSafeInteger(id) ? id : null;
}
