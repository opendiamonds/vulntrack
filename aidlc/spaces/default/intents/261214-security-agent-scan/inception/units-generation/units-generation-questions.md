# Units Generation 問題：AWS Security Agent 掃描功能

依你的要求，答案明確的部分直接採預設，只請你核准拆法。

## 拆分計畫（預設）

- **拆法**：依「是否需要主線骨架」切成兩個 Unit；本機單一行程、同一個 `npm run dev` 一起執行（monolithic），不另外部署。
- **U1 `u1-scan-domain`（library，M）**：純領域與 adapter，不需要骨架即可完成並測試。
  - 結果型別移到共用模組，ScanService 只透過注入的介面寫入紀錄（設計審查 R-01）。
  - `ScanRecord` 改成新欄位與狀態（進行中／完成／失敗／逾時）；`ScanImportStore` 新增「建立進行中」「完成時更新」「中斷改失敗」「新到舊列出」（R-02、R-03）；連動的既有測試一起改。
  - CodeReviewRegistry 介面與記憶體實作；TargetUrl 名稱排除規則；ReportIntake 的細節欄位與缺識別碼略過；60 分鐘逾時保留 AWS 掃描工作編號；重啟復原邏輯。
- **U2 `u2-scan-web`（service，M）**：骨架合併並經 PO 核准後才接上。
  - `ScanImportStore`、CodeReviewRegistry 的 Drizzle 實作（接主線漏洞表與 `data/app.db`）。
  - 「掃描」頁 Hono 路由與 JSX 畫面（開始掃描、上傳、紀錄列表）、漏洞詳細頁的掃描連結、啟動時呼叫重啟復原。
  - 確認主線來源清單含「AWS Security Agent」（US4.1）。
- **依賴**：U2 依賴 U1；U1 不依賴其他 Unit。
- **骨架**：本工作不另做骨架，接在主線骨架之上（`team-practices.md` Walking Skeleton）；U1 骨架前就能做，U2 等骨架。
- **待決**：OQ1、OQ2 在 U1／U2 的程式計畫中決定。

## Q1 核准拆分計畫

A. Approve Plan：照上面兩個 Unit 拆（建議）
B. Revise Plan：改成一個 Unit 一起做
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Q1：照計畫拆成兩個 Unit：U1 `u1-scan-domain`（library，骨架前可做，含設計審查 R-01～R-03 的修正）與 U2 `u2-scan-web`（service，骨架合併並經 PO 核准後才接上）；U2 依賴 U1；本機單一行程一起執行。

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
