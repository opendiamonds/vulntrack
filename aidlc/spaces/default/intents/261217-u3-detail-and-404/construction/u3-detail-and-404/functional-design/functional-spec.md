# U3 `u3-detail-and-404` 功能規格（Functional Design）

> **Unit**：U3 漏洞詳細頁與 404（Issue #4，Dev 1，kind `ui`，embedded）。
> **實作的故事**：`stories.md` 的 US6.3（AC6.3.1、AC6.3.2）；依 `unit-of-work-story-map.md`，US6.3 只分給 U3。
> **依據**：`unit-of-work.md`（U3 的負責範圍）、`unit-of-work-story-map.md`（畫面與控制項歸屬：S2-a、S2-d、S2-e、S6、`GET /vulns/:id` 屬於 U3）、`stories.md`（US6.3）、`requirements.md`（FR1.3、NFR1、NFR4、NFR8）、`components.md`（WebUI、VulnRegistry、共同約定）、`contract-summary.md`（C1、C2、C5、C7、C8、C14、C15），`mockups.md` 的 S2、S6 與 `interaction-spec.md` 的共同互動規則，以及 `functional-design-questions.md` Q1～Q5 的回答。
> **本 Unit 的類型**：`ui` Unit 只產出本檔、`frontend-components.md` 與 `traceability.json`；不新增資料表、實體或業務規則。這份文件本身就是 U3 的完整行為規格。

## 1. 範圍

### 1.1 U3 要做的

| 項目 | 說明 | 依據 |
|------|------|------|
| `VulnRegistry.getById` | 依 id 取一筆漏洞與它的狀態變更紀錄；找不到時回傳 `not_found` | C7、`unit-of-work.md` U3 |
| `GET /vulns/:id` | S2 漏洞詳細頁：S2-a 一般顯示、S2-d 待分級顯示、S2-e 已關閉顯示 | C15、`mockups.md` S2 |
| S6 找不到漏洞 | HTTP 404，頁面顯示「找不到這筆漏洞」 | AC6.3.2、`mockups.md` S6 |
| 共用的 id 解析 | 把網址的 `:id` 轉成漏洞編號；不是正整數或超出範圍就視為不存在 | Q4、`mockups.md` S6 |
| `/vulns/:id/*` 萬用 404 路由 | 對 `/vulns/:id` 底下還沒有路由的任何路徑、任何方法都回 S6（404） | Q4 = B |
| GitHub Issue 區塊（唯讀） | 已有 Issue 時顯示編號與連結；沒有時顯示「尚未開 GitHub Issue」 | AC6.3.1、Q2 = A |
| 狀態變更紀錄區塊 | U3 合併時沒有紀錄，顯示「尚無狀態變更紀錄」 | AC6.3.1、Q1 = B |
| 預留位置 | 頁首的「編輯／補齊分級」按鈕、逾期標籤、變更狀態區塊、開 Issue 按鈕，都只留位置 | Q3 = A、Q5、`unit-of-work.md` U3 |

### 1.2 不在 U3 的（由其他 Unit 補上）

| 項目 | 由誰 | 依據 |
|------|------|------|
| 逾期標籤 `OverdueTag`（「⚠ 逾期 N 天」） | U5 | C5（U3 不呼叫 `isOverdue`）、US2.4 |
| 「編輯」／「補齊分級」按鈕、`GET /vulns/:id/edit`、`POST /vulns/:id` 與它們的 404 | U7 | Q3 = A、C15 |
| 變更狀態區塊（S2-b）、`POST /vulns/:id/status`、真正的狀態變更紀錄、已關閉的日期與複測方式（S2-e 其餘部分） | U6 | Q1 = B、C3（`status_changes` 表屬於 U6） |
| 開 Issue 按鈕與各種停用原因（S2-c）、`POST /vulns/:id/issue` | U13 | Q2 = A |
| 詳細頁上的結果訊息代碼（`created`、`updated`、`status`、`issue` 等） | U6、U7、U13 | `interaction-spec.md` 結果訊息代碼表 |

U3 不新增任何 `notice` 代碼，所以 `src/contracts/notices.ts` 與 `interaction-spec.md` 的代碼表都不用改。

## 2. 介面補充（只新增，不改既有約定）

依 `contract-summary.md` 的規則，Functional Design 只能「新增」。U3 新增的部分如下：

