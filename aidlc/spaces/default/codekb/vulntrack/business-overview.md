# 業務概觀（vulntrack）

## 產品定位

VulnTrack 是只在本機執行（`http://127.0.0.1:3000`）的應用系統漏洞管理工具，定位在各種漏洞來源（Dependabot、AWS Security Agent、之後的 CodeMender、人工發現）之上的統一管理層：不論漏洞從哪個工具來，都依「嚴重度 × 是否對外曝露 × 是否已有公開攻擊程式」排出 P1～P4 與修補期限、追蹤狀態、一鍵開 GitHub 修補 Issue，並在 Issue 被 PR 關閉後回寫「已修復」。AWS Security Agent 是漏洞來源之一，不是本專案 PR 的合併關卡。資料與 repo 內容全部虛構（`vision.md` §1、§7）。

## 目前程式碼已實作的業務能力

本 repo 目前只有 **AWS Security Agent 掃描** 這一塊（需求 FR4.9、FR4.11、US1.6、US1.7、假設 A17）；漏洞列表、分級規則、狀態流程、GitHub 同步、伺服器與資料庫由其他成員開發中，尚不在 repo 內。

| 能力 | 說明 | 狀態 |
|------|------|------|
| 依 GitHub URL 自動掃描（實驗） | 驗證 URL 與 owner 白名單 → 淺層 clone 到 `data/scans/<scanId>/` → 以 Claude Code CLI 執行 `aws-agents-for-devsecops` plugin 完整審查（約 45 分鐘，逾時 60 分鐘）→ 解析 `list-findings` JSON → 產生待匯入漏洞 → 刪除工作目錄 | 領域流程與真實 adapter 完成；未接 HTTP／畫面 |
| 上傳報告 | 使用者上傳 `aws securityagent list-findings` 格式 JSON（上限 1 MB）並填目標 URL；自動掃描停用時仍可用 | 領域流程完成；未接 HTTP／畫面 |
| 匯入與去重 | 只匯入 `status: ACTIVE`；去重鍵為「目標 repo + findingId」；匯入的漏洞一律來源「AWS Security Agent」、狀態「新發現」、待分級（曝露、攻擊程式為未判斷）、嚴重度由 `riskLevel` 對應或留空 | 完成（記憶體 store） |
| 掃描紀錄 | 每次掃描（成功或失敗）留一筆紀錄：方式、目標、commit、起訖時間、狀態、失敗原因、finding／新建／略過數；失敗的掃描不寫入任何漏洞 | 介面與記憶體實作完成；DB 未接 |
| 失敗原因分類 | clone 失敗、找不到 Claude Code、Agent Space 未設定、審查失敗、逾時、輸出格式不符、其他；各有繁體中文訊息 | 完成 |

## 主要角色

- **資安人員**：觸發掃描或上傳報告，補上分級欄位。
- **平台（VulnTrack）**：只透過 Claude Code CLI 間接執行審查；本身不呼叫 AWS API、不執行 setup（Agent Space、IAM role、S3 bucket 由人事先建立）。

## 業務規則（程式中可見）

- 自動掃描預設關閉（`SECURITY_AGENT_ENABLED`）；同一時間只跑一個掃描。
- 目標只接受 `https://github.com/<owner>/<repo>`，owner 在 `SECURITY_AGENT_ALLOWED_OWNERS` 白名單（不分大小寫）。
- 被掃描的程式碼與報告一律視為不受信任資料。
- 標題超過 200 字截斷加「…」；發現日期換成本機日曆日，無法解析時用掃描當天。

技術細節見 `architecture.md`、`component-inventory.md`；需求落差見 `code-quality-assessment.md`。
