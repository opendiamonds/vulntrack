/**
 * 共同版面：跳到主要內容、頁首字標與導覽列、置中主體、訊息區種類
 * （261214-ui-style-refresh：FR2.1～FR2.3、FR3.1、FR5.1～FR5.4、FR8.1、FR9.1、NFR3）。
 * 所有文字以 {value} 輸出（Hono JSX 預設跳脫），不使用 raw()（NFR4.1）；
 * 不用 inline style、<style> 或 JavaScript（CSP，NFR2）。
 * 指向本站的網址一律是由 requestPath 算出的相對網址，轉址網址下也能載入（FR9.1）。
 */
import { html } from "hono/html";
import type { Child } from "hono/jsx";
import { rootPrefix } from "./paths";

/** 在頁面前加上 DOCTYPE（讓瀏覽器以標準模式顯示）；頁面本身仍由 JSX 跳脫輸出。 */
export function renderDocument(page: Child) {
  return html`<!DOCTYPE html>${page}`;
}

/**
 * 導覽列中可標示為「目前頁面」的項目；其他頁面由負責的 Unit 加進來。
 * "new"（新增漏洞）由 261217-dev2-vuln-forms（Issue #12：AC6.1.9、FR5.1）新增。
 */
export type NavItem = "list" | "scans" | "new";

export function Layout({
  title,
  requestPath,
  current,
  children,
}: {
  title: string;
  /** 目前請求的路徑（`c.req.path`），用來算出相對網址前綴（FR9.1）。 */
  requestPath: string;
  current?: NavItem;
  children?: Child;
}) {
  const prefix = rootPrefix(requestPath);
  return (
    <html lang="zh-Hant">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{`${title}｜VulnTrack`}</title>
        <link rel="stylesheet" href={`${prefix}style.css`} />
      </head>
      <body>
        <a href="#main" class="skip-link">
          跳到主要內容
        </a>
        <header class="site-header">
          <div class="site-header-inner">
            <a href={prefix} class="site-name">
              VulnTrack
            </a>
            <nav class="site-nav" aria-label="主要導覽">
              <ul>
                <li>
                  <a href={prefix} aria-current={current === "list" ? "page" : undefined}>
                    漏洞列表
                  </a>
                </li>
                <li>
                  <a
                    href={`${prefix}scans`}
                    aria-current={current === "scans" ? "page" : undefined}
                  >
                    掃描
                  </a>
                </li>
                <li>
                  <a
                    href={`${prefix}vulns/new`}
                    aria-current={current === "new" ? "page" : undefined}
                    data-testid="nav-new-vuln"
                  >
                    新增漏洞
                  </a>
                </li>
              </ul>
            </nav>
          </div>
        </header>
        <main id="main" class="site-main">
          <div class="container">{children}</div>
        </main>
      </body>
    </html>
  );
}

/** 訊息區的種類（FR5.1）：成功、需要注意、錯誤。 */
export type NoticeTone = "success" | "warning" | "error";

/**
 * 訊息區：依 notices.ts 查出的訊息行；沒有訊息時不輸出。
 * 種類以根元素 class 表示，錯誤用 role="alert"，其他用 role="status"（FR5.3）。
 * 根元素內不巢狀 <div>，每行是不帶屬性的 <p>（NFR3）。
 */
export function NoticeArea({
  lines,
  tone = "success",
}: {
  lines: readonly string[];
  tone?: NoticeTone;
}) {
  if (lines.length === 0) return null;
  return (
    <div
      class={`notice notice-${tone}`}
      data-testid="notice"
      role={tone === "error" ? "alert" : "status"}
    >
      {lines.map((line) => (
        <p>{line}</p>
      ))}
    </div>
  );
}

/**
 * 程式錯誤時的一般中文錯誤頁；不顯示錯誤內容（NFR9.3）。
 * requestPath 是出錯的請求路徑，讓樣式表與「回到漏洞列表」用正確的相對網址（FR9.1）。
 */
export function renderErrorPage(requestPath = "/") {
  return renderDocument(
    <Layout title="發生錯誤" requestPath={requestPath}>
      <h1>發生錯誤，請稍後再試</h1>
      <p>
        <a href={rootPrefix(requestPath)}>回到漏洞列表</a>
      </p>
    </Layout>,
  );
}
