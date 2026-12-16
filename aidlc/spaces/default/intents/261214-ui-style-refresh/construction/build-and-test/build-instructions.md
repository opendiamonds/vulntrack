# 建置說明：共同版面與樣式改版

## 前置條件

- Node.js 24 LTS（版本寫在 `.nvmrc`），只用 npm。
- 不需要資料庫服務：程式啟動時會在 `data/app.db` 建立 SQLite 表格與種子資料；測試一律用記憶體 SQLite。

## 安裝相依套件

```bash
npm ci
```

- 若出現 better-sqlite3、esbuild 安裝腳本被略過的警告，測試與 `npm run dev` 目前仍可正常執行；若之後出現原生模組載入錯誤，改用 `npm rebuild better-sqlite3 esbuild`。

## 環境設定

- 複製 `.env.example` 成 `.env`，填入 `GITHUB_TOKEN`、`GITHUB_REPO`。`.env` 已列入 `.gitignore`，不要提交。
- 這次改版沒有新增任何環境變數。

## 建置與靜態檢查

本專案用 `tsx` 直接執行 TypeScript，沒有打包步驟；「建置」等於型別檢查加上格式與 lint：

```bash
npm run check
```

依序執行：

1. `tsc --noEmit`：型別檢查（`strict: true`）。
2. `eslint .`：含禁止 `any` 的規則。
3. `prettier --check .`：格式檢查，含 `public/style.css`。
4. `vitest run`：全部測試。

## 驗證建置

- `npm run check` 結束碼為 0。
- `npm run dev` 後開 `http://127.0.0.1:3000`，看到新的頁首、導覽列與漏洞列表。
- `public/style.css` 是靜態檔，修改後重新整理頁面即生效；修改 TSX 後要重新啟動 `npm run dev`。

## 常見問題

- **畫面還是舊的樣式**：瀏覽器快取了 `style.css`，強制重新整理（Ctrl+Shift+R）；或伺服器是在改動前啟動的，重新啟動。
- **Prettier 檢查失敗**：執行 `npx prettier --write public/style.css src/web test/web` 後再跑一次 `npm run check`。
- **透過程式編輯器的轉址網址（`…/code/ports/3000/`）開啟時沒有樣式**：頁面中的網址必須用相對路徑（`src/web/paths.ts` 的 `rootPrefix`），不要寫 `/style.css` 這類從根目錄開始的網址（FR9.1）。
- **CSP 擋掉樣式**：本專案只允許同源的樣式表（`style-src 'self'`），不要加 inline `style`、`<style>` 或外部字型。
