# 業務概觀（Business Overview）

## 產品是什麼

VulnTrack 是一個**只在本機執行**的應用系統漏洞管理網頁（`package.json:5`）。它的定位是「漏洞來源上面的統一管理層」：Dependabot、AWS Security Agent、人工發現（之後可接 CodeMender）都是漏洞來源，VulnTrack 不管漏洞從哪個工具來，都統一排出優先級、追蹤修補期限，設計上不綁定特定雲廠商（`vision.md` §1、`docs/architecture-overview.md`「一句話」）。

要解決的問題：團隊原本用 Excel 追漏洞，掃描結果散在 GitHub 的 Dependabot 警示與 PR 審查意見，要人工抄寫、另外開單、回頭對表；而漏洞從公開到被攻擊的時間已縮短到幾天甚至幾小時（`vision.md` §1）。

資料與 repo 內容全部虛構；不上線、不部署、不使用 Docker、不建 CI/CD（`vision.md` §3、§7）。

## 使用者

- **資安人員**：同步 GitHub、補齊分級欄位、開修補 Issue、填複測方式結案。
- **開發人員**：從 Issue 進來修補、以 PR 關閉 Issue。

## 核心業務規則

優先級由固定規則計算，不是 AI 判斷；「對外曝露」「已有公開攻擊程式」由人判斷填寫（`vision.md` §2、`src/triage/triageRules.ts`）：

| 優先級 | 修補期限 | 條件 |
|---|---|---|
| P1 | 3 天 | Critical 或 High，且對外曝露，且已有公開攻擊程式 |
| P2 | 14 天 | 其他 Critical；或 High 且（對外曝露或已有公開攻擊程式） |
| P3 | 60 天 | 其他 High；或 Medium 且對外曝露 |
| P4 | 180 天 | 其餘 |

- 期限從「發現日」起算；任一分級欄位為「未判斷」或嚴重度為空 → 「待分級」（`priority` 為 `null`，沒有期限；`src/contracts/domain.ts:16-18`）。
- 狀態：`new`（新發現）→ `in_progress`（處理中）→ `fixed`（已修復）→ `closed`（已關閉）；P2～P4 可 `risk_accepted`（接受風險），P1 不可（`src/contracts/domain.ts:20-49`；狀態流程本身尚未實作）。
- **「未關閉」尚無程式定義**：`src/`、`test/` 中沒有 open／closed 狀態集合常數；`fixed`、`risk_accepted` 是否算「未關閉」需由需求決定（與 Issue #15 直接相關）。
- **受影響系統**（`affectedSystem`）是必填、`trim()` 後保存的自由文字，沒有大小寫或全半形正規化（`src/registry/vulnRegistry.ts:52`）；Dependabot 匯入寫成 `套件名（manifest 路徑）`（`src/sync/skeletonSync.ts:38`），所以每個套件各自成為一個「系統」。
- 來源：手動、Dependabot、AWS Security Agent（`src/sources/sourceCatalog.ts`）。

## 功能現況

以 `main`（commit `6b9bda6`，已合併 `unit/ui-style`）為準。

**已實作**（walking skeleton＋版面改版）：
- 啟動時建表，空資料庫自動載入 10 筆虛構手動漏洞（P1～P4 都有，10 個不同的受影響系統，狀態只有新發現／處理中，3 筆期限早於今天）。
- 漏洞列表頁（依優先級、期限排序，彩色優先級標籤）。
- 「同步 GitHub」：從不連網的示範 client 匯入一筆「待分級」Dependabot 漏洞，以來源網址去重；成功／未設定／失敗三種訊息。
- 共同版面：頁首、主要導覽（目前只有「漏洞列表」）、跳到主要內容、窄螢幕樣式，頁內網址皆為相對網址。
- AWS Security Agent 掃描的領域模組（`src/securityAgent/`）與其測試已在程式中，但尚未接上 HTTP 與畫面。

**規劃中、尚未實作**：依受影響系統彙總頁 `GET /systems`（Issue #15，本次工作）、漏洞詳細頁與 404、篩選與分頁、逾期標示、狀態流程與接受風險、新增／編輯表單、總覽頁、真正的 GitHub 串接（Octokit）、AWS Security Agent 審查意見匯入與掃描畫面、PR 關閉後回寫「已修復」、一鍵開 GitHub Issue、第二片 AI 修補建議（`vision-slice2.md`）。

頁面與路由見 `api-documentation.md`；執行方式與環境變數見 `technology-stack.md`。
