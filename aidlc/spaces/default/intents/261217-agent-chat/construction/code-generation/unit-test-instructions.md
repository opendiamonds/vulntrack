# 單元測試說明：漏洞分析代理聊天畫面（Issue #49）

## 測試框架

- Vitest：沿用既有的 `vitest.config.ts`，預設環境維持 Node。
- 前端 JS 測試：只有 `test/analysisAgent/agentChat.dom.test.ts` 在檔頭以 `// @vitest-environment jsdom` 使用 jsdom（devDependency，Q2）；其他測試不受影響。
- HTTP 測試：
  - 用 `test/helpers/createTestApp.ts` 建立 app，以 `app.request()` 送請求。
  - 每個測試各用一個獨立的記憶體 SQLite 與記憶體 store。
  - 用既有的 `analysisAgent` 選項指定是否啟用、假 runner、逾時、時鐘與編號。
- **不執行真正的 `claude`**，也不呼叫 AWS 或 GitHub。

## 執行這次工作的測試

在 workspace 根目錄執行：

```bash
npx vitest run test/analysisAgent/ test/web/
```

Step 2 先單獨執行下面這個指令，確認測試執行器可以用：

```bash
npx vitest run test/analysisAgent/service.test.ts
```

## 預期覆蓋範圍

- 專案不設行覆蓋率門檻（`team.md`）。
- 最低要求：
  - Issue #49 的 AC1～AC10 每條至少一個測試，涵蓋 FR1～FR10 與 NFR1～NFR6。
  - 每個新元件或改動的元件至少一個正常路徑測試：store、prompt、service、頁面路由、JSON API、前端 JS。
- 以下情況每一種都要有測試：
  - 四種失敗類別在 API 與前端的呈現。
  - 忙碌 409、對話已滿 409、驗證失敗 400、非 JSON 415、跨站 403、關閉 403、找不到 404。
  - 多輪：最近 10 輪截斷、失敗輪次不放進提示詞、不同對話互不影響。
  - 前端：送出、輪詢結束後停止、`textContent` 呈現（回答中的 HTML 不產生元素）。
- 既有測試保持全綠；只有 `/agent` 的 CSP 斷言改為 `'self'`，其他頁面的 `'none'` 斷言不改。

## Mock 與替身

- 假 runner（`test/fakes/fakeAnalysisRunner.ts`）：沿用 #20；記錄收到的提示詞，讓測試檢查多輪內容。
- 前端測試：
  - 假 `fetch`：依序回傳預先設定的 `Response`（202、`pending`、`done`、`failed`、409），並記錄每次呼叫的方法、網址、標頭與 body。
  - `vi.useFakeTimers()` 推進 1.5 秒的輪詢間隔，不用真正等待。
  - `history.replaceState` 用 jsdom 內建的實作。
- service 回傳的 `done` 與 `whenIdle()` 讓 HTTP 測試等背景工作結束，不用 `sleep`。

## 測試資料

- AC4：第一題「哪個系統的 P1 最多？」，假 runner 回答「付款系統有 3 筆 P1。」；第二題「那排程主機呢？」。
- AC6：回答為 `<img src=x onerror=alert(1)>**粗體**` 與 `<script>alert(1)</script>`。
- Markdown：`| 系統 | P1 |\n|---|---|\n| 付款 | 3 |` 與 `- 第一項\n- 第二項`。
- AC8：問題 `""`、`"   "`、501 個「字」；標頭 `Sec-Fetch-Site: cross-site`、`Origin: https://evil.example`。
