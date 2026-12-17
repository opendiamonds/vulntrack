## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-17T06:53:39Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/domain-design/components.md > VulnRegistry.update、WebUI behaviour；decisions.md > ADR-002 | 「嚴重度原本有值不能清空，原本空白可以繼續空白」（FR3.3、AC2.3.2、AC6.2.2）沒有任何元件負責。zod schema 是靜態的，不知道目前漏洞的嚴重度；`checkEdit` 的輸入沒有嚴重度；`update` 的描述只列重算、`checkEdit`、寫入，沒有這條檢查。照現在的設計實作，清空嚴重度的 POST 會被存成待分級。 | 在 `VulnRegistry.update` 的 behaviour 加上：讀出目前漏洞後，若目前嚴重度有值而輸入為空，回 `required` 並標出 `severity` 欄位；並說明 WebUI 的 zod 在編輯時允許嚴重度空白，由 `update` 把關。ADR-002 的「兩類錯誤」要補上這第三類（依目前資料的輸入規則）。 | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/domain-design/components.md > WebUI behaviour（`?notice=created\|updated`、詳細頁） | 成功導向的 `notice=created\|updated` 沒有落地。`src/contracts/notices.ts` 的 `noticeCodes` 只有 `sync`、`no_token`、`sync_error`，檔頭要求每個 Unit 新增代碼時同步加進該檔與 interaction-spec 代碼表。`src/web/routes/detail.tsx` 目前也沒有讀 notice 並顯示 `role="status"` 訊息（interaction-spec 第 65 行有要求）。元件目錄只提到按鈕與提示，沒有這兩處。 | 在 WebUI 的 behaviour 與 ADR-001 的後果補上：`notices.ts` 新增 `created`、`updated` 代碼與繁中訊息，詳細頁加訊息區；並把 `src/contracts/notices.ts` 列入「只新增」的共用檔清單，PR 說明告知彥志。 | Resolved (reviewer) |
| R-03 | Minor | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/domain-design/components.md > WebUI depends_on StatusWorkflow（「判斷是否已關閉」） | `StatusWorkflow` 現有介面（`src/contracts/statusWorkflow.ts`）沒有「是否已關閉」的函式；`checkEdit` 在「編輯頁不顯示表單」時又沒有編輯後的輸入。實作者得自己猜是看 `status === "closed"`、呼叫 `listAllowedTargets`，還是用其他方式。 | 寫明 GET 編輯頁怎麼判斷已關閉（建議直接比對 `vuln.status === "closed"` 並取 `statusWorkflowMessages.closed_locked`），不要把它描述成 StatusWorkflow 的新能力。 | Resolved (reviewer) |
| R-04 | Minor | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/domain-design/components.md > VulnRegistry.update、StatusWorkflow.checkEdit | 回傳形狀沒說清楚：`update` 要把 `checkEdit` 的 `reasons`（多個原因）與 `fields`（`cannot_revert_to_unknown` 標欄位）原樣傳回，WebUI 才能一次顯示全部並標欄位；現有 `Result` 型別支援（`failAll`），但文件只提到「回傳原因」。另外 `EditVulnInput` 只說「去掉 source、sourceUrl」，`NewVulnerabilityInput` 還有 `sourceKey`、`initialStatus`，編輯輸入不應帶這兩者。 | 註明 `update` 回傳 `failAll` 形狀並保留 `fields`；列出 `EditVulnInput` 的確切欄位（不含 sourceKey、initialStatus）。 | Resolved (reviewer) |
| R-05 | Minor | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/domain-design/decisions.md > ADR-003 | `previousExposure`、`previousExploitAvailable` 加進 C6 輸入，與 FR4.1 的函式簽章敘述（只有編輯後的值）不一致；需求檔 FR4.1 尚未同步。Q1 已選 A，方向可接受。 | 在需求檔或後續階段把 FR4.1 的輸入描述改成含編輯前的兩個欄位，避免測試與實作對不上。 | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/domain-design/traceability.json | `upstream_ids` 只列 US6.1、US6.2、US2.3，未涵蓋 FR／NFR 層級的需求（例如 FR5 入口、NFR5 無障礙）；功能上都落在 WebUI，不影響設計，只是追溯較粗。 | 視團隊習慣，可補 FR5、NFR5 的對應；不補也不影響本階段。 | Unresolved |
| R-07 | Minor | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/domain-design/components.md > 本工作改動的共用檔 | notices.ts 的註解要求，新增 notice 代碼時要同步更新 interaction-spec.md 的代碼表。共用檔表沒有提這一步，created 與 updated 可能不在該代碼表中。 | 在後續設計或程式階段，把 created、updated 加進 interaction-spec.md 的代碼表，或記錄為已知的待辦。 | New |

> R-01 Reviewer note: VulnRegistry.update 在目前嚴重度有值而輸入為 null 時回 required 並標 severity；WebUI 的 zod 編輯時允許空白；ADR-002 已列出第三類錯誤（依目前資料的輸入規則）。

> R-02 Reviewer note: components.md 的 WebUI 與共用檔表已寫明 notices.ts 新增 created、updated 與繁中訊息，詳細頁 NoticeArea 讀 ?notice= 並以 role="status" 顯示。ADR-001 與共用檔表都要求 PR 說明告知彥志。現行 notices.ts 的 noticeCodes 只有 sync、no_token、sync_error，detail.tsx 第 193 行有 NoticeArea 預留位置，兩者與設計相符。

> R-03 Reviewer note: 已關閉改以 vuln.status === "closed" 判斷，訊息取 statusWorkflowMessages.closed_locked，不新增 StatusWorkflow 函式。

> R-04 Reviewer note: update 的欄位已逐項列出（不含 source、sourceUrl、sourceKey、initialStatus），拒絕時原樣回傳 checkEdit 的 failAll 結果（reasons 與 fields）。

> R-05 Reviewer note: ADR-003 明確寫明取代 FR4.1 對 checkEdit 輸入的敘述，後續以含 previousExposure、previousExploitAvailable 的輸入為準。

> R-06 Reviewer note: traceability 仍只到故事層級。作者已說明可接受，不阻擋。

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 人工交叉比對 src/contracts/notices.ts、result.ts、detail.tsx | notice 代碼與 NoticeArea 預留位置與設計吻合；failAll 與 closed_locked 都已存在 | 設計引用的既有程式碼都能對上 |

### Summary

這次修訂補上了前次兩個 Major 的缺口（嚴重度不可清空的擁有者、notice 代碼落地），Minor 也處理了。元件依賴無循環，開發者可以照此實作，不需要再問架構問題。
