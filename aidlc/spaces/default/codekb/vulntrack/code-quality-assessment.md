# 程式品質評估（vulntrack）

## 測試

- Vitest，6 個測試檔、約 60 個案例，一檔對一模組（清單見 `component-inventory.md`）；案例名稱以繁中描述並標註 AC 編號。
- 隔離：假 cloner／runner／workspace、`InMemoryScanImportStore`；`now`、`newId`、`timeoutMs` 可注入；檔案系統測試用暫存目錄；不呼叫真的 git、Claude Code 或 AWS。
- Fixture：`list-findings-juice-shop.json`（實際審查 1 筆，ID 已虛構化）、`list-findings-three.json`（3 筆，含 `<script>` 標題測跳脫）。
- 未設覆蓋率工具（團隊不設門檻）。本次未執行測試，無法確認目前是否全綠。
- 缺口：`scanService.test.ts` 的失敗類別表未涵蓋 `setup_missing`；`scripts/scan-once.ts` 無測試。

## Lint／格式／型別

- ESLint（禁止 `any`、未使用變數）、Prettier、TypeScript strict；`npm run check` 串起四項。
- 未見 `eslint-disable`、`@ts-` 指示、`TODO`／`FIXME`；只有一處 `as { result: unknown }` 型別斷言（`adapters.ts` `extractReportJson`，前面已用 `in` 檢查）。
- `tsconfig.json` `include` 不含 `scripts/`，`npx tsc --noEmit` 不檢查 `scan-once.ts`。

## CI/CD

無（刻意：本機把守品質關卡）。

## 文件

- 無根目錄 README；`vision.md`、`docs/` 提供產品與架構說明；模組檔頭註解完整並對應需求編號；fixture 有 README。

## 品質快評

| 面向 | 評等 | 說明 |
|------|------|------|
| 命名 | 好 | 英文識別字、繁中訊息，語意清楚 |
| 函式大小 | 好 | `ScanService.execute` 約 50 行為最大，其餘多在 30 行內 |
| 錯誤處理 | 好 | 結果型別＋失敗分類；清理在 `finally`；刪除失敗被吞掉（刻意，`.catch(() => undefined)`） |
| 測試覆蓋 | 好 | 每個模組都有測試，必測情境（白名單、去重、失敗只留紀錄、逾時）有案例 |
| 重複 | 好 | 無明顯複製貼上 |
| 死碼 | 好 | 未見 |

## 技術債與風險

1. **Claude Code 工具權限偏寬（安全，高）**：`ALLOWED_TOOLS` 的 `Bash(zip:*)` 可經 `zip -TT`／`--unzip-command` 執行任意指令；`Bash(aws s3api put-object:*)` 可把任意可讀檔案上傳到任意 bucket；`Bash(aws securityagent:*)` 含刪除類子命令；`Read`／`Glob`／`Grep` 不限路徑。`--expected-bucket-owner` 與「不跑 setup」只由提示詞約束。被掃描 repo 可能含提示注入，因此這些是實際的逃逸面。spike 選項 B（`AwsCliRunner`）可消除此問題。
2. **需求與程式不一致（追溯，中）**：已核准的 A17 寫「不允許任意 shell 與寫檔，只允許讀檔與 plugin 工具」、FR4.9 原逾時 15 分鐘；程式依 spike 已放寬工具並改為 60 分鐘，需求文件尚未更新。
3. **FR4.9 未完成的部分（功能，中）**：無 `findingId` 時的後備去重鍵（repo + 檔案 + 行號 + 標題）未實作，schema 直接拒絕；候選漏洞沒有 `scanId` 連回掃描紀錄；`ScanRecord` 沒有「報告摘要」。
4. **尚未整合（中）**：無 Drizzle store、HTTP 路由、S7 畫面、集中設定載入；`hono` 未安裝但 `tsconfig` 已指定 `hono/jsx`。
5. **單一執行只在實例內（低）**：`running` 布林旗標；多實例或多程序時失效，且重啟後無法得知殘留的工作目錄。
6. **`FsScanWorkspace` 依賴 cwd（低）**：預設根目錄 `path.resolve("data","scans")`。
7. **`extractReportJson` 取第一個 `{` 到最後一個 `}`（低）**：寬鬆擷取，正確性仰賴後續 zod 驗證把關（已有）。
