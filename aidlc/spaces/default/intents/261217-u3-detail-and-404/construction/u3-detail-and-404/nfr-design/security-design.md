# U3 詳細頁與 404：資安設計

> Unit：`u3-detail-and-404`（kind `ui`）。依據：本 Unit 的 `nfr-requirements/security-requirements.md`（NFR3.4、NFR4.5～NFR4.10、NFR9.4）、`tech-stack-decisions.md`（NFR1.12）、`nfr-requirements/reviews/review-01.md`（路由順序的主要意見）、`functional-design/functional-spec.md`（W1～W4、第 6、7 節）、`contract-summary.md`（C2、C7、C15），以及 `main` 上的 `src/app.ts`（`secureHeaders` 的 CSP、`app.onError`）。
> 這是設計文件；程式片段只用來說明決定，完整實作在 Code Generation。

## 1. 防護層次

| 層 | 已有（`main`） | U3 新增 |
|----|----------------|---------|
| 網址輸入 | — | `parseVulnId`：只把正規的正整數交給資料庫（第 2 節） |
| 路由 | `app.onError` 回一般錯誤頁 | 詳細頁、S6、萬用路由與註冊順序（第 3 節） |
| 輸出 | Hono JSX 預設跳脫；CSP `script-src 'none'`、`default-src 'self'` | 外部連結只接受 `http(s)`、`rel="noopener noreferrer"`（第 4 節）；S6 不回顯網址（第 5 節） |
| 機密 | token 藏在 `AppSettings` 閉包 | 詳細頁不碰 GitHub 設定（第 6 節） |
| 紀錄 | `app.onError` 只記錯誤類別與路由樣式 | 404 不記錄（第 6 節） |

CSP 已禁止所有 script，即使跳脫出錯也無法執行 inline script；U3 的跳脫與連結檢查是第一道防線，CSP 是第二道。

## 2. `parseVulnId`（NFR4.8）

放在 `src/web/vulnId.ts`，純函式、不依賴 Hono，U6、U7、U13 共用。

```ts
const pattern = /^[1-9][0-9]{0,15}$/;
export function parseVulnId(raw: string): number | null {
  if (!pattern.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : null;
}
```

- 正規表示式最多 16 位數，先擋掉超長字串；`Number.isSafeInteger` 再擋掉 `9007199254740992` 以上的 16 位數。
- Hono 給的 `:id` 已經過網址解碼；`%31` 會變成 `1`，與 `/vulns/1` 同一筆，這是可接受的（同一筆漏洞，不是不同資料）。
- 不用 `z.coerce.number()`：它接受 `1e3`、`007`、前後空白（`tech-stack-decisions.md`）。

## 3. 路由與註冊順序（NFR1.12、NFR4.10，回應審查的主要意見）

審查以 Hono 的 `app.request()` 實測：`app.all("/vulns/:id/*")` **也會比對 `/vulns/:id` 本身**（含 `POST /vulns/1`）。因此順序是安全的關鍵，設計如下：

| 順序 | 註冊函式（檔案） | 路由 | 所屬 |
|------|------------------|------|------|
| 1 | `registerList`、`registerSync` | `GET /`、`POST /sync` | U1（已有） |
| 2 | （U7）`registerVulnNew` | `GET /vulns/new`、`POST /vulns` | U7，未來 |
| 3 | `registerDetail`（`src/web/routes/detail.tsx`） | `GET /vulns/:id` | U3 |
| 4 | （U6、U7、U13） | `POST /vulns/:id`、`GET /vulns/:id/edit`、`POST /vulns/:id/status`、`POST /vulns/:id/issue` | 未來 |
| 5 | `registerVulnNotFound`（`src/web/routes/vulnNotFound.tsx`） | `app.all("/vulns/:id/*")` | U3 |
| 6 | `serveStatic` | `GET *` | 已有 |

- 萬用路由**必須在 `registerDetail` 之後**，否則 `GET /vulns/1` 會變成 404。
- 萬用路由會接走 `POST /vulns/:id`。這與 `functional-spec.md` W4 第 5 點「`/vulns/:id` 本身 U3 不處理」的字面不同，但結果是安全的：U7 合併前，`POST /vulns/1` 回 404 而不是落到 `serveStatic`；U7 只要把自己的 `POST /vulns/:id` 註冊在第 4 列即可。
- `app.ts` 在第 5 列前加上註解：「後續 Unit 的 `/vulns/:id` 路由註冊在這一行之前」，讓順序規則出現在會改的地方。
- 路由順序以測試把守（第 7 節），不只靠註解。

