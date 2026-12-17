# Dev 2 規則模組的元件設計（Issue #6～#8）

> 來源：
> - `inception/requirements-analysis/requirements.md`：FR2.1～FR2.4、FR3.1～FR3.4、A21～A26、OQ5。
> - `inception/user-stories/stories.md`：US2.1、US2.2、US2.4、US2.5、US4.3～US4.7。
> - `domain-design-questions.md` 的回答 Q1～Q4。
> - `inception/practices-discovery/team-practices.md`：檔案範圍、介面協調。
>
> 這份工作要寫的元件只有 `PriorityRules` 與 `StatusRules`（`src/domain/`）。`VulnData`、`VulnWeb`、`GitHubSync` 是其他組員負責的協作元件，列出來只是為了說清楚誰呼叫規則模組、資料歸誰擁有。它們的內部設計不在這份工作範圍內。

## 元件目錄

```yaml
components:
  - name: PriorityRules
    summary: 依分級欄位算出優先級、修補期限與是否逾期（Issue #6、#7，Dev 2）
    behaviour: >
      純函式，不讀系統時鐘、不存取資料庫、不呼叫網路，「今天」由呼叫端傳入（A22）。
      優先級依嚴重度 × 是否對外曝露 × 是否已有公開攻擊程式，對照 FR2.1 的 16 列表格，得出 P1～P4。
      三個分級欄位任一缺值或為「未判斷」時是待分級：沒有優先級、沒有期限，並回報缺值的欄位（FR2.4）。
      期限 = 發現日期 + 天數（P1 3 天、P2 14 天、P3 60 天、P4 180 天），以日曆日計算，跨月、跨年、閏年都要正確（FR2.2、A21）。
      發現日期不是合法的 YYYY-MM-DD 日曆日時，回傳錯誤結果「發現日期不是有效的日期」，不丟例外（A23）。
      逾期 = 今天晚於期限，且狀態不是「已關閉」或「接受風險」；待分級不算逾期，期限當天不算逾期（FR2.3、主線 A5）。
      規則不依漏洞來源分支（NFR7）。
    responsibilities:
      - 優先級對照表與四級天數
      - 待分級判斷與缺值欄位清單
      - 修補期限計算與日期合法性檢查
      - 逾期判斷
    depends_on: []
    dependents:
      - component: StatusRules
        interaction: 取得優先級與是否待分級，判斷能否接受風險
      - component: VulnWeb
        interaction: 表單、列表、詳細頁、總覽顯示優先級、期限、逾期
      - component: GitHubSync
        interaction: 匯入漏洞後算出優先級與期限
    external_dependencies: []
    entities: []

  - name: StatusRules
    summary: 驗證狀態變更，並產生狀態變更紀錄的內容（Issue #8，Dev 2）
    behaviour: >
      純函式。輸入目前漏洞、目標狀態、變更來源（使用者或同步）、理由、複測方式與今天。
      輸出有兩種：一種是「允許」，附上一筆紀錄內容；另一種是「拒絕」，附上繁體中文原因與有問題的欄位。不丟例外（A23）。
      允許的轉換依主線 FR3.1 的六列：
      新發現→處理中（無條件）；
      處理中→已修復（無條件）；
      新發現→已修復（只限同步）；
      已修復→已關閉（必填複測方式）；
      新發現、處理中、已修復→接受風險（P2～P4 且必填理由）；
      接受風險→處理中（必填理由）。
      拒絕依以下順序判斷（A24）：
      (1) 目標狀態等於目前狀態，或目前狀態是「已關閉」：只回報一個原因；
      (2) 轉換不在表內：只回報一個原因，並說明允許的下一步；
      (3) 轉換在表內：一次回報所有違反的條件。
      只含空白的理由或複測方式視為未填。P1 不能接受風險。
      待分級的漏洞改成接受風險時，回報「待分級的漏洞要先補齊分級欄位，才能接受風險」與缺值欄位（取自 PriorityRules）。
      同步來源的理由固定為「關聯 Issue 已由合併的 PR 關閉」，呼叫端不能另傳。
      同步要求把「已修復」「已關閉」「接受風險」的漏洞改成已修復時，回傳一般的拒絕；同步看到拒絕就略過，不寫紀錄（Q3）。
      另提供「目前允許的下一步」清單，依目前狀態、變更來源與優先級決定，與驗證結果一致（Q4）。
      紀錄內容依 VulnData 定義的 StatusChange 形狀產生，日期為傳入的今天；寫入資料庫由呼叫端負責（Q2、FR3.4）。
    responsibilities:
      - 狀態轉換表與每列的條件
      - 拒絕判斷順序與繁體中文原因
      - 同步來源的固定理由
      - 允許的下一步清單
      - 產生狀態變更紀錄的內容（不寫入）
    depends_on:
      - component: PriorityRules
        interaction: 取得優先級、是否待分級與缺值欄位
        style: sync
    dependents:
      - component: VulnWeb
        interaction: 詳細頁變更狀態、狀態選單只列允許的下一步
      - component: GitHubSync
        interaction: PR 合併關閉 Issue 時把漏洞改成已修復
    external_dependencies: []
    entities: []

  - name: VulnData
    summary: 協作元件（彥志）：共用 Vuln、StatusChange 型別與 SQLite 資料表，不屬於這份工作
    behaviour: >
      在骨架 PR 中定義共用型別與資料表（OQ5、Q2），負責讀寫資料庫。
      規則模組只讀取 Vuln 欄位、照 StatusChange 形狀產生內容，不呼叫它。
    responsibilities:
      - Vuln 與 StatusChange 的型別與資料表
      - 讀寫 data/app.db
    depends_on: []
    dependents:
      - component: VulnWeb
        interaction: 讀寫漏洞與狀態變更紀錄
      - component: GitHubSync
        interaction: 寫入匯入的漏洞與同步產生的紀錄
    external_dependencies:
      - name: SQLite（better-sqlite3 + Drizzle ORM）
        kind: database
        purpose: 儲存漏洞與狀態變更紀錄
    entities:
      - name: Vuln
        identifier: id
        attributes: [id, source, severity, internetExposed, exploitPublic, discoveredOn, status]
      - name: StatusChange
        identifier: id
        attributes: [id, vulnId, fromStatus, toStatus, changedOn, reason, retestMethod, changeSource]
        references:
          - entity: Vuln
            owned_by: VulnData
            relationship: 每筆狀態變更紀錄屬於一筆漏洞

  - name: VulnWeb
    summary: 協作元件（彥志、彥煒 #9／#10）：Hono 路由與畫面，不屬於這份工作
    behaviour: >
      顯示規則模組算出的結果。狀態變更一律先呼叫 StatusRules，允許時才寫入紀錄。
    responsibilities:
      - 表單、列表、詳細頁、總覽的路由與畫面
    depends_on:
      - component: PriorityRules
        interaction: 顯示優先級、期限、逾期
        style: sync
      - component: StatusRules
        interaction: 驗證狀態變更、取得允許的下一步
        style: sync
      - component: VulnData
        interaction: 讀寫漏洞與紀錄
        style: sync
    dependents: []
    external_dependencies: []
    entities: []

  - name: GitHubSync
    summary: 協作元件（金泓）：GitHub 同步匯入與回寫已修復，不屬於這份工作
    behaviour: >
      匯入漏洞後呼叫 PriorityRules。PR 合併關閉 Issue 時，以同步來源呼叫 StatusRules；被拒絕就略過，不另寫規則。
    responsibilities:
      - 匯入 Dependabot、AWS Security Agent 結果
      - 偵測 PR 關閉 Issue 並回寫狀態
    depends_on:
      - component: PriorityRules
        interaction: 匯入後算出優先級與期限
        style: sync
      - component: StatusRules
        interaction: 以同步來源把漏洞改成已修復
        style: sync
      - component: VulnData
        interaction: 寫入漏洞與紀錄
        style: sync
    dependents: []
    external_dependencies:
      - name: GitHub API（@octokit/rest，測試用假 client）
        kind: third-party-api
        purpose: 讀取警示、Issue 與 PR
    entities: []
```

