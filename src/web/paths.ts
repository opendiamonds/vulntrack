/**
 * 相對網址前綴（261214-ui-style-refresh：FR9.1）。
 * 程式編輯器的轉址網址（例如 `https://…/code/ports/3000/`）會去掉前綴再轉給本服務，
 * 頁面若用 `/style.css` 這類從根目錄開始的網址，瀏覽器會跑出轉址範圍。
 * 因此頁面中指向本站的網址一律由目前請求路徑算出相對前綴。
 */

/**
 * 依請求路徑的層數回傳回到網站根目錄的相對前綴。
 * `/`、`/sync` → `./`；`/vulns/1`、`/vulns/` → `../`；`/a/b/c` → `../../`。
 * 結尾的 `/` 視為多一層。查詢參數不屬於路徑，呼叫端傳入的是 `c.req.path`。
 */
export function rootPrefix(requestPath: string): string {
  const slashCount = requestPath.split("/").length - 1;
  const depth = Math.max(slashCount - 1, 0);
  return depth === 0 ? "./" : "../".repeat(depth);
}
