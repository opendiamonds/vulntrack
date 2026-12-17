# 建置說明：SOC 通報上傳與立即漏洞盤點（Issue #18）

## 安裝相依套件

```bash
npm install
```

這次工作沒有新增任何套件。Node.js 版本依 `.nvmrc` 使用 24 LTS，套件管理一律用 npm。

## 環境設定

- 沒有新增環境變數。啟動時仍讀 `.env` 的 `GITHUB_TOKEN` 和 `GITHUB_REPO`。
- 資料庫在 `data/app.db`，啟動時 `ensureSchema` 會自動建出 `soc_reports` 表，不需要 migration。

## 建置與驗證

專案沒有獨立的建置步驟，執行時由 `tsx` 直接跑 TypeScript。驗證指令如下：

```bash
npx tsc --noEmit
npm run check
```

`npm run check` 依序執行四項檢查：型別、ESLint、`prettier --check`、Vitest。

## 在本機執行

```bash
npm run dev
```

開啟 `http://127.0.0.1:3000/soc` 上傳 SOC 通報 JSON。格式範例見 Issue #18。

## 常見問題

- **畫面沒有「SOC 通報」**：確認目前在這次工作的分支上，並重新啟動 `npm run dev`。服務讀的是當下工作目錄裡的程式。
- **想清空資料**：刪除 `data/app.db` 後重新啟動，程式會重建所有表格和種子資料。
