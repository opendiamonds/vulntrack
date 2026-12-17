# 契約摘要：新增與編輯漏洞表單（Issue #12）

這份工作只有一個 Unit（U1 `u1-vuln-forms`，`unit-of-work-dependency.md`），沒有 Unit 之間的邊界。下面的契約是 U1 對既有程式內介面的**新增**，以及 U1 對瀏覽器提供的網頁路由。全部沿用主線契約（`aidlc/spaces/default/intents/261214-vulntrack-build/inception/contract-design/contract-summary.md`）的編號、機制與共通規則；主線那份工作的檔案不改，差異記在這裡，開 PR 時告知彥志。

## 契約表

| # | Provider Unit | Consumer | Mechanism | Owner |
|---|---|---|---|---|
| C2 | U1（新增 `created`、`updated` 通知代碼） | WebUI（詳細頁） | shared-schema：`src/contracts/notices.ts` | Dev 1（檔案）；新增的代碼由 Dev 2 維護 |
| C6 | U1（新增 `checkEdit`） | VulnRegistry（`update`） | in-process function：`StatusWorkflow` | Dev 2 |
| C7 | U1（新增 `EditVulnInput`、`update`） | WebUI（表單路由） | in-process interface：`VulnRegistry`（唯一寫入口，主線 ADR-002） | Dev 1；`update` 由 Dev 2 維護 |
| C15 | U1（四條表單路由） | External: 本機瀏覽器（使用者） | HTTP（HTML 頁面與表單，OpenAPI） | 路由註冊處 Dev 1；這四條路由歸 Dev 2 |

## 共通規則（沿用主線）

- **預期中的失敗回傳結果物件**：成功 `{ ok: true, value }`，失敗 `{ ok: false, reason, reasons?, fields? }`（`src/contracts/result.ts`）。被規則拒絕、找不到、輸入不合規則都屬於預期中的失敗；`throw` 只用在程式錯誤，由 Hono 回 500，log 不寫個資與輸入內容。
- **同步、不重試、無逾時**：全部是同一個程序內的函式呼叫與本機 SQLite。
- **「今天」由呼叫端傳入**：`update`、`create` 收 `today`；規則函式不讀時鐘。
- **畫面只依代碼查訊息**：WebUI 不自己判斷業務規則，只把原因代碼轉成繁中訊息。

## C2 通知代碼（新增）

```yaml
# shared-schema: src/contracts/notices.ts（只新增）
noticeCodes: [sync, no_token, sync_error, created, updated]   # created、updated 由本工作新增
NoticeRedirect（新增的分支）:
  - { notice: created }     # 新增成功，導向 /vulns/:id?notice=created
  - { notice: updated }     # 編輯成功，導向 /vulns/:id?notice=updated
noticeTexts（新增）:
  created: 已新增漏洞
  updated: 已儲存變更
behaviour:
  - 詳細頁讀 ?notice=，只認 created、updated；其他值（含列表用的 sync 等）在詳細頁忽略，不顯示、不報錯
  - 訊息以 role="status" 顯示
  - 主線 interaction-spec.md 的通知代碼表要補 created、updated（文件註記，PR 告知彥志）
```

## C6 `StatusWorkflow.checkEdit`（新增）

```yaml
# shared-schema: src/contracts/statusWorkflow.ts（只新增；checkTransition、listAllowedTargets 不變）
EditCheckInput:
  current: VulnStatus                 # 目前狀態
  priorityAfterEdit: Priority | null  # 依編輯後欄位重算的優先級；待分級為 null
  exposure: TriState                  # 編輯後
  exploitAvailable: TriState          # 編輯後
  previousExposure: TriState          # 編輯前（本工作新增，ADR-003）
  previousExploitAvailable: TriState  # 編輯前（本工作新增，ADR-003）
StatusWorkflow:
  checkEdit(input: EditCheckInput):
    returns: Result<void, StatusWorkflowReason>
rules:                                # 依序檢查（ADR-004）
  - current = closed → fail(closed_locked)，不再檢查其他
  - current ∈ {fixed, risk_accepted} 且 previousExposure ∈ {yes, no} 且 exposure = unknown
      → 收集 cannot_revert_to_unknown，fields.exposure = cannot_revert_to_unknown
  - 同上規則套用到 exploitAvailable（fields.exploitAvailable）；兩欄都改回時只收集一次原因、兩個欄位都標
  - current = risk_accepted 且 priorityAfterEdit = P1 → 收集 accepted_risk_edit_would_be_p1
  - 有收集到原因 → failAll([...依上述順序], fields)；沒有 → ok(undefined)
  - accepted_risk_edit_would_be_p1 不帶 fields；畫面把它的連結目標固定為 #field-exposure（interaction-spec 錯誤摘要）
messages:                             # src/status/statusWorkflowMessages.ts
  accepted_risk_edit_would_be_p1: P1 漏洞不允許接受風險，請先重新開啟   # 取代暫定文字
  cannot_revert_to_unknown: 沿用現有訊息
  closed_locked: 沿用現有訊息
properties: 純函式，不碰資料庫、時鐘、log；輸入不含 source（主線 NFR7.1）
reason_codes: 三個原因代碼已在 src/contracts/result.ts 的 StatusWorkflowReason 中，result.ts 不需變更
tests: 改 accepted_risk_edit_would_be_p1 訊息時，同步更新斷言舊暫定文字的既有測試
```