```yaml
# 加進 src/contracts/registry.ts 的 VulnRegistry（C7）
getById(id: integer):
  returns: Result<{ vuln: Vulnerability, changes: StatusChange[] }, not_found>
  notes:
    - U3 版本 changes 一律回空陣列；U6 建立 status_changes 表後改成讀表（由新到舊），呼叫端不用改
    - 只讀，不寫任何資料，不需要「今天」

# 共用的 id 解析（WebUI 內部，放在 src/web/，由 U3 建立、U6／U7／U13 使用）
parseVulnId(raw: string):
  returns: integer | null       # null 表示「當成不存在」，呼叫端一律回 S6
```

`not_found` 已在 C2 的 `VulnRegistry` 原因代碼中，不用新增。

## 3. 工作流程

### W1 開啟漏洞詳細頁 `GET /vulns/:id`

1. 以 `parseVulnId` 解析網址的 `:id`（W3）。結果是 `null` → 走 W2，回 404。
2. 呼叫 `VulnRegistry.getById(id)`。回傳 `not_found` → 走 W2，回 404。
3. 依漏洞資料決定頁面變化（第 4 節的狀態表）：一般、待分級、已關閉。
4. 渲染 S2，HTTP 200。頁面元件見 `frontend-components.md`。
5. 網址帶有 `notice` 參數時，交給共同版面的訊息區依代碼顯示（代碼由其他 Unit 加入，未知代碼不顯示，`interaction-spec.md` 共同互動規則）。

### W2 回應「找不到這筆漏洞」（S6）

1. 回 HTTP 404。
2. 以共同版面渲染 S6：標題「找不到這筆漏洞」、說明「它可能從未存在，或網址打錯了。」、連結「回漏洞列表」。
3. 不顯示任何網址內容，也不寫 log（找不到是預期中的情況，不是錯誤）。

W2 是共用的：U3 的 `GET /vulns/:id`、萬用路由（W4），以及之後 U6、U7、U13 的路由都用同一頁。

### W3 解析 `:id`

| 輸入（網址片段） | 結果 | 理由 |
|------------------|------|------|
| `1`、`42`、`9007199254740991` | 該整數 | 正整數，且在安全整數範圍內 |
| `0`、`-1` | `null` | 不是正整數 |
| `1.5`、`1e3`、`abc`、空字串 | `null` | 不是只由數字組成 |
| `007` | `null` | 有前導 0，不是一般的數字寫法，避免同一筆漏洞有多個網址 |
| 超過安全整數範圍（例如 20 位數） | `null` | 超出資料庫整數範圍，依 S6 回 404，不回 400 或 500 |

規則：只接受第一位是 1～9、後面都是 0～9 的字串，而且轉成數字後不超過安全整數上限。其餘一律 `null`。

### W4 萬用 404 路由 `/vulns/:id/*`（Q4 = B）

1. 對 `/vulns/:id` 底下的任何子路徑、任何 HTTP 方法（GET、POST 等）都回 W2（404）。
2. 不論 `:id` 存不存在都回 404：子路徑本身就還沒有功能。
3. **註冊順序**：這個路由必須在 `app.ts` 的所有功能路由之後、靜態檔案之前註冊。U6、U7、U13 加上自己的路由（例如 `POST /vulns/:id/status`）時，要註冊在它之前，才會由它們自己的路由處理；它們自己再以 W3 與 `getById` 判斷漏洞是否存在。
4. **`/vulns/new`**：`GET /vulns/new` 屬於 U7。U7 合併前，`/vulns/new` 會被 `GET /vulns/:id` 接到；`new` 不是正整數，所以回 404。U7 加入時，`GET /vulns/new` 要註冊在 `GET /vulns/:id` 之前。
5. 只涵蓋 `/vulns/:id/` 底下的路徑；`/vulns/:id` 本身（POST 編輯）由 U7 決定，U3 不處理。

## 4. 詳細頁的狀態

漏洞資料決定頁面怎麼呈現。這些狀態可以同時成立（例如一筆已關閉的待分級漏洞），各區塊依自己的條件獨立判斷。

