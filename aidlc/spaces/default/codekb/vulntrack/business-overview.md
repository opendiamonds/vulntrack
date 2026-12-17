# 業務概觀（Business Overview）

## 業務領域

VulnTrack 是只在本機執行的「應用系統漏洞管理」網頁工具，取代資安與應用系統團隊用 Excel 追蹤漏洞的做法（`vision.md` §1）。資料與 repo 內容全部虛構，不上線、不部署。

## 目的

- 把散在 GitHub（Dependabot 警示、AWS Security Agent 審查意見）與 AWS Security Agent 掃描報告中的漏洞集中成一份清單。
- 依固定規則「嚴重度 × 是否對外曝露 × 是否已有公開攻擊程式」算出優先級 P1～P4 與修補期限（3／14／60／180 天，從發現日起算）；任一分級欄位未判斷即為「待分級」。分級由規則決定，不由 AI 判斷。

## 目前已實作的功能

| 功能 | 說明 | 位置 |
|---|---|---|
| 漏洞列表 | `GET /`，依 P1→P4、待分級最後、期限、id 排序；彩色優先級標籤；待分級列出缺的分級欄位 | `src/web/routes/list.tsx` |
| 漏洞詳細頁 | `GET /vulns/:id`；id 不合法或不存在回繁中 404；外部連結只接受 http(s) | `src/web/routes/detail.tsx` |
| 受影響系統彙總 | `GET /systems`，各系統未關閉漏洞的 P1～P4／待分級／合計 | `src/web/routes/systems.tsx`、`src/registry/systemSummary.ts` |
| SOC 通報與立即盤點 | `GET/POST /soc`、`GET /soc/:id`；上傳 JSON 通報、存檔、每次開啟以當下漏洞重新盤點（Issue #18） | `src/web/routes/soc.tsx`、`src/soc/` |
| 掃描頁（上傳報告） | `GET /scans`、`POST /scans/upload`、`GET /scans/:id`；選系統上傳 AWS Security Agent 報告，匯入為待分級漏洞並留掃描紀錄 | `src/securityAgent/web/`、`src/securityAgent/drizzle/` |
| 種子資料 | 空資料庫啟動時載入 10 筆虛構手動漏洞（含處理中） | `src/seed/seedData.ts` |
| 同步 GitHub（骨架） | `POST /sync`，從不連網的示範 client 匯入第一則 Dependabot 警示為待分級，以來源網址去重 | `src/sync/skeletonSync.ts` |
| 漏洞趨勢 | `GET /trends`，4／12／26 週的新增與結案趨勢（Issue #19，本次只讀檔頭） | `src/web/routes/trends.tsx`、`src/analytics/` |
| 漏洞分析代理（實驗，預設關閉） | `GET /agent`、`POST /agent/questions`（Issue #20）：留言板形式，一次一個問題、無對話；以程式組成的 9 欄漏洞快照（不含處理人與連結）交給本機 Claude Code（不提供工具）在背景回答，同時只分析一則，180 秒逾時；最近 10 則存在記憶體；處理中要手動重新整理；`ANALYSIS_AGENT_ENABLED=true` 才啟用 | `src/analysisAgent/` |
| 共同版面 | 頁首、主要導覽（漏洞列表、掃描、SOC 通報、受影響系統、漏洞趨勢、漏洞分析代理）、跳到主要內容、訊息區、全站繁中 404 | `src/web/layout.tsx`、`src/web/components.tsx` |
| AWS Security Agent 自動掃描（實驗，無畫面） | 依 GitHub URL clone → Claude Code plugin 審查 → 解析 → 匯入；網頁上 `ScanService` 一律以停用建立，只能經 `scripts/scan-once.ts` 手動執行 | `src/securityAgent/` |

## 規劃中、尚未實作

篩選與分頁、逾期標示、狀態變更畫面、新增／編輯表單、真正的 Octokit GitHub 串接、網頁上的自動掃描（`POST /scans`）、一鍵開 Issue、PR 關閉 Issue 後回寫「已修復」（README「規劃中」）。第二片（`vision-slice2.md`）為 AI 修補建議。

## 與本工作（Issue #49：分析代理改為聊天畫面）的關係

Issue #20 已交付的分析代理（見上表）是「送出 → 換頁 → 手動重新整理」的單則問答。Issue #49 要改成聊天機器人畫面：手寫 `public/agent-chat.js`（CSP 改 `script-src 'self'`）、不換頁送出、輪詢讓回答自動出現、多輪對話（提示詞帶前幾輪，最多 10 輪）、開新對話、以 `textContent` 呈現、無 JavaScript 時仍可用、同源 JSON API（zod 1～500 字、忙碌 409、關閉時 403／503）。現況哪些可沿用、哪些要新增，見 `code-quality-assessment.md`「與 Issue #49 相關的風險」。分級仍由規則決定，代理不寫回漏洞資料。

## 使用者

資安人員（同步、分級、結案）、開發人員（修補）；沒有登入與權限（`vision.md` §3）。
