# User Stories 評估：AWS Security Agent 掃描功能

## 決定

Execute（執行）。

## 理由

- 這份工作有使用者看得到的功能：「掃描」頁輸入目標 GitHub URL 開始掃描、上傳報告、看掃描紀錄列表，以及漏洞詳細頁連回掃描紀錄（`requirements.md` FR1、FR3、FR4、FR2.7）。
- 業務規則多且容易漏：白名單、去重、缺識別碼略過、逾時後補匯入、全有或全無、失敗分類（FR1.1、FR1.7、FR1.8、FR2.4、FR2.5、FR2.8）。寫成可測的 Given/When/Then，QA（D.C）才能直接對應到測試。
- 主線工作已有 US1.6（觸發掃描）、US1.7（上傳報告）兩則概要故事，但驗收條件是舊需求（15 分鐘逾時、後備去重）；本工作需求已取代那幾項，故事要跟著更新，否則開發與測試會依舊條件進行。

## 考量的因素

| 因素 | 觀察 |
|------|------|
| 專案類型 | Brownfield 功能擴充；純領域模組 `src/securityAgent/` 已存在（`codekb/vulntrack/component-inventory.md`） |
| 使用者面向 | 單人本機使用；主要使用者是主線的資安人員（P-SEC） |
| 複雜度 | 外部依賴多（git、Claude Code、plugin、AWS），失敗情境多 |
| 依賴 | HTTP 路由、資料表、畫面要等主線骨架合併（`team-practices.md` Walking Skeleton） |

## 故事最能發揮價值的地方

- 把「逾時→上傳報告補匯入」這條大型 repo 的實際路徑寫成可驗收的流程（`requirements.md` A5）。
- 把去重、缺識別碼、全有或全無寫成具體數字的驗收條件。
- 標出哪些故事可在骨架合併前以假 adapter 完成，哪些要等骨架。
