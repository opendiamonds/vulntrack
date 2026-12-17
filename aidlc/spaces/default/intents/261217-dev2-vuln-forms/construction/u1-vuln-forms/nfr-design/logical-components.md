# 邏輯元件：u1-vuln-forms

所有元件都在同一個 Node.js 程序內（本機 `npm run dev`），沒有服務邊界或網路呼叫；失敗範圍就是單一請求。依 `components.md`、`contract-summary.md` 與本 Unit 的 `security-design.md`、`performance-design.md`。

| 邏輯元件 | 位置（預計） | 擁有者 | 套用的 NFR 設計 | 失敗影響 |
|---|---|---|---|---|
| 表單路由 | `src/web/routes/vulnForm.tsx` | Dev 2 | 驗證入口、已關閉先擋、相對重導、400／404 | 單一請求回 400／404；程式錯誤由 `app.onError` 回 500 |
| 表單 schema 與訊息 | `src/web/vulnForm/`（schema、訊息、畫面元件） | Dev 2 | zod 驗證、跳脫輸出、無障礙屬性、繁中訊息 | 無狀態 |
| StatusWorkflow.checkEdit | `src/status/statusWorkflow.ts` | Dev 2 | 純函式、表格式測試 | 無狀態 |
| VulnRegistry.update | `src/registry/vulnRegistry.ts` | Dev 1 檔案、Dev 2 維護 | 已關閉再擋一次、參數化更新、只更新允許欄位 | 拒絕時不寫入；寫入是單一語句，不會半套更新 |
| 共用契約 | `src/contracts/registry.ts`、`statusWorkflow.ts`、`notices.ts` | Dev 1 | 只新增 | 型別錯誤由 `tsc` 擋下 |
| 導覽列與詳細頁 | `src/web/layout.tsx`、`src/web/routes/detail.tsx` | Dev 1 | 只新增入口、按鈕與成功通知 | 只影響顯示 |
| 路由註冊 | `src/app.ts` | Dev 1 | `/vulns/new` 在詳細頁前、編輯路由在 404 前 | 順序錯會讓路由被吃掉，由路由測試擋下 |
| 資料庫 | `data/app.db`（SQLite） | Dev 1 | 不改結構 | — |

共用資源只有 SQLite 連線與 `AppDeps`（時鐘、登錄、logger），沿用既有組裝方式。
