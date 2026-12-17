/**
 * 外部連結（U3：AC6.3.1、NFR4.5、NFR4.6、NFR4.7、NFR8.3；security-design.md 第 4 節）。
 * 只有 `http://` 或 `https://` 開頭（不分大小寫、不去除前後空白）才輸出成連結，
 * 其他值（例如 `javascript:`、前導空白）以純文字顯示。文字一律以 JSX 插值輸出（自動跳脫）。
 * 來源連結與 Issue 連結共用；U13 的 Issue 區塊沿用。
 */

/** 瀏覽器會先去掉前導空白再解讀 href，所以這裡刻意不 trim。 */
const safeExternalUrl = /^https?:\/\//i;

export function ExternalLink({ url, label }: { url: string; label: string }) {
  if (!safeExternalUrl.test(url)) return <span>{label}</span>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" data-testid="external-link">
      {label} <span aria-hidden="true">↗</span>
      <span class="visually-hidden">（開新分頁）</span>
    </a>
  );
}
