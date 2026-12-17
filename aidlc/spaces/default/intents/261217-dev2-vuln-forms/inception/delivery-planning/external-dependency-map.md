# 外部依賴：新增與編輯漏洞表單

Bolt：一次把一部分工作做到能實際執行為止的建造回合。這份工作不呼叫外部 API、不需要外部資料，只有一項團隊內的交接。

| 依賴 | 擁有者 | 需要的時間 | 影響的 Bolt | 時機 | 若延誤 |
|---|---|---|---|---|---|
| 共用檔改動（`src/contracts/registry.ts`、`statusWorkflow.ts`、`notices.ts`、`src/registry/`、`src/web/layout.tsx`、`src/web/routes/detail.tsx`、`public/style.css`、`src/app.ts` 路由註冊）與三項契約差異的審查 | 彥志（Dev 1） | 一次 PR 審查 | `bolt-1` | 開 PR 時（Q1 = A），不阻擋開工 | PR 維持開啟等待審查；他要求的修改在同一個 PR 處理 |
| 測試審查 | D.C（QA） | 一次 PR 審查 | `bolt-1` | 開 PR 時 | PR 維持開啟等待審查 |

不依賴 GitHub、AWS 或任何外部服務；測試全部使用記憶體 SQLite 與可注入的「今天」。
