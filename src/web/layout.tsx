/**
 * 共同版面（U1 最小版本；完整樣式與 NoticeBanner 由 U2 補上）。
 * 所有文字以 {value} 輸出（Hono JSX 預設跳脫），不使用 raw()（NFR4.1）。
 */
import { html } from "hono/html";
import type { Child } from "hono/jsx";

/** 在頁面前加上 DOCTYPE（讓瀏覽器以標準模式顯示）；頁面本身仍由 JSX 跳脫輸出。 */
export function renderDocument(page: Child) {
  return html`<!DOCTYPE html>${page}`;
}

export function Layout({ title, children }: { title: string; children?: Child }) {
  return (
    <html lang="zh-Hant">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{`${title}｜VulnTrack`}</title>
        <link rel="stylesheet" href="/style.css" />
      </head>
      <body>
        <header class="site-header">
          <a href="/" class="site-name">
            VulnTrack
          </a>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}

/** 最小訊息區：依 notices.ts 查出的訊息行；沒有訊息時不輸出。 */
export function NoticeArea({ lines }: { lines: readonly string[] }) {
  if (lines.length === 0) return null;
  return (
    <div class="notice" data-testid="notice" role="status">
      {lines.map((line) => (
        <p>{line}</p>
      ))}
    </div>
  );
}

/** 程式錯誤時的一般中文錯誤頁；不顯示錯誤內容（NFR9.3）。 */
export function renderErrorPage() {
  return renderDocument(
    <Layout title="發生錯誤">
      <h1>發生錯誤，請稍後再試</h1>
      <p>
        <a href="/">回到漏洞列表</a>
      </p>
    </Layout>,
  );
}
