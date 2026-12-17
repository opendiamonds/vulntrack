# U3 `u3-detail-and-404` 畫面元件（Frontend Components）

> 依據：`functional-spec.md`（本 Unit 的行為規格）、`mockups.md` S2-a、S2-d、S2-e、S6、`interaction-spec.md`（共同互動規則、`PriorityBadge`、`OverdueTag`）、`unit-of-work.md` U3、`unit-of-work-story-map.md`（畫面歸屬）、`contract-summary.md` C1、C8、C15，以及 `functional-design-questions.md` Q1～Q5。
> 這些是 Hono JSX 的伺服器端元件，沒有瀏覽器端 JavaScript；「狀態」在渲染時由資料決定（`interaction-spec.md`）。型別以 TypeScript 表示，不使用 `any`。

## 1. 元件階層

```
DetailPage                         （GET /vulns/:id，HTTP 200）
└─ Layout                          （main 上已有的共同版面）
   ├─ NoticeArea                   （依 notice 代碼；U3 不加代碼）
   ├─ BackLink                     「← 回漏洞列表」
   ├─ DetailHeader
   │  ├─ 標題 <h1>
   │  ├─ PriorityBadge             （有優先級：P1～P4；沒有：待分級）
   │  ├─ [OverdueTag 位置]          （U5）
   │  ├─ 「狀態：<名稱>」
   │  └─ [編輯／補齊分級 按鈕位置]  （U7）
   ├─ UntriagedHint                （只在待分級時）
   ├─ BasicInfo                    「基本資料」
   ├─ IssueSection                 「GitHub Issue」
   │  └─ [開 Issue 按鈕與原因位置]  （U13）
   ├─ [StatusChangeForm 位置]       （U6）
   └─ StatusHistory                「狀態變更紀錄」

NotFoundPage                       （S6，HTTP 404）
└─ Layout
   ├─ <h1>找不到這筆漏洞</h1>
   ├─ 「它可能從未存在，或網址打錯了。」
   └─ 「回漏洞列表」連結
```

`[... 位置]` 是後續 Unit 的插入點：U3 只在固定位置留下空的容器或不輸出，不輸出任何文字或按鈕。後續 Unit 在同一個檔案的同一個位置加入自己的元件，不需要改動其他區塊。

## 2. 元件說明

### 2.1 `DetailPage`

| Prop | Type | 說明 |
|------|------|------|
| vuln | `Vulnerability` | `getById` 回傳的漏洞 |
| changes | `StatusChange[]` | U3 時一律為空陣列 |
| sources | `SourceCatalog` | 取來源中文名稱（C8） |
| requestPath | `string` | `c.req.path`，算相對網址前綴 |
| notice | `NoticeQuery` | 已驗證的訊息參數；U3 不認得任何代碼時訊息區不顯示 |

頁面標題：「<漏洞標題>｜VulnTrack」。導覽列不標示目前頁面（詳細頁不在導覽列中）。

### 2.2 `BackLink`

一般連結「← 回漏洞列表」，連到網站根目錄的相對網址（`/vulns/1` 為 `../`）。箭頭 `←` 加 `aria-hidden="true"`，螢幕閱讀器只讀「回漏洞列表」。

### 2.3 `DetailHeader`

| 狀態 | 輸出 |
|------|------|
| 有優先級 | `<h1>` 完整標題 + 優先級標籤（沿用列表的 `priority priority-p1` 等樣式類別）+「狀態：<名稱>」 |
| 待分級 | 標籤改成「待分級」（`priority priority-untriaged`） |
| 任何狀態 | 不輸出逾期標籤（U5）與編輯按鈕（U7，Q3 = A） |

### 2.4 `UntriagedHint`

只在優先級為空時輸出。提醒樣式（ℹ，`role="status"`）：「這筆漏洞還沒分級：缺「<欄位>」。補齊後系統會算出優先級與期限。」缺的欄位依 `functional-spec.md` 第 4 節的順序列出。U3 不放「補齊分級」連結（Q3 = A），由 U7 加入。

