# 安全需求：u1-vuln-forms

依 `requirements.md` NFR1～NFR7、`functional-spec.md`（FS1～FS14）、`contract-summary.md`（C7、C15）與 codekb `technology-stack.md`。本機單人使用（只監聽 127.0.0.1:3000），沒有登入與授權（需求 A5）。

| ID | 需求 | 驗證方式 |
|---|---|---|
| NFR1.1 | 所有表單輸入在伺服器端以 zod 驗證（必填、長度、列舉、日期、網址），不依賴瀏覽器的 `required`、`maxlength` | 路由測試直接送出不合法值（AC6.1.7、AC6.1.8） |
| NFR1.2 | 來源連結只接受 `http://`、`https://` 開頭的有效網址；`javascript:` 等協定一律拒絕 | 路由測試（AC6.1.4） |
| NFR1.3 | 寫入只經 Drizzle 參數化查詢，不用字串拼接 SQL | 程式審查；`update` 測試 |
| NFR1.4 | 所有輸出經 Hono JSX 預設跳脫；不使用 `dangerouslySetInnerHTML` 或 `raw` | 路由測試：標題含 `<script>` 時以純文字顯示（AC6.1.5） |
| NFR1.5 | 編輯時忽略送來的 `source`、`sourceUrl`、`status` 與任何未知欄位，避免以表單繞過狀態流程 | 路由測試（AC6.2.3） |
| NFR1.6 | 已關閉的漏洞在路由與 `update` 兩層都擋下（縱深防禦） | 路由與 `update` 測試（AC6.2.5） |
| NFR2.1 | 驗證失敗與規則拒絕一律回 400（本工作選 400，不用 409）；找不到回 404；任何表單錯誤都不回 500 | 路由測試（AC6.1.3、AC6.2.4～AC6.2.6） |
| NFR2.2 | 成功回 303 並導向相對網址；不使用請求內容組成導向網址（只用數字 id 與固定通知代碼），避免開放式重導 | 路由測試檢查 `Location` |
| NFR3.1 | 表單內容（標題、受影響系統、處理人、來源連結）不寫入 log；程式錯誤只記錄錯誤類別與路由樣式（沿用 `app.onError`） | 程式審查 |
| NFR7.1 | 不加任何前端腳本，與現行 CSP（`script-src 'none'`、`form-action 'self'`）相容；表單 `action` 為同站相對網址 | 路由測試檢查表單 `action`；不修改 CSP |

## 已接受的風險

- 跨站請求偽造（CSRF）：沿用 `src/app.ts` 已記錄的接受風險（本機單人、只監聽 127.0.0.1）；本工作不加 CSRF token。
- 連按兩次新增可能建立兩筆（需求 A4）。