## 元件圖

```mermaid
flowchart LR
  subgraph Dev2["這份工作 src/domain"]
    PR["PriorityRules"]
    SR["StatusRules"]
  end
  VD["VulnData 彥志"]
  VW["VulnWeb 彥志"]
  GS["GitHubSync 金泓"]
  SR -->|取得優先級與缺值欄位| PR
  VW -->|顯示優先級 期限 逾期| PR
  VW -->|驗證狀態變更 允許的下一步| SR
  VW -->|讀寫漏洞與紀錄| VD
  GS -->|匯入後分級| PR
  GS -->|同步改成已修復| SR
  GS -->|寫入漏洞與紀錄| VD
```

<!-- Text fallback: StatusRules 呼叫 PriorityRules；VulnWeb 呼叫 PriorityRules、StatusRules、VulnData；GitHubSync 呼叫 PriorityRules、StatusRules、VulnData。規則模組不呼叫 VulnData，只讀取它定義的型別。 -->

## 元件摘要

| Component | Purpose | Depends On | Dependents | Entities Owned |
|-----------|---------|------------|------------|----------------|
| PriorityRules | 優先級、期限、逾期（#6、#7） | — | StatusRules、VulnWeb、GitHubSync | — |
| StatusRules | 狀態變更驗證、紀錄內容、允許的下一步（#8） | PriorityRules | VulnWeb、GitHubSync | — |
| VulnData（協作） | 共用型別與資料表 | — | VulnWeb、GitHubSync | Vuln、StatusChange |
| VulnWeb（協作） | 路由與畫面 | PriorityRules、StatusRules、VulnData | — | — |
| GitHubSync（協作） | 同步匯入與回寫 | PriorityRules、StatusRules、VulnData | — | — |

