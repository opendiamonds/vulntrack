# Business Overview — VulnTrack

## 業務目的

VulnTrack 是只在本機（`http://127.0.0.1:3000`）執行的應用系統漏洞管理網頁。它把 Dependabot、AWS Security Agent、人工發現等不同來源的漏洞集中在同一張清單，依固定規則（不是 AI 判斷）算出優先級 P1～P4 與修補期限，並追蹤每一筆的修補狀態。repo 中的漏洞、系統名稱與處理人全部是虛構資料；本專案不上線、不部署，也不使用 Docker 或 CI/CD。

## 使用者

- **資安人員**：同步 GitHub、補齊分級、追蹤期限、上傳 AWS Security Agent 報告、關閉或接受風險。
- **開發人員**：從 GitHub Issue 連進來查看漏洞並修補（Issue 相關功能尚未實作）。

## 核心業務概念

| 概念 | 說明 | 程式位置 |
|---|---|---|
| 漏洞（Vulnerability） | 標題、受影響系統、嚴重度、對外曝露、公開攻擊程式、發現日、處理人、來源、來源連結、狀態、優先級、期限、Issue | `src/contracts/domain.ts` |
| 分級欄位 | 嚴重度（Critical／High／Medium／Low 或空）、是否對外曝露、是否已有公開攻擊程式（三態：未判斷／是／否） | `src/contracts/domain.ts`、`src/contracts/triage.ts` |
| 待分級 | 任一分級欄位缺值 → 沒有優先級、沒有期限（`priority = null`） | `src/triage/triageRules.ts` |
| 優先級與期限 | P1＝3 天、P2＝14 天、P3＝60 天、P4＝180 天，從發現日起算（日曆日）；寫入時算好存下 | `src/triage/triageRules.ts` |
| 逾期 | 今天晚於期限、且狀態不是已關閉／接受風險；期限當天不算 | `src/triage/triageRules.ts`（`isOverdue`） |
| 狀態流程 | 新發現 → 處理中 → 已修復 → 已關閉；P2～P4 可接受風險；同步只能把新發現／處理中改成已修復 | `src/status/statusWorkflow.ts` |
| 來源 | 手動、Dependabot、AWS Security Agent；新增表單只能選手動或 AWS Security Agent | `src/sources/sourceCatalog.ts` |
| 掃描紀錄 | 一次 AWS Security Agent 報告上傳（或自動掃描）的結果、計數與它建立的漏洞 | `src/securityAgent/` |

### 優先級規則（BR1.2～BR1.5）

| 優先級 | 條件 |
|---|---|
| P1 | Critical 或 High，且對外曝露，且已有公開攻擊程式 |
| P2 | 其他 Critical；或 High 且（對外曝露或已有公開攻擊程式） |
| P3 | 其他 High；或 Medium 且對外曝露 |
| P4 | 其餘 |
| 待分級 | 嚴重度為空，或曝露／攻擊程式任一為未判斷 |

## 目前可用的功能（HEAD `307c514`）

- **漏洞列表**（`GET /`）：依 P1→P4、待分級最後、期限、id 排序；待分級列顯示「缺：…」。尚無篩選、分頁與逾期標籤。
- **漏洞詳細頁**（`GET /vulns/:id`）：基本資料、待分級提示、GitHub Issue 區塊、狀態變更紀錄（目前一律空）；不合法或不存在的 id 回「找不到這筆漏洞」404。
- **種子資料**：空資料庫啟動時寫入 10 筆虛構手動漏洞（P1～P4、3 筆處理中）。
- **同步 GitHub**（`POST /sync`）：骨架版，從不連網的示範 client 匯入第一則 Dependabot 警示（待分級），以來源網址去重。
- **掃描頁**（`/scans`）：選擇既有受影響系統並上傳 AWS Security Agent 報告（JSON，1 MB 上限），匯入 ACTIVE finding 為待分級漏洞並留下掃描紀錄；以「系統 + findingId」去重。
- **規則模組**：優先級、期限、逾期、狀態流程已實作並有測試，但逾期與狀態流程尚未接到畫面。

## 尚未實作（與本工作相關）

- **新增／編輯漏洞表單**（本工作，Dev 2）：`GET /vulns/new`、`POST /vulns`、`GET /vulns/:id/edit`、`POST /vulns/:id`；三態欄位、zod 驗證、錯誤摘要；新增時來源可選「手動」或「AWS Security Agent」（AC6.1.6）。
- 其他：篩選分頁（U4）、逾期標籤（U5）、狀態變更畫面與紀錄表（U6）、總覽頁、真正的 Octokit client（U9）、正式同步（U10～U12）、一鍵開 Issue（U13）、自動掃描路由（US1.6）。

## 業務限制

- 使用者看得到的文字一律繁體中文；log 不寫個資、token 或程式碼片段。
- 只透過 PR 合併進 `main`；開 PR 前 `npm test`、`npx tsc --noEmit`、ESLint、Prettier 都要通過。
- AWS Security Agent 是漏洞來源之一，不是本專案 PR 的合併關卡。
