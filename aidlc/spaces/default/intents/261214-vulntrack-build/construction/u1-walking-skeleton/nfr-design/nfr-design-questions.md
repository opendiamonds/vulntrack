# U1 骨架 NFR Design 問題

> Unit：`u1-walking-skeleton`。依據：本 Unit 的 `nfr-requirements/` 六份文件、`functional-design/functional-spec.md`、`contract-summary.md`（C3、C14）。
> 已經定案、不再問的：不擋 CSRF（NFR6.2）、不做效能測試（NFR10.2）、只印必要事件（NFR9.1）、不自動重試（共通規則）、技術棧固定。下面只問「怎麼做」還沒決定、又會影響後續 Unit 的地方。

## Q1. [可靠性／擴充性] 啟動時的「建表與補欄位」怎麼做？

C3 規定：表不存在就建立、缺欄位就 `ALTER TABLE ADD COLUMN`，不刪不改。之後每個 Unit 都會加欄位或加表，所以這個做法會被所有人用到。

A. 以 Drizzle 的 schema 定義為唯一來源：啟動時讀每張表的 Drizzle 定義，和 `PRAGMA table_info` 比對，缺的表就建、缺的欄位就補；後續 Unit 只要改 schema 檔，不必另寫 SQL
B. 使用 `drizzle-kit push`：工具會自動比對，但可能刪除或改型別，且需要互動確認，違反「不刪不改」
C. 每張表另外手寫一份建表與補欄位的 SQL 清單，和 Drizzle schema 並存
X. Other (please specify)

[Answer]: A

## Q2. [資安] 回應要不要加上安全相關的 HTTP 標頭？

Q1（NFR Requirements）已決定不擋 CSRF。另外可以低成本加一層防護：讓瀏覽器拒絕被別的網站用框架嵌入、不猜測檔案類型、只載入本機的 CSS。

A. 用 Hono 內建的 `secureHeaders` 加上預設安全標頭，並設定內容安全政策（CSP）只允許本機的資源、不允許內嵌 script；在 `createApp` 一處設定，所有頁面自動套用
B. 只加預設標頭，不設 CSP
C. 不加
X. Other (please specify)

[Answer]: A

## Q3. [可觀測性／可測試性] 終端機紀錄怎麼寫？

NFR3.2、NFR9.2 要求紀錄中不能出現 token、個資、漏洞標題。

A. 定義一個小的 `Logger` 介面放進 `AppDeps`：正式執行時印到終端機；測試時換成收集紀錄的假 logger，就能用測試證明 token 不會出現在紀錄裡
B. 直接用 `console.log`／`console.error`，靠 PR 審查把關
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- 建表與補欄位：以 Drizzle 的 schema 定義為唯一來源；啟動時和 `PRAGMA table_info` 比對，缺表就建、缺欄位就補，不刪不改；後續 Unit 只改 schema 檔（Q1）。
- 安全標頭：在 `createApp` 一處用 Hono 內建的 `secureHeaders`，加上預設安全標頭與 CSP（只允許本機資源、不允許內嵌 script），所有頁面自動套用（Q2）。
- 終端機紀錄：定義小的 `Logger` 介面放進 `AppDeps`；正式執行印到終端機，測試換成收集紀錄的假 logger，用測試證明 token 不出現在紀錄裡（Q3）。

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
