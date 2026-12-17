# 建置說明（Dev 2 分級與狀態規則：U1、U2、U3）

> 來源：`construction/u1-priority-rules/`、`u2-overdue/`、`u3-status-rules/` 的 `code-generation/code-summary.md` 與 `unit-test-instructions.md`；`team.md` 的 Deployment 與 Code Style。

## 1. 前置需求

- Node.js 24 LTS（版本寫在 `.nvmrc`），只用 npm。
- 不需要資料庫服務、Docker、網路或 GitHub token：三個 Unit 都是純函式，列表頁測試使用記憶體 SQLite 與假的 GitHub client。

## 2. 安裝相依套件

在 workspace 根目錄執行：

```bash
npm install
```

三個 Unit 都沒有新增套件，`package.json`、`package-lock.json` 不變。

## 3. 環境設定

- 建置與測試不需要 `.env`。`npm run dev` 啟動本機服務時才讀 `.env`（見 `.env.example`）。
- 測試的「今天」一律以參數傳入，不讀系統時鐘。

## 4. 建置（型別檢查）

本專案以 `tsx` 直接執行 TypeScript，沒有打包步驟；建置等同型別檢查：

```bash
npx tsc --noEmit
```

範圍包含 `src`、`test`、`scripts` 與 `*.config.ts`。

## 5. 建置驗證（開 PR 前的品質關卡）

```bash
npm run check
```

依序執行 `tsc --noEmit`、`eslint .`、`prettier --check .`、`vitest run`，任何一步失敗都不開 PR。

## 6. 常見問題

| 狀況 | 處理 |
|------|------|
| Prettier 檢查失敗 | 對指出的檔案執行 `npx prettier --write <檔案>`，確認只改到自己的變更 |
| `tsc` 報 `noUncheckedIndexedAccess` 錯誤 | 陣列或物件索引結果要先檢查 `undefined` |
| 訊息表缺代碼 | `statusWorkflowMessages` 以 `satisfies Record<StatusWorkflowReason, string>` 檢查；新增代碼時要同時補訊息與測試清單 |
| `better-sqlite3` 安裝失敗 | 確認 Node.js 版本符合 `.nvmrc` 後重新 `npm install` |