| 狀態 | 條件 | 呈現 | 對應畫面 |
|------|------|------|----------|
| 一般 | 有優先級 | 標題旁顯示優先級標籤；修補期限顯示「<期限>（<優先級>：發現日 + <天數> 天）」 | S2-a |
| 待分級 | 優先級為空 | 標題旁顯示「待分級」標籤；在標題下方顯示提醒「這筆漏洞還沒分級：缺「<欄位>」…。補齊後系統會算出優先級與期限。」；修補期限顯示「—」；缺的欄位在基本資料中顯示「未判斷」並加 ？圖示 | S2-d |
| 已關閉 | 狀態為已關閉 | 狀態顯示「已關閉」（日期由 U6 補上）；U3 不顯示任何可操作的按鈕 | S2-e（U3 部分） |
| 有 Issue | `issueNumber` 與 `issueUrl` 都有值 | GitHub Issue 區塊顯示「#<編號> <連結> ↗」（外部連結） | S2-a、Q2 |
| 沒有 Issue | 任一個為空 | GitHub Issue 區塊顯示「尚未開 GitHub Issue」 | Q2 |
| 有來源連結 | `sourceUrl` 有值 | 基本資料的「來源連結」顯示成外部連結 ↗ | S2-d |
| 沒有來源連結 | `sourceUrl` 為空 | 顯示「—」 | S2-a |

**待分級缺哪些欄位**：依漏洞自己的資料判斷，不依來源分支（NFR7）：嚴重度為空 → 缺「嚴重度」；對外曝露為「未判斷」→ 缺「對外曝露」；公開攻擊程式為「未判斷」→ 缺「公開攻擊程式」。依這個順序列出，以「、」分隔。

**修補期限的天數**：P1 3 天、P2 14 天、P3 60 天、P4 180 天（FR2.1），取自 `TriageRules` 的同一份對照，不在畫面另寫一份。

**沒有值的欄位**：處理人、來源連結、嚴重度（待分級時）為空時顯示「—」；三態欄位為「未判斷」時顯示「未判斷」，不顯示「—」（AC2.3.4 要與「否」明顯不同）。

## 5. 顯示的欄位（AC6.3.1）

| 區塊 | 欄位 | 顯示方式 | U3 是否完成 |
|------|------|----------|-------------|
| 頁首 | 標題 | 完整標題，不截斷（列表才截斷到 80 字） | 是 |
| 頁首 | 優先級 | 優先級標籤或「待分級」 | 是 |
| 頁首 | 是否逾期 | 預留位置 | 否，U5（Q5 = B） |
| 頁首 | 狀態 | 「狀態：<中文名稱>」 | 是 |
| 基本資料 | 受影響系統、嚴重度、對外曝露、公開攻擊程式、發現日期、修補期限、處理人、來源、來源連結 | 依第 4 節 | 是 |
| GitHub Issue | 關聯 Issue 連結 | 依第 4 節 | 是 |
| 狀態變更紀錄 | 紀錄（由新到舊） | U3 時一律「尚無狀態變更紀錄」 | 否，U6（Q1 = B） |

因為「是否逾期」與「狀態變更紀錄」要等 U5、U6 合併才完整，AC6.3.1 在 `traceability.json` 記為 `Deferred`（Q5 = B）。AC6.3.2 在 U3 的範圍內完成。

## 6. 文字安全與無障礙

- 標題、受影響系統、處理人、來源連結等文字可能來自 GitHub 匯入，一律以 JSX 一般插值輸出（自動跳脫），不使用 `raw()` 或 `dangerouslySetInnerHTML`（NFR4、`interaction-spec.md`）。
- 來源連結與 Issue 連結只在網址是 `http://` 或 `https://` 開頭時才輸出成連結；其他值以純文字顯示，避免 `javascript:` 這類網址（NFR4）。
- 外部連結加 `target="_blank" rel="noopener noreferrer"`，文字後加「↗」與螢幕閱讀器文字「（開新分頁）」（`interaction-spec.md` 共同互動規則）。
- 頁面內指向本站的網址（樣式表、回漏洞列表）一律用由請求路徑算出的相對網址，沿用 `main` 上 `rootPrefix` 的作法；`/vulns/1` 的前綴是 `../`，`/vulns/1/x` 是 `../../`。
- 頁面標題（`<title>`）：詳細頁為「<漏洞標題>｜VulnTrack」，S6 為「找不到這筆漏洞｜VulnTrack」。
- 版面沿用共同版面（跳到主要內容、`<main id="main">`）；不加 inline style、`<style>` 或 JavaScript（CSP）。