### 2.5 `BasicInfo`

以描述清單（`<dl>`）呈現，標籤與值成對，螢幕閱讀器能依序讀出。

| 標籤 | 值 |
|------|----|
| 受影響系統 | 文字 |
| 嚴重度 | Critical／High／Medium／Low；為空時「—」 |
| 對外曝露 | 是／否／未判斷（未判斷加 ？圖示，`aria-hidden="true"`） |
| 公開攻擊程式 | 同上 |
| 發現日期 | `YYYY-MM-DD` |
| 修補期限 | 「<期限>（<優先級>：發現日 + <天數> 天）」；待分級時「—」 |
| 處理人 | 文字；為空時「—」 |
| 來源 | `SourceCatalog` 的中文名稱 |
| 來源連結 | `http(s)://` 開頭時輸出外部連結 ↗；其他值純文字；為空時「—」 |

### 2.6 `IssueSection`

| 狀態 | 輸出 |
|------|------|
| 有 Issue | 「#<編號>」+ 外部連結（顯示 Issue 網址）↗ |
| 沒有 Issue | 「尚未開 GitHub Issue」 |

外部連結規則與 `BasicInfo` 的來源連結相同。U13 之後在這個區塊加上「開 GitHub Issue」按鈕、停用原因與「已有 Issue，不會再開新的」（S2-c）。

### 2.7 `StatusHistory`

| 狀態 | 輸出 |
|------|------|
| `changes` 為空（U3 時一律如此） | 「尚無狀態變更紀錄」（Q1 = B） |
| `changes` 有資料（U6 之後） | 由新到舊列出，格式由 U6 決定 |

### 2.8 `NotFoundPage`

| Prop | Type | 說明 |
|------|------|------|
| requestPath | `string` | 算相對網址前綴；`/vulns/1/x` 的「回漏洞列表」是 `../../` |

頁面標題「找不到這筆漏洞｜VulnTrack」；HTTP 404。不顯示網址中的任何文字。U6、U7、U13 的路由對不存在的漏洞也回這個元件。

## 3. 互動流程

詳細頁本身沒有表單（U3 範圍內）。互動只有：

| 動作 | 結果 |
|------|------|
| 點「← 回漏洞列表」 | 回到 S1 |
| 點來源連結或 Issue 連結 | 在新分頁開啟 GitHub |
| 開啟不存在或不合法的 `/vulns/:id` | S6（404） |
| 對 `/vulns/:id/` 底下沒有功能的路徑送出任何請求 | S6（404），見 `functional-spec.md` W4 |

## 4. 表單驗證

U3 沒有表單，所以沒有表單驗證。網址的 `:id` 由 `parseVulnId` 檢查（`functional-spec.md` W3）；`notice` 等查詢參數沿用 `main` 上列表頁的驗證方式，不合法的值直接忽略。

## 5. 對其他程式的呼叫

| 呼叫 | 用途 | 約定 |
|------|------|------|
| `deps.registry.getById(id)` | 取漏洞與紀錄 | C7（U3 新增） |
| `deps.sources.getSource(code)` | 來源中文名稱 | C8 |
| `severityLabels`、`triStateLabels`、`vulnStatusLabels` | 列舉的中文名稱 | C1（`src/contracts/domain.ts`） |
| `TriageRules` 的優先級天數對照 | 修補期限說明 | C5（只讀對照，不呼叫 `isOverdue`） |

## 6. 響應式與樣式

- 沿用共同版面與 `public/style.css`；U3 只新增詳細頁需要的少量樣式類別（區塊卡片、描述清單），不改既有類別。
- 窄螢幕（< 768px）時，描述清單改成標籤在上、值在下（`interaction-spec.md` 響應式規則總表）。
- 色彩之外一律另有文字或圖示：優先級標籤有文字、未判斷有 ？圖示與文字、外部連結有 ↗ 與螢幕閱讀器文字。
