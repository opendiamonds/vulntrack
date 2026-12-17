## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-17T06:50:41Z
**Iteration:** 1
**Verdict Dictated:** no

本次為 advisory 審查（單次，結果交給人在核准關卡參考）。

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/domain-design/components.md > VulnRegistry.update、WebUI behaviour；decisions.md > ADR-002 | 「嚴重度原本有值不能清空，原本空白可以繼續空白」（FR3.3、AC2.3.2、AC6.2.2）沒有任何元件負責。zod schema 是靜態的，不知道目前漏洞的嚴重度；`checkEdit` 的輸入沒有嚴重度；`update` 的描述只列重算、`checkEdit`、寫入，沒有這條檢查。照現在的設計實作，清空嚴重度的 POST 會被存成待分級。 | 在 `VulnRegistry.update` 的 behaviour 加上：讀出目前漏洞後，若目前嚴重度有值而輸入為空，回 `required` 並標出 `severity` 欄位；並說明 WebUI 的 zod 在編輯時允許嚴重度空白，由 `update` 把關。ADR-002 的「兩類錯誤」要補上這第三類（依目前資料的輸入規則）。 | New |
| R-02 | Major | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/domain-design/components.md > WebUI behaviour（`?notice=created\|updated`、詳細頁） | 成功導向的 `notice=created\|updated` 沒有落地。`src/contracts/notices.ts` 的 `noticeCodes` 只有 `sync`、`no_token`、`sync_error`，檔頭要求每個 Unit 新增代碼時同步加進該檔與 interaction-spec 代碼表。`src/web/routes/detail.tsx` 目前也沒有讀 notice 並顯示 `role="status"` 訊息（interaction-spec 第 65 行有要求）。元件目錄只提到按鈕與提示，沒有這兩處。 | 在 WebUI 的 behaviour 與 ADR-001 的後果補上：`notices.ts` 新增 `created`、`updated` 代碼與繁中訊息，詳細頁加訊息區；並把 `src/contracts/notices.ts` 列入「只新增」的共用檔清單，PR 說明告知彥志。 | New |
| R-03 | Minor | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/domain-design/components.md > WebUI depends_on StatusWorkflow（「判斷是否已關閉」） | `StatusWorkflow` 現有介面（`src/contracts/statusWorkflow.ts`）沒有「是否已關閉」的函式；`checkEdit` 在「編輯頁不顯示表單」時又沒有編輯後的輸入。實作者得自己猜是看 `status === "closed"`、呼叫 `listAllowedTargets`，還是用其他方式。 | 寫明 GET 編輯頁怎麼判斷已關閉（建議直接比對 `vuln.status === "closed"` 並取 `statusWorkflowMessages.closed_locked`），不要把它描述成 StatusWorkflow 的新能力。 | New |
| R-04 | Minor | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/domain-design/components.md > VulnRegistry.update、StatusWorkflow.checkEdit | 回傳形狀沒說清楚：`update` 要把 `checkEdit` 的 `reasons`（多個原因）與 `fields`（`cannot_revert_to_unknown` 標欄位）原樣傳回，WebUI 才能一次顯示全部並標欄位；現有 `Result` 型別支援（`failAll`），但文件只提到「回傳原因」。另外 `EditVulnInput` 只說「去掉 source、sourceUrl」，`NewVulnerabilityInput` 還有 `sourceKey`、`initialStatus`，編輯輸入不應帶這兩者。 | 註明 `update` 回傳 `failAll` 形狀並保留 `fields`；列出 `EditVulnInput` 的確切欄位（不含 sourceKey、initialStatus）。 | New |
| R-05 | Minor | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/domain-design/decisions.md > ADR-003 | `previousExposure`、`previousExploitAvailable` 加進 C6 輸入，與 FR4.1 的函式簽章敘述（只有編輯後的值）不一致；需求檔 FR4.1 尚未同步。Q1 已選 A，方向可接受。 | 在需求檔或後續階段把 FR4.1 的輸入描述改成含編輯前的兩個欄位，避免測試與實作對不上。 | New |
| R-06 | Minor | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/domain-design/traceability.json | `upstream_ids` 只列 US6.1、US6.2、US2.3，未涵蓋 FR／NFR 層級的需求（例如 FR5 入口、NFR5 無障礙）；功能上都落在 WebUI，不影響設計，只是追溯較粗。 | 視團隊習慣，可補 FR5、NFR5 的對應；不補也不影響本階段。 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| 人工交叉比對（路由註冊順序） | `src/app.ts` 的 `registerVulnNotFound` 在 `registerDetail` 之後、`serveStatic` 之前；設計把 `/vulns/new` 放在詳細頁之前、編輯路由放在 404 之前 | 與現況相符，可實作 |
| 人工交叉比對（相依循環） | WebUI → VulnRegistry → TriageRules／StatusWorkflow／SourceCatalog，無回邊 | 無循環相依 |
| 人工交叉比對（主線 C6／C7） | `update`、`checkEdit` 的形狀與主線一致；ADR-003 的新增欄位有明確記錄 | 契約差異已揭露 |
| 現況程式 | `src/status/statusWorkflowMessages.ts` 已有 `accepted_risk_edit_would_be_p1`、`cannot_revert_to_unknown` 暫定訊息；`result.ts` 已有 `failAll` | 設計可直接接上 |

### Summary

元件切分沿用主線、無循環、與現有程式的路由順序和契約相容，開發者大致可以照著做。主要缺口是「嚴重度原本有值不能清空」的規則沒有元件負責，以及 `created`／`updated` 通知代碼與詳細頁訊息區沒有列入共用檔改動；兩項都建議在核准前補進設計（Major 共 2 項，未超過門檻，故為 READY）。
