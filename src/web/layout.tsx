/**
 * 共同版面：跳到主要內容、頁首字標與導覽列、置中主體、訊息區種類
 * （261214-ui-style-refresh：FR2.1～FR2.3、FR3.1、FR5.1～FR5.4、FR8.1、FR9.1、NFR3）。
 * 所有文字以 {value} 輸出（Hono JSX 預設跳脫），不使用 raw()（NFR4.1）；
 * 不用 inline style、<style> 或 JavaScript（CSP，NFR2）。
 * 指向本站的網址一律是由 requestPath 算出的相對網址，轉址網址下也能載入（FR9.1）。
 * U2 u2-shared-layout：導覽改用 SiteNav（R1、NFR4.13、NFR8.9）；NoticeArea 加可選標題與
 * 螢幕閱讀器前綴（R2、NFR4.11、NFR8.4、NFR8.8）；只依參數渲染（NFR10.7）。
 * 261217-agent-chat（Issue #49 FR10.2）：可選的 scripts 只給「漏洞分析代理」頁載入外部 JS；
 * 沒傳時輸出不變，其他頁面仍不含 <script。
 */
import { html } from "hono/html";
import type { Child } from "hono/jsx";
import { SiteNav, type NavItem } from "./components";
import { rootPrefix } from "./paths";

export type { NavItem } from "./components";

/** 在頁面前加上 DOCTYPE（讓瀏覽器以標準模式顯示）；頁面本身仍由 JSX 跳脫輸出。 */
export function renderDocument(page: Child) {
  return html`<!DOCTYPE html>${page}`;
}

export function Layout({
  title,
  requestPath,
  current,
  scripts,
  children,
}: {
  title: string;
  /** 目前請求的路徑（`c.req.path`），用來算出相對網址前綴（FR9.1）。 */
  requestPath: string;
  current?: NavItem;
  /** 外部 JS 的相對網址，在 </body> 前以 defer 載入（agent-chat FR10.2）；不支援 inline script。 */
  scripts?: readonly string[];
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
            <SiteNav current={current} prefix={prefix} />
          </div>
        </header>
        <main id="main" class="site-main">
          <div class="container">{children}</div>
        </main>
        {scripts?.map((src) => (
          <script src={src} defer></script>
        ))}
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
 * 第一個子節點是只給螢幕閱讀器的前綴（R2.3、NFR8.4）；有 title 時接著粗體標題（R2.2）。
 */
const noticePrefix: Record<NoticeTone, string> = {
  success: "成功：",
  warning: "提醒：",
  error: "錯誤：",
};

export function NoticeArea({
  lines,
  tone = "success",
  title,
}: {
  lines: readonly string[];
  tone?: NoticeTone;
  /** 粗體標題（可選）。 */
  title?: string;
}) {
  if (lines.length === 0) return null;
  return (
    <div
      class={`notice notice-${tone}`}
      data-testid="notice"
      role={tone === "error" ? "alert" : "status"}
    >
      <span class="visually-hidden">{noticePrefix[tone]}</span>
      {title ? (
        <p class="notice-title">
          <strong>{title}</strong>
        </p>
      ) : null}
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
