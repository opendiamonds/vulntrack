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

/** 導覽列中可標示為「目前頁面」的項目；其他頁面由負責的 Unit 加進來（soc：Issue #18 FR1）。 */
export type NavItem = "list" | "scans" | "soc" | "systems" | "agent";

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
                    href={`${prefix}soc`}
                    aria-current={current === "soc" ? "page" : undefined}
                    data-testid="nav-soc"
                  >
                    SOC 通報
                  </a>
                </li>
                <li>
                  {/* 261217-systems-summary FR5.1、FR5.2 */}
                  <a
                    href={`${prefix}systems`}
                    aria-current={current === "systems" ? "page" : undefined}
                  >
                    受影響系統
                  </a>
                </li>
                <li>
                  {/* 261217-analysis-agent FR1.2：啟用與否都顯示 */}
                  <a
                    href={`${prefix}agent`}
                    aria-current={current === "agent" ? "page" : undefined}
                    data-testid="nav-agent"
                  >
                    漏洞分析代理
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

/**
 * 全站 404 頁（Issue #18 FR6.1）：所有未知路徑與不存在的 SOC 通報共用。
 * 不顯示請求路徑本身；requestPath 只用來算相對網址。
 */
export function renderNotFoundPage(requestPath = "/") {
  return renderDocument(
    <Layout title="找不到頁面" requestPath={requestPath}>
      <h1>找不到頁面</h1>
      <p>這個網址沒有對應的頁面，可能已被移除或網址有誤。</p>
      <p>
        <a href={rootPrefix(requestPath)}>回到漏洞列表</a>
      </p>
    </Layout>,
  );
}
