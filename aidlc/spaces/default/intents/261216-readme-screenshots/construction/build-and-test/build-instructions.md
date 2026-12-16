# 建置說明：專案 README 與系統畫面截圖

這次只新增文件與圖片，建置步驟與專案平常相同。

## 前置條件

- Node.js 24（`.nvmrc`），只用 npm。
- `npm ci` 安裝相依套件。

## 建置與檢查

```bash
npm run check
```

型別檢查、ESLint、Prettier、Vitest 依序執行。

README 不在 Prettier 的檢查範圍內（`.prettierignore` 排除 `*.md`），所以另外檢查：

```bash
npx prettier --check --ignore-path .gitignore README.md
```

## 重新擷取截圖

截圖用 Playwright CLI 與它的無頭 Chromium，不安裝到專案。

1. 啟動服務。同步成功的畫面需要設定 token 與 repo；示範 client 不連網，填佔位值即可，不必建立 `.env`：

   ```bash
   GITHUB_TOKEN=demo-placeholder GITHUB_REPO=demo-account/juice-shop npm run dev
   ```

2. 依 `code-generation/code-summary.md` 列出的網址與寬度擷取，存到 `docs/screenshots/`。同步成功那張要先 `curl -X POST http://127.0.0.1:3000/sync`，再擷取重導後的網址。
3. 想回到只有種子資料的狀態：停止服務，刪掉 `data/app.db*`，再啟動。

## 常見問題

- **截圖沒有樣式**：確認服務是在改版之後啟動的，並直接擷取 `http://127.0.0.1:3000`。
- **同步一直出現「需要設定」**：服務啟動時沒有帶 `GITHUB_TOKEN`、`GITHUB_REPO`，重新以上面的指令啟動。