## 實體擁有權

| Entity | Owning Component | Identifier | Attributes | References |
|--------|------------------|------------|------------|------------|
| Vuln | VulnData | id | id, source, severity, internetExposed, exploitPublic, discoveredOn, status | — |
| StatusChange | VulnData | id | id, vulnId, fromStatus, toStatus, changedOn, reason, retestMethod, changeSource | Vuln（每筆紀錄屬於一筆漏洞） |

屬性名稱是暫定的，以彥志在骨架 PR 中定案的名稱為準（OQ5、Q2）。規則模組的輸入、輸出值型別（例如分級結果、拒絕原因與欄位）沒有自己的識別碼，不是實體，在 Functional Design 定義。

## 外部依賴

| Component | Dependency | Kind | Purpose |
|-----------|------------|------|---------|
| PriorityRules | — | — | 純函式，沒有外部依賴 |
| StatusRules | — | — | 純函式，沒有外部依賴 |
| VulnData | SQLite（better-sqlite3 + Drizzle） | database | 儲存漏洞與紀錄 |
| GitHubSync | GitHub API（@octokit/rest） | third-party-api | 讀取警示、Issue 與 PR |

## 理由

| 元件 | 為什麼獨立 |
|------|------------|
| PriorityRules | 關注點獨立：只看分級欄位與日期。變更節奏也不同：天數或對照表調整時，不影響狀態流程。對應 Issue #6、#7，可以先做、先合併。 |
| StatusRules | 關注點獨立：只看狀態與變更條件。對應 Issue #8，有自己的表格與拒絕順序。它依賴 PriorityRules，但 PriorityRules 不依賴它，沒有循環。 |
| VulnData／VulnWeb／GitHubSync | 分別由彥志、金泓擁有（`team-practices.md` 檔案範圍），列出來是為了標明呼叫方向與資料擁有權。 |

**不採用的切法**：一個 `VulnRules` 元件包含全部規則（Q1 選項 B）。不採用的原因是 #6～#8 的測試與 PR 會混在一起；而且改天數時，也會動到狀態流程的檔案。見 `decisions.md` ADR-001。