## C7 `VulnRegistry.update`（新增）

```yaml
# shared-schema: src/contracts/registry.ts（只新增；create、list、isEmpty、existsBySourceKey、getById 不變）
EditVulnInput:
  title: string
  affectedSystem: string
  severity: Severity | null           # null 只在原本就是 null 時允許
  exposure: TriState
  exploitAvailable: TriState
  discoveredOn: IsoDate
  assignee: string | null
  # 不含 source、sourceUrl、sourceKey、initialStatus
UpdateVulnerabilityReason: VulnRegistryReason | StatusWorkflowReason | ValidationReason   # 不含 TriageReason（見步驟 4）
VulnRegistry:
  update(id: integer, input: EditVulnInput, today: IsoDate):
    returns: Result<Vulnerability, UpdateVulnerabilityReason>
steps:
  1. 讀目前漏洞；找不到 → fail(not_found)
  2. 目前 status = closed → fail(closed_locked)，不做其他檢查（最後防線；路由已先擋，見 C15）
  3. 收集欄位原因（不提前回傳）：
     - discoveredOn 晚於 today → discovered_after_today，fields.discoveredOn
     - 目前 severity 有值而 input.severity = null → required，fields.severity
  4. 以 TriageRules 依編輯後欄位重算 priority（不受發現日期影響）；沒有欄位原因時才算 dueDate（期限以 discoveredOn 起算）。
     discoveredOn 的格式已由路由的 zod 驗證，computeDueDate 若仍回 invalid_date 視為程式錯誤，throw（由 Hono 回 500）
  5. 呼叫 checkEdit（previous 值取自目前漏洞，priorityAfterEdit 用步驟 4 的 priority）
  6. 欄位原因或 checkEdit 原因任一存在 → failAll([欄位原因..., checkEdit 原因...], 合併後的 fields)，不寫入；
     順序：欄位原因依表單由上到下（severity → discoveredOn），再接 checkEdit 的 reasons（ADR-004 順序）
  7. 以 Drizzle 一次更新 title、affectedSystem、severity、exposure、exploitAvailable、discoveredOn、assignee、priority、dueDate
  8. 回傳更新後的 Vulnerability
unchanged: status、source、sourceUrl、sourceKey、issueNumber、issueUrl、createdAt；不寫 StatusChange
```

## C15 網頁路由（本工作的四條）

