## Review

**Verdict:** READY
**Reviewer:** aidlc-product-lead-agent
**Date:** 2026-12-17T06:45:25Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/refined-mockups/mockups.md > S3 編輯漏洞 | AC2.3.3 要求「只補一欄時可儲存但仍是待分級，頁面標出還缺哪一欄」。S3 畫面只有一句靜態說明，沒有儲存後詳細頁或編輯頁如何標出缺哪一欄，interaction-spec.md 的狀態表也沒有這個狀態。開發與 QA 無法依畫面判斷該顯示什麼、放在哪裡。 | 在 S3 或詳細頁補上「仍待分級」的畫面與文字（例如「尚缺：對外曝露」），並在 interaction-spec.md 的狀態表加一列，寫明 HTTP 303 與通知的呈現方式。 | Resolved (reviewer) |
| R-02 | Minor | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/refined-mockups/mockups.md > S3 編輯漏洞、嚴重度列 | 嚴重度原本空白時要「可以繼續空白」，但四個選項按鈕一旦選了就無法取消。畫面沒說明空白狀態如何呈現，也沒說使用者選錯後如何回到空白。AC2.3.2 與 AC6.2.2 的行為因此有歧義。 | 寫明原本空白時四個選項皆不選取；並決定要不要提供「未判斷」選項，或明確說明選了就不能回到空白。 | Resolved (reviewer) |
| R-03 | Minor | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/refined-mockups/mockups.md > 畫面與路由表（S3-closed 列） | 表中列出 `POST /vulns/:id/edit`，其他地方只定義 `POST /vulns/:id`，路由前後不一致。GET 已關閉的 `/edit` 回 400，而 AC6.2.5 沒指定 GET 的狀態碼。 | 刪掉 `POST /vulns/:id/edit`，並在 AC6.2.5 或規格中確認 GET 已關閉回 400。 | Resolved (reviewer) |
| R-04 | Minor | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/refined-mockups/interaction-spec.md > 錯誤摘要 | 規格說每項錯誤都是指向欄位 `id` 的頁內連結，但規則原因（例如「P1 漏洞不允許接受風險」「已關閉」）沒有對應欄位。連結目標沒有定義。 | 為規則原因指定連結目標（相關欄位，或不加連結的純文字）。 | Resolved (reviewer) |
| R-05 | Minor | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/refined-mockups/mockups.md > 畫面與路由 | 成功通知（已新增漏洞、已儲存變更）只寫在路由說明與 interaction-spec.md，沒有畫在詳細頁上。「已知限制：連按兩次可能建立兩筆」也只在規格裡，使用者看不到。 | 在 mockups.md 補一個含通知橫幅的詳細頁示意，位置與文字與規格一致。 | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261217-dev2-vuln-forms/inception/refined-mockups/interaction-spec.md > 狀態表「成功但仍待分級」 | interaction-spec.md 把「仍待分級」提示寫成只在存檔成功後顯示，mockups.md 則寫成依目前資料計算、每次開詳細頁都會顯示。兩邊說法不一致，實作時可能做成不同行為。 | 兩份文件統一為同一種說法（建議：每次開詳細頁都依資料顯示）。 | New |

> R-01 Reviewer note: mockups.md 已畫出存檔後仍待分級的詳細頁通知列（尚缺欄位、補齊分級連結）；interaction-spec.md 狀態表新增「成功但仍待分級」一列並標示 AC2.3.3。

> R-02 Reviewer note: 欄位表與 mockups.md 都寫明原本空白時四個選項都不選、可空白送出，選了就不能回到空白，並有說明文字。

> R-03 Reviewer note: 路由表已移除 POST /vulns/:id/edit；已關閉時 GET /vulns/:id/edit 與 POST /vulns/:id 都回 400，狀態碼已明確。

> R-04 Reviewer note: 錯誤摘要已定義規則原因的連結目標：不可改回未判斷連到被改回的欄位，接受風險變 P1 連到 #field-exposure，已關閉為純文字。

> R-05 Reviewer note: mockups.md 已畫出詳細頁的通知列，並說明 notice 參數的行為；連按兩次的已知限制也已寫進 mockups.md 與 interaction-spec.md。

### Summary

五項先前的發現都已修正，沒有 Critical 或 Major。只剩一個 Minor：「仍待分級」提示何時顯示，兩份文件的說法不一致，不擋住開工。
