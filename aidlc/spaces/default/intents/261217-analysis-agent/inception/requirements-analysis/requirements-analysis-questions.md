# Requirements Analysis 問題：Issue #20 漏洞分析代理

Issue #20 已寫明介接方式、快照欄位、執行方式、開關與 11 條驗收標準；以下只問程式碼掃描後發現、Issue 沒有講清楚的地方。

## Q1. [產品] 送出問題後導回的網址

AC1、AC2 寫「303 導向 `./agent`」。送出的網址是 `/agent/questions`，在這個網址下寫 `./agent` 會變成 `/agent/agent`。依專案「站內網址由 `rootPrefix` 算出」的慣例，這裡的前綴是 `../`。

A. 依 `rootPrefix` 產生，實際的 `Location` 是 `../agent`，最後都指向 `/agent`
B. 照字面寫 `./agent`
X. Other (please specify)

[Answer]: A

## Q2. [開發] 「不允許任何工具」與提示詞傳入方式

Issue 要求實作時以 `claude --help` 確認旗標。本機 Claude Code 的說明寫明 `--tools ""` 代表「不提供任何內建工具」；`-p` 沒有帶提示詞參數時，會從 stdin 讀取提示詞。既有的 `ClaudeCodeRunner` 則是把提示詞放在參數裡，並用 `--allowedTools` 白名單。

A. 用 `--tools ""` 停用全部內建工具，提示詞只經 stdin 傳入（參數中不出現提示詞），並把參數陣列定成常數、以測試鎖住；檔頭註解記下以 `claude --help` 確認過
B. 改用 `--disallowedTools` 逐一列出全部內建工具
X. Other (please specify)

[Answer]: A

## Q3. [開發] 清除環境變數的函式要重用還是自行實作

`src/securityAgent/adapters.ts` 已匯出 `scrubbedEnv()`（會刪掉 `GITHUB_TOKEN`、`GH_TOKEN`）。直接匯入會讓新模組依賴 `securityAgent`；Issue 規定不改 `src/securityAgent/`，抽成共用要先和金泓說好並另開 PR。

A. 在 `src/analysisAgent/` 內自行實作一個小函式（只刪 `GITHUB_TOKEN`、`GH_TOKEN`），不匯入 `securityAgent`；抽成共用留給之後與金泓討論
B. 直接從 `src/securityAgent/adapters.ts` 匯入 `scrubbedEnv`（不改該檔）
X. Other (please specify)

[Answer]: A
