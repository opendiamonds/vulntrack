# U1 骨架：資安設計

> Unit：`u1-walking-skeleton`。依據：`nfr-requirements/security-requirements.md`（NFR3.1～NFR3.3、NFR4.1～NFR4.4、NFR6.1～NFR6.2）、`nfr-requirements/observability-requirements.md`（NFR9.2）、`functional-design/functional-spec.md`（W1～W3、第 5、7、8 節）、`contract-summary.md`（C2、C14、C15）、`nfr-design-questions.md` Q2、Q3。

## 防護層次

VulnTrack 單人在本機使用、沒有登入（`requirements.md` §6），所以不設計驗證與授權。骨架的防護分五層，每一層都在 `createApp` 或單一模組集中處理，後續 Unit 不必各自重做：

```mermaid
flowchart LR
  B[瀏覽器] -->|只能連 127.0.0.1:3000| L1[1. 監聽位址]
  L1 --> L2[2. 安全標頭與 CSP]
  L2 --> L3[3. 輸入驗證 zod]
  L3 --> L4[4. 參數化查詢 Drizzle]
  L4 --> L5[5. 跳脫輸出 Hono JSX]
  S[.env token] -.只交給.-> G[GitHubClient]
```

文字說明：瀏覽器的請求先受監聽位址限制，回應統一加安全標頭；查詢參數經 zod 驗證，資料存取經 Drizzle 參數化查詢，畫面經 Hono JSX 跳脫輸出。token 從 `.env` 讀入後只交給 GitHubClient，不經過其他元件。

## 1. 監聽位址（NFR6.1）

`src/server.ts` 以 `@hono/node-server` 的 `serve` 啟動，`hostname` 固定為 `127.0.0.1`、`port` 固定為 `3000`，不從環境變數讀取，避免被設成 `0.0.0.0`。port 被占用時的處理見 `reliability-design.md`。

## 2. 安全標頭與 CSP（Q2）

在 `createApp` 最前面加 Hono 內建的 `secureHeaders` middleware，所有回應（含 303 重導與錯誤頁）都套用：

| 標頭 | 值 | 作用 |
|------|----|------|
| `Content-Security-Policy` | `default-src 'self'; script-src 'none'; style-src 'self'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'` | 只載入本機的 CSS 與圖片；不執行任何 script（骨架沒有前端程式）；表單只能送回本機 |
| `X-Frame-Options` | `DENY` | 不能被別的網站嵌入框架 |
| `X-Content-Type-Options` | `nosniff` | 瀏覽器不猜測檔案類型 |
| `Referrer-Policy` | `no-referrer` | 點外部連結（例如 Dependabot 警示網址）時不帶出本機網址 |

其餘標頭用 `secureHeaders` 的預設值。`Strict-Transport-Security` 關閉：本機是 http，不需要。

```ts
// 示意：src/app.ts
app.use('*', secureHeaders({
  contentSecurityPolicy: { defaultSrc: ["'self'"], scriptSrc: ["'none'"], formAction: ["'self'"], frameAncestors: ["'none'"] /* … */ },
  strictTransportSecurity: false,
  referrerPolicy: 'no-referrer',
}))
```

後續 Unit 若需要前端 script（目前規劃中沒有），要在 `createApp` 這一處放寬 `script-src`，並在 PR 說明理由。

## 3. 跨站請求偽造（NFR6.2）

不加 `Origin`／`Host` 檢查，維持已接受的風險。CSP 的 `form-action 'self'` 只限制本站頁面的表單去向，**擋不住**別的網站送表單過來，所以不能當成 CSRF 防護。要補上時，在 `createApp` 的 `secureHeaders` 後面加一個只檢查 POST 的 middleware 即可全部套用。

## 4. 輸入驗證（NFR4.3、NFR4.4）

- `GET /` 的查詢參數以一個 zod schema 解析（`src/web/listQuery.ts`），每個欄位各自 `.catch(undefined)`：單一欄位不合法只忽略那個欄位，不回錯誤、不回 500。
- U1 用到的欄位：`notice`（`src/contracts/notices.ts` 的代碼列舉）、`added` 與 `fixed`（非負整數）、`reason`（`401`／`403`／`404`／`timeout`／`other`）、`sa_unset`（只接受 `1`）。U4 在同一個 schema 加篩選欄位。
- 重導網址一律由 `notices.ts` 的函式組出：參數只能是代碼、非負整數與 `sa_unset=1`，以 `URLSearchParams` 編碼，不放入任何使用者或 GitHub 的文字。

## 5. 資料存取（NFR4.2）

只有 `VulnRegistry` 碰資料庫，所有查詢經 Drizzle 的查詢產生器。建表與補欄位需要的 DDL（見 `reliability-design.md`）由程式依 Drizzle schema 組出，表名與欄位名只來自程式內的 schema 定義、不來自外部輸入，並以 SQLite 識別字引號包起來；值一律以參數傳入。

## 6. 輸出跳脫（NFR4.1）

所有頁面用 Hono JSX 產生，文字以 `{value}` 輸出（預設跳脫）。禁止使用 `raw()` 與 `dangerouslySetInnerHTML`；PR 審查時檢查，並以一個測試驗證標題含 `<script>` 時輸出的是跳脫後的文字。

## 7. 機密處理（NFR3.1～NFR3.3、NFR9.2）

- `src/server.ts` 以 `process.loadEnvFile('.env')` 讀入（檔案不存在時捕捉錯誤並繼續）。
- `AppSettings` 在建立時把 token 存在閉包內，`github()` 只回傳 `{ repo }`；token 只傳給 GitHubClient 的建立函式。`AppSettings` 物件沒有可列舉的 token 欄位，`JSON.stringify` 或紀錄時也印不出 token。
- 錯誤頁只顯示一般中文訊息，不顯示錯誤內容。
- 紀錄經 `Logger`（見 `observability-design.md`）；測試以假 logger 收集紀錄並檢查不含 token。
- `.env.example` 只放 `dummy-token-for-skeleton` 與註解：U9 合併後要換成只給示範 repo 的 fine-grained token。

## 驗證

| 項目 | 方式 |
|------|------|
| 安全標頭 | `app.request('/')` 回應含 CSP 與 `X-Frame-Options: DENY` |
| 跳脫 | 標題含 `<script>` 時回應內容為跳脫後的文字 |
| 查詢參數 | `/?notice=unknown&added=-1` 回 200 且無訊息；`/?notice=sync&added=1&fixed=0&sa_unset=1` 顯示兩行訊息 |
| 重導網址 | `POST /sync` 的 `Location` 只含已知代碼與數字 |
| token | `GET /`、`POST /sync` 的回應內容與假 logger 收集到的紀錄都不含 token 字串 |
