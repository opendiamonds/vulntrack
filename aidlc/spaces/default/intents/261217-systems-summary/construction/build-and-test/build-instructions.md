# Build Instructions：受影響系統彙總（Issue #15）

## 相依套件

- Node.js 24 LTS（`.nvmrc`），只用 npm：`npm install`（本工作沒有新增相依套件）。

## 環境

- 不需要新的環境變數或設定檔；沿用 `.env`（`GITHUB_TOKEN`、`GITHUB_REPO`）。不改資料庫結構，既有的 `data/app.db` 可以繼續用。

## 建置與驗證

本專案用 `tsx` 直接執行，沒有打包步驟。建置驗證就是型別檢查：

```bash
npx tsc --noEmit
```

開 PR 前要跑完整檢查（型別、ESLint、Prettier、Vitest 全套）：

```bash
npm run check
```

本機手動驗收：`npm run dev` 後開啟 `http://127.0.0.1:3000/systems`。

## 疑難排解

- Prettier 有格式差異：`npx prettier --write <檔案>`。
- 3000 埠被占用：先停掉舊的 `npm run dev`；換分支後要重新啟動，新程式才會生效。
