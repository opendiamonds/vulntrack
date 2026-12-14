# 程式結構（vulntrack）

## 目錄配置

```
.
├── src/securityAgent/        掃描領域模組（唯一的產品程式碼）
├── test/securityAgent/       各模組的 Vitest 測試（一檔對一模組）
├── test/fixtures/security-agent/  list-findings 報告範例與欄位對應說明
├── scripts/scan-once.ts      開發用：真實跑一次掃描
├── docs/                     PO 架構說明、分工、spike 決定
├── vision.md / vision-slice2.md  產品願景（第一片／第二片）
└── 設定檔：package.json、tsconfig.json、eslint.config.js、.prettierrc.json、.prettierignore、vitest.config.ts、.nvmrc、.env.example
```

規格預定但尚未存在：`src/server.ts`、`src/db/`、`src/views/`、`src/domain/`、`src/routes/`、`src/github/`、`src/sync/`、`src/config.ts`、`public/style.css`（`docs/team-plan.md` §2）。

## 檔案分類

| 檔案 | 分類 | 行數 |
|------|------|------|
| `src/securityAgent/ports.ts` | Model（介面）＋錯誤型別 | 39 |
| `src/securityAgent/targetUrl.ts` | Utility／Validator | 65 |
| `src/securityAgent/report.ts` | Model（zod schema）＋ Validator | 68 |
| `src/securityAgent/mapping.ts` | Service（純函式對應與去重） | 99 |
| `src/securityAgent/scanService.ts` | Service／UseCase | 210 |
| `src/securityAgent/importer.ts` | Repository 介面 ＋ UseCase ＋ 記憶體實作 | 89 |
| `src/securityAgent/adapters.ts` | Adapter（子程序、檔案系統） | 263 |
| `scripts/scan-once.ts` | Configuration／組裝（開發 CLI） | 53 |
| `test/securityAgent/*.test.ts` | Test | 697 |
| `test/fixtures/security-agent/*` | Test fixture | 80 |

## 內部依賴（import 鄰接表）

- `targetUrl` → （無）
- `report` → `zod`
- `ports` → `targetUrl`（型別）
- `mapping` → `report`、`targetUrl`（型別）
- `scanService` → `mapping`、`ports`、`report`、`targetUrl`、`node:crypto`
- `importer` → `mapping`、`scanService`（型別）
- `adapters` → `ports`、`targetUrl`（型別）、`node:child_process`、`node:fs/promises`、`node:path`
- `scripts/scan-once` → `adapters`、`scanService`、`targetUrl`

無循環依賴。

## 程式模式

- **結果型別（discriminated union）取代例外**：`{ ok: true, ... } | { ok: false, error }`（`TargetUrlResult`、`ReportResult`、`UploadResult`、`StartScanResult`）；只有 adapter 以 `ScanStepError(kind)` 丟出，由 `ScanService` 轉成 `ScanFailureKind`。
- **依賴注入**：`ScanServiceOptions` 注入 cloner／runner／workspace，以及可替換的 `now`、`timeoutMs`、`newId`（讓測試可重現）。
- **錯誤碼與訊息分離**：`targetUrlErrorMessage`、`reportErrorMessage`、`failureMessage` 把英文代碼轉成繁體中文畫面文字。
- **ESM 相對匯入帶 `.js` 副檔名**（`moduleResolution: Bundler`）。
- **檔頭註解標註需求編號**（FR／AC／A17），程式識別字英文 camelCase、型別 PascalCase。

元件職責見 `component-inventory.md`。
