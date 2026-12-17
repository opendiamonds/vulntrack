# 程式品質評估（Code Quality Assessment）

## 測試

- 框架：Vitest（`vitest.config.ts` 收 `src/**` 與 `test/**` 的 `*.test.ts(x)`，`passWithNoTests`）。
- 規模：本次範圍內 `test/securityAgent/` 9 個檔、146 個 `it`（scanService 36、adapters 31、mapping 21、importer 13、report 12、targetUrl 10、web/routes 9、codeReviewRegistry 7、drizzle/scanStore 7）。其他資料夾本次未重算；前一次掃描時全專案約 192 個 `it`，之後新增了 SOC、受影響系統、詳細頁等測試。
- 隔離：每個測試獨立的記憶體 SQLite（經與啟動相同的 `ensureSchema`）、固定今天、假 GitHub client、假 logger；掃描以假 cloner／runner／workspace（`hangingRunner` 測逾時、`timeoutMs: 5`、`abortGraceMs: 0`）與暫存目錄，不呼叫真 git、Claude Code 或 AWS。`ClaudeCodeRunner` 的真實作只以「不存在的執行檔」測 `runner_missing`，並以常數檢查 `REVIEW_PROMPT` 與 `ALLOWED_TOOLS`。
- HTTP：`createTestApp()` + `app.request()`；掃描頁以 `FormData` 上傳、以 `data-testid` 取值。
- 覆蓋率：未設定工具與門檻（team.md 以必測清單為準）。
- 本次未執行測試，以上依檔案內容判讀。

## Lint、格式與型別

- ESLint flat config：recommended + typescript-eslint + prettier；`no-explicit-any: error`、`no-unused-vars`（`_` 開頭參數例外）。
- Prettier：`printWidth: 100`；`.prettierignore` 排除 `*.md`（README 除外）。
- `tsc --noEmit` 涵蓋 `src`、`test`、`scripts`、`*.config.ts`。
- 範圍內沒有 `eslint-disable`、`@ts-ignore`／`@ts-expect-error`。（本節設定檔本次未重讀。）

## CI/CD

無（刻意不建，`npm run check` 在本機串起 typecheck → lint → format:check → test）。

## 文件

README 完整；每個原始檔有繁中檔頭並標需求編號；`docs/architecture-overview.md` 給使用者；`docs/spikes/` 記錄技術驗證決定（含 Claude Code plugin 的 `oq4-security-agent-plugin.md`）。

## 快速評分

| 面向 | 評分 | 說明 |
|---|---|---|
| 命名 | good | 英文 camelCase／PascalCase，語意清楚 |
| 函式大小 | fair | 多數函式短小；`ScanService.execute` 約 90 行、`securityAgent/web/routes.tsx` 423 行偏長 |
| 錯誤處理 | good | 結果型別、整合邊界轉成失敗類別、刻意忽略處有註解 |
| 測試存在 | good | 每個模組都有對應測試檔 |
| 重複 | fair | `pad`／`formatDateTime` 在 `soc.tsx` 與 `securityAgent/web/routes.tsx` 各一份；`truncate` 類函式多份；`Severity` 型別在 `mapping.ts` 與 `contracts/domain.ts` 重複 |
| 死碼 | fair | `AppSettings.securityAgentReview` 預留未用；`createScanWeb` 建了永遠不會被呼叫的 cloner／runner／workspace |

## 技術債

- `SECURITY_AGENT_ENABLED` 只寫在 `.env.example` 與 README，`src/` 沒有讀它；`createScanWeb` 寫死 `enabled: false`。
- `src/config.ts` TODO(Issue #23)：AWS Security Agent 帳號名稱佔位。
- GitHub 仍用示範 client；`@octokit/rest` 未安裝；`SkeletonSync` 只匯入第一則警示。
- `VulnRegistry.list()` 忽略 filters 與 page（U4 待做）；`getById` 的 `changes` 一律空。
- 子程序工具（`run()`、`isNotFound`、外層 JSON 解析）都是 `adapters.ts` 私有函式，無法重用。
- 相對匯入副檔名不一致（`securityAgent/` 領域模組、`scripts/` 帶 `.js`，其他不帶）。
- `buildNoticeUrl` 產生根目錄開頭的重導網址，與 FR9.1 相對網址不一致。
- `LogEvent.scan_finished` 的 `status`／`reason` 是 `string`，型別上沒有封閉。

## 與 Issue #20 相關的風險

1. **提示詞經 stdin**：`ClaudeCodeRunner` 把提示詞放在 `-p` 參數；模組私有的 `run()` 以 callback 版 `execFile` 實作，沒有寫入 stdin 的途徑。分析 runner 要自己用 `execFile`／`spawn` 取得 child 後 `stdin.end(prompt)`，並處理 `EPIPE`。
2. **不允許工具的旗標**：repo 只有 `--allowedTools` 白名單的先例（測試只檢查清單內容）；「完全不允許工具」要用哪個 `claude` 旗標，repo 內沒有證據，需在設計階段確認並以參數陣列常數加測試鎖住。`--setting-sources user`、`--strict-mcp-config`、`--output-format json` 可照抄。
3. **輸出解析**：外層 `{ result, is_error }` 的判斷可參考 `extractReportText`，但它會截取第一個 `{` 到最後一個 `}`，不適用自由文字答案；要另寫，並對 `result` 長度設上限。
4. **環境與 cwd**：`scrubbedEnv()` 可直接匯入（但會讓 `analysisAgent` 依賴 `securityAgent`）；空暫存 cwd 需自行以 `mkdtemp` 建立並在 `finally` 刪除，`FsScanWorkspace` 綁在 `data/scans/` 且要求掃描編號格式。
5. **背景、單一執行、逾時**：照 `ScanService.start` 的順序（檢查 → 第一個 `await` 前上鎖 → 建紀錄 → 回 `done` → `finally` 解鎖）；逾時用 `AbortController` + `setTimeout` 並把 `signal` 傳給 `execFile`；`done` 不能 reject。測試可照 `hangingRunner` + 小 `timeoutMs`。
6. **開關**：沒有可抄的 `*_ENABLED` 解析；`server.ts` 以 `process.env` 讀值後傳入組裝函式是既有做法。要決定只認 `"true"` 還是也認其他值，並讓 `createTestApp` 可指定。
7. **接線會改到的共用檔**：`AppDeps` 新必填欄位會讓 `server.ts` 與 `createTestApp.ts` 型別錯誤（兩處都以物件字面值組裝）；`NavItem` 與 `Layout` 的 `<li>`（`test/web/layout.test.ts` 會檢查導覽）；`LogEvent` 與 `formatLogEvent` 的窮舉 switch；路由要在 `registerVulnNotFound` 之前註冊。team.md 規定共用檔與 `Vuln` 型別的修改要先協調。
8. **快照內容**：`list()` 不分頁、沒有大小上限；每筆 17 欄含 `assignee`（可能是人名）、`sourceUrl`、`issueUrl`。要決定放哪些欄位與筆數上限；log 不可寫問題、答案或快照內容。
9. **頁面狀態**：沒有 JavaScript；「處理中」只能靠使用者重新整理（比照 `/scans/:id`）。POST 後 303 相對重導：從 `/agent/questions` 用 `./<id>` 會到 `/agent/<id>`，回 `/agent` 要用 `../agent` 或 `./`（解析為 `/agent/`，與 `/agent` 不同路由）。