```yaml
openapi: 3.1.0
info:
  title: VulnTrack 表單路由（本工作）
  version: "1"                        # 沿用主線：不設版本政策
  description: 只回 HTML；伺服器只監聽 127.0.0.1:3000；Hono JSX 預設跳脫輸出。
paths:
  /vulns/new:
    get:
      summary: S4 新增漏洞（註冊在 /vulns/:id 之前）
      responses: { "200": { description: HTML，發現日期預設今天 } }
  /vulns:
    post:
      summary: 新增漏洞
      description: zod 驗證失敗不呼叫 create；create 回 discovered_after_today 等原因時同樣轉成錯誤摘要
      requestBody:
        content:
          application/x-www-form-urlencoded:
            schema:
              required: [title, affectedSystem, severity, exposure, exploitAvailable, discoveredOn, source]
              properties:
                title: { type: string, minLength: 1, maxLength: 200, description: 去除前後空白後計算 }
                affectedSystem: { type: string, minLength: 1, maxLength: 100 }
                severity: { enum: [critical, high, medium, low] }
                exposure: { enum: ["yes", "no"] }
                exploitAvailable: { enum: ["yes", "no"] }
                discoveredOn: { type: string, format: date, description: 不晚於今天 }
                assignee: { type: string, maxLength: 100, description: 空白存成 null }
                source: { enum: [manual, aws_security_agent] }
                sourceUrl: { type: string, maxLength: 2000, description: http:// 或 https:// 開頭；空白存成 null }
      responses:
        "303": { description: /vulns/:id?notice=created }
        "400": { description: 重新渲染 S4，錯誤摘要與欄位錯誤，保留全部輸入 }
  /vulns/{id}/edit:
    parameters: [{ name: id, in: path, required: true, schema: { type: integer, minimum: 1 } }]
    get:
      summary: S3 編輯漏洞（註冊在 404 路由之前）
      description: 以 getById 讀出後，status === "closed" 即回 S3-closed，訊息取 statusWorkflowMessages.closed_locked
      responses:
        "200": { description: HTML，預填目前值 }
        "400": { description: 已關閉 → S3-closed，不顯示表單 }
        "404": { description: 既有 404 頁（id 不存在或不是正整數） }
  /vulns/{id}:
    parameters: [{ name: id, in: path, required: true, schema: { type: integer, minimum: 1 } }]
    post:
      summary: 儲存編輯（註冊在 404 路由之前）
      description: |
        處理順序：id 不是正整數或 getById 找不到 → 404；status === "closed" → 400 S3-closed（不做表單驗證）；
        zod 驗證表單（必填、長度、格式、列舉、日期格式）→ 失敗時重新渲染 S3 只列欄位錯誤，不呼叫 update；
        zod 通過 → 呼叫 update，失敗時把 reasons 與 fields 全部轉成錯誤摘要（欄位原因在前、規則原因在後）。
        因此 zod 層的欄位錯誤與規則原因不會同時出現；兩者同時成立時先顯示欄位錯誤，改好再送出才看到規則原因（已知限制）
      requestBody:
        content:
          application/x-www-form-urlencoded:
            schema:
              required: [title, affectedSystem, exposure, exploitAvailable, discoveredOn]
              description: 同新增但沒有 source、sourceUrl（送來也忽略）；exposure、exploitAvailable 可為 unknown；severity 可省略（只在原本空白時允許）
      responses:
        "303": { description: /vulns/:id?notice=updated }
        "400": { description: 驗證失敗或被規則拒絕 → 重新渲染 S3 並保留輸入；已關閉 → S3-closed（修訂主線 C15 的 303，契約設計 Q1 = A） }
        "404": { description: 既有 404 頁 }
```

## 契約擁有與變更規則

- **擁有者**：C6 `checkEdit` 與訊息歸 Dev 2；C7 檔案歸 Dev 1，`update` 由 Dev 2 維護；C2 檔案歸 Dev 1，`created`、`updated` 由 Dev 2 維護；四條表單路由歸 Dev 2，`src/app.ts` 的註冊順序由 Dev 1 把關。
- **只新增**：本工作只加型別成員、函式、列舉值與路由，不改既有成員的名稱、語意或回應；既有呼叫端不需修改，`npx tsc --noEmit` 驗證。
- **與主線的差異**（PR 說明列出並請彥志確認）：C6 輸入多兩個 previous 欄位；C15 已關閉 POST 改回 400；C2 新增兩個通知代碼。
- **破壞性變更**：本工作沒有；不改資料表，不需刪除 `data/app.db`。
- **未知欄位**：表單多送的欄位（例如編輯時的 `source`、`sourceUrl`）一律忽略，不報錯。

## Open questions

| Contract | Question | Blocks |
|---|---|---|
| — | 沒有未解決的契約問題 | — |

## 來源

- 主線 `contract-summary.md` C2、C6、C7、C15 與共通規則。
- 本工作 `units-generation/unit-of-work.md`、`unit-of-work-dependency.md`；`domain-design/components.md`、`decisions.md`（ADR-002～ADR-004）；`requirements-analysis/requirements.md`（FR1～FR6、NFR1～NFR7、A1～A6）；`refined-mockups/interaction-spec.md`。
- 契約設計 Q1 = A。