找不到一律回結果物件 `not_found` → S6；資料庫錯誤不攔截，由既有的 `app.onError` 回一般錯誤頁，回應中沒有錯誤訊息或堆疊（NFR4.10）。

## 4. 外部連結（NFR4.5～NFR4.7）

共用一個小元件 `ExternalLink`（放在 `src/web/externalLink.tsx`），來源連結與 Issue 連結都用它：

```tsx
const safeUrl = /^https?:\/\//i;
export function ExternalLink(props: { url: string; label: string }) {
  if (!safeUrl.test(props.url)) return <span>{props.label}</span>;
  return (
    <a href={props.url} target="_blank" rel="noopener noreferrer">
      {props.label} <span aria-hidden="true">↗</span>
      <span class="visually-hidden">（開新分頁）</span>
    </a>
  );
}
```

- 比對**不去除前後空白**：` https://…` 或 `\thttps://…` 不符合，以純文字顯示（瀏覽器會去掉前導空白再解讀 `href`，所以不能放寬）。大小寫不分，`HTTP://` 可以（回應審查的次要意見）。
- 所有值以 JSX 一般插值輸出；不使用 `raw()`、`html` 樣板的未跳脫插入或 `dangerouslySetInnerHTML`。

## 5. S6 不回顯網址（NFR4.9）

`NotFoundPage` 只收 `requestPath`，而且只用它算 `rootPrefix`（相對網址前綴，例如 `../../`），不把它輸出成文字。`rootPrefix` 只依路徑中 `/` 的數量產生由 `../` 組成的字串，網址的其他字元不會出現在頁面上（回應審查的次要意見）。

## 6. 機密與紀錄（NFR3.4、NFR9.4）

- `registerDetail` 與 `registerVulnNotFound` 只用 `deps.registry` 與 `deps.sources`，不讀 `deps.settings`；token 不可能出現在這兩頁。
- 404 是預期中的情況：兩個路由都不呼叫 `deps.logger`。程式錯誤沿用 `app.onError`，只記錯誤類別與路由樣式（例如 `/vulns/:id`），不記漏洞內容。

## 7. 測試設計

| 需求 | 測試（`test/web/detail.test.ts`、`test/web/vulnId.test.ts`） |
|------|------|
| NFR4.5 | 標題為 `<script>alert(1)</script>`：回應含 `&lt;script&gt;`，不含原始 `<script>alert(1)` |
| NFR4.6 | `sourceUrl` 為 `javascript:alert(1)`、` https://x`（前導空白）時沒有 `href`；`HTTP://GITHUB.COM/x` 有連結 |
| NFR4.7 | Issue 連結帶 `target="_blank"` 與 `rel="noopener noreferrer"` |
| NFR4.8 | 表格式：W3 全部列，加 `9007199254740991`（可）、`9007199254740992`（不可）、20 位數、`1;DROP TABLE` |
| NFR4.9 | `GET /vulns/%3Cb%3Exss%3C%2Fb%3E` 回 404，回應不含 `<b>xss` 也不含 `&lt;b&gt;xss` |
| NFR4.10 | 不存在的 id 回 404 與「找不到這筆漏洞」 |
| NFR1.12 路由順序 | `GET /vulns/1` 200；`POST /vulns/1`、`GET /vulns/1/`、`GET /vulns/1/anything`、`POST /vulns/999/status` 404；`GET /style.css` 200 |
| NFR3.4 | 含 token 的設定下，`GET /vulns/1` 與 `GET /vulns/999` 回應不含 token 字串 |
| NFR9.4 | 用 `test/fakes/fakeLogger.ts`：`GET /vulns/999` 與 `GET /vulns/1/x` 之後，假 logger 沒有任何紀錄（回應審查的次要意見，把 PR 審查改成測試） |

## 8. 沿用、不新增

- **NFR3.2、NFR4.1**（U1）：token 只交給 GitHubClient、Hono JSX 預設跳脫，U3 沿用不改。
- **NFR6.1、NFR6.2**（U1）：只聽 127.0.0.1；CSRF 為已接受的風險。U3 沒有會改資料的請求，萬用路由對 POST 只回 404，不改變這個判斷。
