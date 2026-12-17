/**
 * S6「找不到這筆漏洞」（U3：AC6.3.2、functional-spec.md W2、NFR4.9、NFR4.10、NFR8.3）。
 * 呼叫端回 HTTP 404。U3 的詳細頁、萬用路由，以及之後 U6、U7、U13 的路由共用。
 * requestPath 只用來算相對網址前綴（rootPrefix 只輸出 `./` 或 `../` 的重複），
 * 網址中的任何文字都不輸出到頁面上（不回顯）。找不到是預期中的情況，不寫 log。
 */
import { Layout, renderDocument } from "./layout";
import { rootPrefix } from "./paths";

export function renderNotFoundPage(requestPath: string) {
  return renderDocument(
    <Layout title="找不到這筆漏洞" requestPath={requestPath}>
      <h1>找不到這筆漏洞</h1>
      <p>它可能從未存在，或網址打錯了。</p>
      <p>
        <a href={rootPrefix(requestPath)} data-testid="not-found-back-link">
          回漏洞列表
        </a>
      </p>
    </Layout>,
  );
}
