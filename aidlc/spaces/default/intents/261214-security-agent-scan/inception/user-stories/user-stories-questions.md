# User Stories 問題：AWS Security Agent 掃描功能

## 故事計畫

- **人物**：沿用主線 `personas.md` 的資安人員「林資安」（P-SEC）；開發人員（P-DEV）只會看到漏洞連回的掃描紀錄，不另加功能。
- **格式**：「身為〈人物〉，我想要〈行動〉，以便〈好處〉」；符合 INVEST；驗收條件用 Given/When/Then，編號 `AC{組}.{序}.{條}`。
- **拆法**：依使用流程拆：上傳報告匯入 → 自動掃描 → 掃描失敗與逾時 → 掃描紀錄 → 漏洞連回掃描。
- **優先級**：MoSCoW；正式的 MVP 範圍在 Delivery Planning 決定。
- **與主線的關係**：本工作的故事細化並取代主線 US1.6、US1.7 的驗收條件（主線 OQ3 同步）。

## Q1 哪個是 Must

自動掃描預設關閉、需要本機裝好多個外部工具，而且大型 repo 一定會超過 60 分鐘；上傳報告不受這些限制。

A. 上傳報告匯入是 Must，自動掃描是 Should（建議）
B. 兩者都是 Must
C. 自動掃描是 Must，上傳報告是 Should
X. Other (please specify)

[Answer]: A

## Q2 平台重新啟動時進行中的掃描（審查 R-04）

需求 A3 假設：重啟後進行中的掃描改記「失敗」（原因「平台重新啟動」），工作目錄在下次啟動時清除。這是新行為，你還沒確認過。

A. 照 A3 寫成驗收條件（建議）
B. 不處理，留在假設，之後再決定
X. Other (please specify)

[Answer]: A

## Q3 審查 R-01、R-02 的補強要不要寫進驗收條件

需求核准時你接受了這兩點為風險。故事階段可以順便補成驗收條件：(R-01) 逾時或失敗的掃描，只要已拿到 code review 編號就先記下，避免 AWS 上一直新增；(R-02) owner／repo 拒絕 `.`、`..`、以 `-` 開頭、以 `.git` 結尾的名稱，刪除工作目錄前確認路徑仍在 `data/scans/` 之下。

A. 兩點都寫進驗收條件（建議）
B. 只寫 R-02（路徑安全）
C. 都不寫，維持需求原樣
X. Other (please specify)

[Answer]: A

## Q4 故事的粒度

A. 一個故事對一個使用者可感受的結果，約 6～8 則，每則 3～6 條驗收條件（建議）
B. 粗一點，3～4 則大故事
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Q1：上傳報告匯入是 Must，自動掃描是 Should。
- Q2：平台重新啟動時，進行中的掃描改記「失敗」（原因「平台重新啟動」），工作目錄在下次啟動時清除；寫成驗收條件。
- Q3：審查 R-01、R-02 都寫進驗收條件：逾時或失敗時已拿到 code review 編號就先記下；owner／repo 拒絕 `.`、`..`、以 `-` 開頭、以 `.git` 結尾的名稱，刪除工作目錄前確認路徑仍在 `data/scans/` 之下。
- Q4：一個故事對一個使用者可感受的結果，約 6～8 則，每則 3～6 條驗收條件。
- 其餘依故事計畫：沿用主線人物「林資安」（P-SEC），依使用流程拆，本工作故事取代主線 US1.6、US1.7 的驗收條件。

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
