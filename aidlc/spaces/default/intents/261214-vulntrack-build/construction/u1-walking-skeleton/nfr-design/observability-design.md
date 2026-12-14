# U1 骨架：可觀測性設計

> Unit：`u1-walking-skeleton`。依據：`nfr-requirements/observability-requirements.md`（NFR9.1～NFR9.3）、`nfr-requirements/security-requirements.md`（NFR3.2）、`functional-design/functional-spec.md`（W1、W3 第 7 步、第 5 節）、`contract-summary.md`（C14 `AppDeps`）、`nfr-design-questions.md` Q3。

本專案不部署，沒有指標收集、分散式追蹤、告警或儀表板，也不設 SLI／SLO；單一程序也不需要 correlation ID。觀測只靠執行 `npm run dev` 的終端機，以及畫面上的結果訊息。

## 1. `Logger` 介面（Q3）

```ts
// 示意：src/contracts/logger.ts
export type LogEvent =
  | { event: 'started'; url: string }
  | { event: 'seeded'; count: number }
  | { event: 'synced'; added: number; fixed: number }
  | { event: 'sync_failed'; reason: GitHubErrorKind | 'github_not_configured' }
  | { event: 'schema_warning'; table: string; column: string }
  | { event: 'app_error'; errorName: string; path: string }
export interface Logger { info(e: LogEvent): void; error(e: LogEvent): void }
```

- 事件是**固定欄位的型別**，沒有自由文字欄位，所以從型別上就放不進 token、處理人姓名、漏洞標題或匯入內容。`app_error` 只帶錯誤類別名稱（例如 `SqliteError`）與路由路徑（`c.req.routePath`，不含查詢參數）。
- `AppDeps` 新增 `logger: Logger` 欄位（C14 的「只新增」）。所有元件只從 deps 取得 logger。
- 後續 Unit 要記錄新事件時，在 `LogEvent` 加一種事件，PR 審查確認沒有加入自由文字欄位。

## 2. 實作

| 實作 | 位置 | 行為 |
|------|------|------|
| 終端機 logger | `src/logger.ts` | 把事件轉成一行繁體中文印出，例如「VulnTrack 已啟動：http://127.0.0.1:3000」「種子資料已載入：10 筆」「同步完成：新增 1 筆」「同步失敗：unauthorized」「程式錯誤：SqliteError（/sync）」。`error` 印到 stderr |
| 假 logger | `test/fakes/fakeLogger.ts` | 把事件收進陣列，供測試檢查 |

不印每個請求（NFR9.1）。

## 3. 使用者看得到的結果（NFR9.3）

- 結果只經 `notice` 代碼顯示，代碼與中文訊息只定義在 `src/contracts/notices.ts`：`sync`（加 `added`、`fixed`，帳號未設定時加 `sa_unset=1` 多顯示一行）、`no_token`、`sync_error`（加 `reason`）。
- 程式錯誤只顯示一般中文錯誤頁「發生錯誤，請稍後再試」，不顯示錯誤內容。

## 驗證

| 項目 | 方式 |
|------|------|
| 同步事件 | 假 client 回成功／`unauthorized` 時，假 logger 各收到一筆 `synced`／`sync_failed` |
| 不含 token | 以含 token 的 `AppSettings` 跑 `POST /sync` 後，把假 logger 收到的事件全部 `JSON.stringify`，不含 token 字串 |
| 錯誤頁 | 讓 `VulnRegistry` 丟錯，`POST /sync` 回 500、內容為一般錯誤頁，假 logger 收到 `app_error` |
