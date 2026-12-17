# 建置說明：漏洞分析代理（Issue #20）

## 安裝相依套件

```bash
npm install
```

- 這次工作沒有新增套件。
- Node.js 依 `.nvmrc` 使用 24 LTS，套件管理一律用 npm。

## 環境設定

- 新增開關 `ANALYSIS_AGENT_ENABLED`，預設關閉。只有值為 `true` 時才啟用。說明寫在 `.env.example`。
- 啟用時需要本機已安裝 Claude Code CLI（`claude`）。測試與預設設定都不需要它。
- 不需要新增資料表或 migration：問答紀錄只存在記憶體中。
- 每次分析的暫存目錄建在 `data/agent/`，這個目錄已列入 `.gitignore`。

## 建置與驗證

專案沒有獨立的建置步驟，由 `tsx` 直接執行 TypeScript。驗證指令：

```bash
npx tsc --noEmit
npm run check
```

`npm run check` 依序執行型別檢查、ESLint、`prettier --check` 與 Vitest。

## 在本機執行

```bash
npm run dev
```

- 開啟 `http://127.0.0.1:3000/agent`，或從主要導覽點「漏洞分析代理」。
- 未啟用時，頁面顯示「漏洞分析代理未啟用」，送出按鈕無法使用。
- 要試用真正的代理：在 `.env` 設定 `ANALYSIS_AGENT_ENABLED=true` 後重新啟動。這是手動檢查，不屬於 `npm test`。

## 常見問題

- **導覽列沒有「漏洞分析代理」**：確認目前在這次工作的分支，然後重新啟動 `npm run dev`。
- **分析一直顯示「分析中」**：預設 180 秒後會記成「分析逾時」。之後重新整理頁面即可再問。
- **想清掉暫存檔**：可以直接刪除 `data/agent/`。