## 7. 錯誤處理

| 情況 | 處理 | 回應 |
|------|------|------|
| `:id` 不合法 | W3 回 `null`，走 W2 | 404 |
| 漏洞不存在 | `getById` 回 `not_found`，走 W2 | 404 |
| `/vulns/:id/` 底下沒有路由的路徑 | W4 | 404 |
| 資料庫錯誤（程式錯誤） | 不攔截，交給 `app.onError` 的一般錯誤頁；log 只寫錯誤類別與路由樣式，不寫漏洞內容（NFR9） | 500 |

找不到是預期中的失敗，以結果物件表示（`contract-summary.md` 共通規則），不用例外。

## 8. 狀態轉換（畫面）

```mermaid
stateDiagram-v2
  [*] --> ParseId: GET /vulns/:id
  ParseId --> NotFound: id 不合法
  ParseId --> Lookup: id 合法
  Lookup --> NotFound: getById 回 not_found
  Lookup --> DetailPage: 找到漏洞
  DetailPage --> [*]: 200
  NotFound --> [*]: 404
  [*] --> NotFound: /vulns/:id/* 任何方法
```

<!-- Text fallback: GET /vulns/:id 先解析 id；不合法就到 NotFound（404）。合法就查 getById；找不到到 NotFound（404），找到就渲染詳細頁（200）。/vulns/:id/ 底下任何方法的請求直接到 NotFound（404）。 -->

U3 沒有會改變的實體狀態（漏洞的狀態流程屬於 U6），所以這裡只描述請求如何走到哪一個畫面。

## 9. 實體與規則的對照（衍生檢視）

U3 是 `ui` Unit，不新增實體與業務規則。它讀取的資料形狀定義在 `contract-summary.md` C1：

```mermaid
erDiagram
  Vulnerability ||--o{ StatusChange : "has"
  Vulnerability {
    integer id
    string title
    string affectedSystem
    string severity
    string exposure
    string exploitAvailable
    date discoveredOn
    string assignee
    string source
    string sourceUrl
    string status
    string priority
    date dueDate
    integer issueNumber
    string issueUrl
  }
  StatusChange {
    integer id
    integer vulnerabilityId
    string fromStatus
    string toStatus
    date changedOn
  }
```

<!-- Text fallback: 一筆 Vulnerability 有零到多筆 StatusChange。U3 讀取 Vulnerability 的全部顯示欄位；StatusChange 的資料表由 U6 建立，U3 時一律為空。 -->

用到的既有規則（不重寫，只引用）：

| 規則 | 來源 | U3 怎麼用 |
|------|------|-----------|
| 優先級天數（P1 3、P2 14、P3 60、P4 180） | FR2.1、`TriageRules` | 修補期限旁的說明 |
| 待分級 = 優先級為空 | FR2.4、C1 | 決定待分級顯示 |
| 文字跳脫、網址只放代碼 | NFR4 | 全頁 |
| 中文名稱來自對照表與 `SourceCatalog` | NFR7、FR1.4、C8 | 嚴重度、三態、狀態、來源的名稱 |

## 10. 測試範圍（Minimal 測試策略）

每完成一層就寫並執行該層的測試（`team.md` Testing Posture，test-after）。測試用獨立的記憶體 SQLite 與 `createApp(fakeDeps)`，經 `app.request()`（NFR1）。

| 層 | 測試 | 對應 |
|----|------|------|
| `VulnRegistry.getById` | 找得到回 `{ vuln, changes: [] }`；找不到回 `not_found` | C7 |
| `parseVulnId` | 表格式測試涵蓋 W3 全部列 | S6 |
| `GET /vulns/:id` | 一般漏洞 200 且顯示全部欄位；待分級顯示缺的欄位與「未判斷」；有 Issue 顯示連結、沒有顯示「尚未開 GitHub Issue」；匯入的 `<script>` 標題被跳脫 | AC6.3.1、NFR4 |
| 404 | 不存在的 id、`abc`、`-1`、`1.5`、過大的數字都回 404 與「找不到這筆漏洞」；`POST /vulns/999/status` 與 `GET /vulns/1/anything` 經萬用路由回 404 | AC6.3.2、vision §5「不存在的漏洞回 404」 |
