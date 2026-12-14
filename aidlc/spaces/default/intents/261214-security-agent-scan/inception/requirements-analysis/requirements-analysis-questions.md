# Requirements Analysis 問題：AWS Security Agent 掃描功能

主線工作已核准的需求（FR4.9 依 GitHub URL 掃描、FR4.10 手動登錄、FR4.11 上傳報告、A17 安全邊界、OQ4）是這份需求的基礎。技術驗證（`docs/spikes/oq4-security-agent-plugin.md`）、程式掃描與 Lab 實測又發現幾個需要你決定的地方，只問這些。

## Q1 掃描逾時要設多久

技術驗證估計完整掃描約 45 分鐘；Lab 實測 juice-shop 跑超過 52 分鐘還沒完成。原本需求寫 15 分鐘，程式目前是 60 分鐘。

A. 預設 90 分鐘，可用 `.env` 的 `SECURITY_AGENT_TIMEOUT_MINUTES` 調整（建議）
B. 固定 60 分鐘
C. 固定 90 分鐘
X. Other (please specify)

[Answer]: B

## Q2 怎麼收緊 Claude Code 的權限

程式掃描發現目前開給 Claude Code 的工具仍可被被掃描 repo 裡的提示注入利用：`zip` 能用 `-TT` 執行任意指令、`aws s3api put-object` 能把檔案傳到任何 bucket、`aws securityagent` 包含刪除類指令。

A. 平台自己壓縮與上傳程式碼；Claude Code 只能執行 `aws securityagent` 的建立審查、開始掃描、查狀態、取結果這幾個指令與 `sleep`（建議）
B. 維持由 Claude Code 壓縮與上傳，但每個指令都限定到固定參數：上傳只能傳到指定 bucket、`aws securityagent` 只允許上述幾個子指令
C. 維持現狀，只在文件記下風險
X. Other (please specify)

[Answer]: C

## Q3 漏洞要帶哪些細節

`aws securityagent list-findings` 只有摘要（標題、嚴重度、類型）。`batch-get-findings` 另有檔案、行號與修補建議。

A. 自動掃描時另取細節，把檔案與行號、修補建議寫進漏洞的說明；上傳報告只要求摘要格式，有細節就一起帶入（建議）
B. 只匯入摘要，細節到 AWS 主控台看
X. Other (please specify)

[Answer]: A

## Q4 finding 沒有識別碼時怎麼辦

原本需求寫「沒有識別碼時用 repo＋檔案＋行號＋標題去重」，但 `list-findings` 每筆一定有 `findingId`，目前程式遇到缺識別碼的報告會整份拒收。

A. 識別碼必填：缺識別碼的那一筆略過並計數，其他照常匯入；刪除後備去重的規則（建議）
B. 照原需求：缺識別碼時改用 repo＋檔案＋行號＋標題去重
C. 識別碼必填：缺任何一筆就整份拒收
X. Other (please specify)

[Answer]: A

## Q5 平台逾時、但 AWS 上的掃描還在跑

平台逾時中止的是本機的 Claude Code，AWS 上的掃描工作會繼續，之後完成也還拿得到結果。

A. 掃描紀錄標「逾時」，並顯示 AWS 的掃描工作編號；完成後由使用者用 `aws securityagent list-findings` 取得報告，走「上傳報告」匯入（建議）
B. 平台逾時時順便要求 AWS 停止這次掃描工作
X. Other (please specify)

[Answer]: A

## Q6 掃描紀錄的「報告摘要」寫什麼

原本需求有「報告摘要」欄位，但沒說內容。

A. 各嚴重度的 finding 數，加上新建立與已存在略過的筆數，例如「Critical 1、High 2；新建立 2、略過 1」（建議）
B. 只記 finding 總數
X. Other (please specify)

[Answer]: A

## Q7 AWS 上的「code review」資源

plugin 每次掃描會在 AWS 建一個 code review；每次 clone 到新的工作目錄，所以每次都會新建一個，數量會一直累積。

A. 同一個目標 repo 重用同一個 code review：平台記住 repo 對應的 code review 編號，掃描前一起寫進 plugin 設定（建議）
B. 每次新建，接受累積
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Q1：掃描逾時固定 60 分鐘。注意：Lab 這次完整掃描 juice-shop 超過 60 分鐘，平台已在 08:22 逾時中止（AWS 上仍在跑），依此設定大型 repo 的自動掃描會逾時，結果改走 Q5 的上傳報告。
- Q2：Claude Code 的工具權限維持現狀，不另收緊；把 `zip -TT`、`aws s3api put-object` 任意 bucket、`aws securityagent` 刪除類指令的提示注入風險寫進需求，列為已接受的風險。
- Q3：自動掃描時另取 finding 細節（檔案、行號、修補建議）寫進漏洞說明；上傳報告只要求摘要格式，報告有細節就一起帶入。
- Q4：finding 識別碼必填；缺識別碼的那一筆略過並計數，其他照常匯入；刪除「repo＋檔案＋行號＋標題」的後備去重規則。
- Q5：平台逾時時，掃描紀錄標「逾時」並顯示 AWS 的掃描工作編號；AWS 完成後由使用者用 `aws securityagent list-findings` 取得報告，走「上傳報告」匯入。
- Q6：掃描紀錄的報告摘要記各嚴重度的 finding 數，以及新建立、已存在略過、缺識別碼略過的筆數。
- Q7：同一個目標 repo 重用同一個 AWS code review：平台記住 repo 對應的 code review 編號，掃描前一起寫進 plugin 設定。
- 其餘沿用主線已核准的 FR4.9、FR4.10、FR4.11 與 A17（白名單、淺層 clone、同時只跑一個、上傳 1 MB 上限、預設關閉等）。

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
