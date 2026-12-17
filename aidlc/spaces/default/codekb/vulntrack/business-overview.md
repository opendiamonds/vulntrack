# 業務概觀（Business Overview）

## 業務領域

VulnTrack 是只在本機執行的「應用系統漏洞管理」網頁工具，取代資安與應用系統團隊用 Excel 追蹤漏洞的做法（`vision.md` §1）。資料與 repo 內容全部虛構，不上線、不部署。

## 目的

- 把散在 GitHub（Dependabot 警示、AWS Security Agent 審查意見）與 AWS Security Agent 掃描報告中的漏洞集中成一份清單。
- 依固定規則「嚴重度 × 是否對外曝露 × 是否已有公開攻擊程式」算出優先級 P1～P4 與修補期限（3／14／60／180 天，從發現日起算）；任一分級欄位未判斷即為「待分級」。分級由規則決定，不由 AI 判斷。

## 目前已實作的功能

| 功能 | 說明 | 位置 |
|---|---|---|
| 漏洞列表 | `GET /`，依 P1→P4、待分級最後、期限、id 排序；彩色優先級標籤 | `src/web/routes/list.tsx` |
| 種子資料 | 空資料庫啟動時載入 10 筆虛構手動漏洞（含處理中） | `src/seed/seedData.ts` |
| 同步 GitHub（骨架） | `POST /sync`，從不連網的示範 client 匯入第一則 Dependabot 警示為待分級，以來源網址去重 | `src/sync/skeletonSync.ts` |
| 共同版面 | 頁首、主要導覽（目前只有「漏洞列表」）、跳到主要內容、訊息區、窄螢幕樣式 | `src/web/layout.tsx`、`public/style.css` |
| AWS Security Agent 掃描（實驗，無畫面） | 依 GitHub URL clone → Claude Code plugin 審查 → 解析報告 → 對應與去重；上傳報告流程；只能經 `scripts/scan-once.ts` 手動執行，寫到 `data/scans/last-run.json`，不寫資料庫 | `src/securityAgent/` |

## 規劃中、尚未實作

漏洞詳細頁（`/vulns/<id>`）、篩選與分頁、逾期標示、狀態流程與接受風險、新增／編輯表單、總覽頁、真正的 Octokit GitHub 串接、掃描與上傳的頁面、一鍵開 Issue、PR 關閉 Issue 後回寫「已修復」（README「規劃中」）。第二片（`vision-slice2.md`）為 AI 修補建議。

## 與本工作（Issue #18：SOC 通報上傳與立即漏洞盤點）的關係

repo 中目前沒有任何 SOC 相關程式或資料表。新功能會是第四種「輸入」：上傳 SOC 通報 JSON、存進新的 `soc_reports` 表，並以關鍵字／CVE 編號比對既有未關閉漏洞（`new`、`in_progress`、`fixed`）。可沿用的擴充點與限制見 `architecture.md`「Key Design Decisions」與 `code-quality-assessment.md`「與 Issue #18 相關的風險」。

## 使用者

資安人員（同步、分級、結案）、開發人員（修補）；沒有登入與權限（`vision.md` §3）。
