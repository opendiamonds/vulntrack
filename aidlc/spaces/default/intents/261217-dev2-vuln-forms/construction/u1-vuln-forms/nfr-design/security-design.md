# 安全設計：u1-vuln-forms

對應 `security-requirements.md`（NFR1.1～NFR7.1）；流程見 `functional-spec.md`，介面見 `contract-summary.md`。

## 1. 輸入驗證（NFR1.1、NFR1.2、NFR1.5）

- **單一入口**：表單本文只在路由讀一次，交給一個 zod schema（新增與編輯各一個，共用欄位定義）。schema 只挑出已知欄位，其他欄位（含編輯時的 `source`、`sourceUrl`、`status`）不進入結果，因此無法被傳到登錄層。
- **前處理**：字串先去除前後空白；空字串對選填欄位轉成 null。字數以 Unicode 字元計算（`[...s].length`），上限見 `frontend-components.md`（標題 200、受影響系統與處理人 100、來源連結 2000）。
- **列舉**：嚴重度、曝露、攻擊程式、來源都用列舉比對；不在清單內一律 `invalid_format`。
- **網址**：來源連結必須能被 URL 解析，且協定為 `http:` 或 `https:`；`javascript:`、`data:` 等拒絕。
- **日期**：必須是有效的 `YYYY-MM-DD`（重新組回字串後要相同，擋掉 2026-02-30）；晚於今天交給登錄層回 `discovered_after_today`（新增與編輯一致）。
- **重複欄位**：同名欄位送多次時取第一個值（Hono 預設），不報錯。
- **本文無法解析**：讀表單失敗時當成全部欄位空白，走一般驗證失敗（400），不回 500。

## 2. 路徑參數（NFR2.1）

- `:id` 以既有 `parseVulnId` 解析；不是正整數或超出範圍 → 既有 404 頁，不呼叫登錄。

## 3. 狀態限制的縱深防禦（NFR1.6）

- 路由在驗證表單之前先判斷 `status === "closed"`，回 400 S3-closed。
- `VulnRegistry.update` 在步驟 2 再判斷一次（契約 C7），即使有其他呼叫端也擋得住。
- 編輯不改 `status`、`source`、`sourceUrl`、`sourceKey`、Issue 欄位：更新語句只列出 9 個允許的欄位（7 個可編輯欄位與 `priority`、`dueDate`）。

## 4. SQL（NFR1.3）

- 只用 Drizzle 的查詢產生器（`update().set().where(eq(id))`），值一律為參數；不寫原始 SQL 字串。

## 5. 輸出跳脫與 XSS（NFR1.4、NFR7.1）

- 所有使用者資料以 JSX 表達式輸出，由 Hono JSX 跳脫；不使用 `raw` 或 `dangerouslySetInnerHTML`。
- 表單 `value` 屬性同樣經跳脫；來源連結在唯讀顯示時沿用既有 `externalLink.tsx`（只對 http/https 產生連結）。
- 不加任何 `<script>`；現行 CSP（`script-src 'none'`、`form-action 'self'`）不變。錯誤摘要的焦點以 `autofocus` 屬性達成，不需腳本。

## 6. 重導（NFR2.2）

- 成功時 `Location` 只由數字 id 與固定通知代碼組成，不含任何使用者輸入，因此沒有開放式重導。
- 使用相對網址，與 `rootPrefix` 的相對網址設計一致（網址前綴的轉址環境下仍正確）：
  - `POST /vulns` → `vulns/<id>?notice=created`，相對於 `/vulns` 解析為 `/vulns/<id>`。
  - `POST /vulns/<id>` → `<id>?notice=updated`，相對於 `/vulns/<id>` 解析為 `/vulns/<id>`。
  - 測試比對完整的 `Location` 值，並以 `new URL(location, requestUrl)` 驗證解析結果；路徑結尾多一個 `/`（例如 `POST /vulns/5/`）不屬於本工作的路由，會由既有 404 路由接走，也加一個測試確認。
- 已有先例：`src/securityAgent/web/routes.tsx` 以 `./…` 相對網址 303 重導。

## 7. 記錄（NFR3.1）

- 本 Unit 不新增任何 log。程式錯誤交給既有 `app.onError`（只記錄錯誤類別與路由樣式）。

## 8. 已接受的風險

- **跨站請求偽造（CSRF）**：伺服器只監聽 127.0.0.1，只擋住其他電腦的連線；使用者瀏覽器中開啟的惡意網頁仍可能對本機送出跨站表單 POST。考量本機單人、虛構資料的工作坊情境，沿用 `src/app.ts` 已記錄的接受風險，不加 CSRF token；需要時在 `app.ts` 加只檢查 POST 的 middleware（例如檢查 `Origin`）。
- **請求本文大小**：不另設上限；欄位長度由 zod 擋下，本機單人使用不考慮大量本文攻擊。
- **連按兩次**：可能建立兩筆（需求 A4）。
