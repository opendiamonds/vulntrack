# 單元測試說明：漏洞分析代理（Issue #20）

## 測試框架

- Vitest：沿用既有的 `vitest.config.ts`，不新增設定。
- HTTP 測試：
  - 用 `test/helpers/createTestApp.ts` 建立 app，再以 `app.request()` 送請求。
  - 每個測試各用一個獨立的記憶體 SQLite。
  - 用新的 `analysisAgent` 選項指定是否啟用、假 runner、逾時、時鐘與問題編號。
- runner 測試：只用假 exec 與假 workspace，**不執行真正的 `claude`**，也不呼叫 AWS 或 GitHub。測真實 workspace 時，只在測試建立的暫存父目錄下操作。

## 執行這次工作的測試

在 workspace 根目錄執行：

```bash
npx vitest run test/analysisAgent/ test/web/layout.test.ts
```

Step 2 先單獨執行下面這個指令，確認測試執行器可以用：

```bash
npx vitest run test/web/app.test.ts
```

## 預期覆蓋範圍

- 專案不設行覆蓋率門檻，也沒有安裝覆蓋率工具（`team.md`）。
- 最低要求：
  - Issue #20 的 AC1～AC11 每條至少一個測試，涵蓋 FR1～FR6 與 NFR1～NFR4。
  - 每個新元件至少一個正常路徑測試：提示詞、runner、service、store、路由。
- 依 `team.md` 的要求，以下情況每一種都要有測試：
  - 逾時。
  - 每一種失敗分類：`runner_missing`、`runner_failed`、`invalid_output`、`timeout`。
  - 暫存目錄在成功、失敗、逾時之後都被刪除。
- 既有測試要保持全綠，由 Build and Test 跑完整測試確認。

## Mock 與替身

- 假 runner（`test/fakes/`）：可以設定成立即成功、回報指定的失敗、永不結束（測逾時用），並記錄收到的提示詞與呼叫次數。
- 假 exec：記錄 `file`、`args`、`cwd`、`env`、`input`，並依測試回傳 stdout，或回傳帶 `code: "ENOENT"` 的錯誤、非零結束、中止。
- 假 workspace：記錄建立與刪除的目錄。
- service 會回傳 `done` Promise，測試等它完成後再 `GET /agent`，不用 `sleep`。

## 測試資料

- AC3：用 `registry.create(...)` 建立一筆漏洞，處理人為「陳開發」，來源連結為 `https://github.com/example/repo/security/dependabot/1`。
- AC7：回答為 `<script>alert(1)</script>\n**粗體**`。
- AC4：問題分別為 `""`、`"   "`，以及 501 個「字」。
