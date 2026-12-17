## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-14
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261214-dev2-priority-rules/inception/domain-design/components.md > 元件目錄 PriorityRules／StatusRules／VulnData 的 depends_on 與 dependents；decisions.md > ADR-003 驗證方式 | `StatusRules` 要讀 `Vuln`、產生 `StatusChange` 形狀的內容，ADR-002 也說規則模組要等彥志的骨架 PR 合併才能寫紀錄程式。這是對 `VulnData` 型別的編譯期依賴，但目錄中 `StatusRules` 與 `PriorityRules` 的 depends_on 都沒有 `VulnData`，`VulnData` 的 dependents 也沒有它們（文字只寫「不呼叫它」）。這個依賴會和 ADR-003 衝突：ADR-003 要求 `src/domain/` 不匯入 `db` 等模組，並用 ESLint `no-restricted-imports` 把關，而 `Vuln` 與 `StatusChange` 型別很可能定義在彥志的 `src/db/` 的 schema 檔裡。照字面實作，規則模組若匯入該型別就違反自己的檢查。 | 在目錄中補上 `StatusRules`（以及 `PriorityRules`，若直接取用 `Vuln`）對 `VulnData` 的 type-only 依賴，並讓 `VulnData` 的 dependents 對稱。ADR-003 的檢查要說明例外：只允許 `import type` 取用共用型別；或請彥志把 `Vuln`、`StatusChange` 放在不含執行期程式的型別檔（例如 `src/domain/types.ts` 或 `src/types.ts`），並確認該檔所有權。同時確認這不會造成 `VulnData` 與規則模組之間的循環。 | New |
| R-02 | Minor | aidlc/spaces/default/intents/261214-dev2-priority-rules/inception/domain-design/components.md > StatusRules behaviour | 同步來源只定義了「改成已修復」與固定理由。同步來源要求其他目標（例如已關閉、接受風險、處理中），或同步來源缺少固定理由欄位時，沒有說明是拒絕還是照表格處理；「待分級改接受風險」的拒絕，也沒說明理由沒填時是否一併回報（A24 第 3 點要求一次回報所有違反條件）。 | 在 Functional Design 或此檔補一句：同步來源只允許哪些轉換、其餘一律拒絕；待分級加上理由缺漏時，兩個原因是否一起回報。並各補一條測試。 | New |
| R-03 | Minor | aidlc/spaces/default/intents/261214-dev2-priority-rules/inception/domain-design/decisions.md > ADR-005 | P1 或待分級時，允許清單不含「接受風險」，但 FR3.2 的補充條件要求待分級改接受風險時，要顯示「待分級的漏洞要先補齊分級欄位」與缺值欄位。選項被藏起來後，使用者只能靠直接送出才看到這個提示；這與 AC4.7.5「不在清單內的變更仍由驗證函式拒絕」雖不衝突，但使用者引導變差，P1 的「不允許接受風險」提示同理。 | 在 Functional Design 決定：清單是否同時回傳「不可選的原因」，讓畫面可以顯示為停用選項並附說明；或明確接受只靠隱藏。 | New |
| R-04 | Minor | aidlc/spaces/default/intents/261214-dev2-priority-rules/inception/domain-design/components.md > 實體擁有權 Vuln 屬性；requirements.md FR2.4 | `Vuln` 的三個分級欄位在待分級時為缺值或「未判斷」，但目錄只列屬性名稱，沒有任何地方標明這些欄位可為缺值，也沒說明缺值與「未判斷」是否同義。這會影響 `PriorityRules` 的輸入形狀。 | 在骨架 PR 協調時（OQ5）一併定案，並在 Functional Design 的輸入型別中寫明。 | New |
| R-05 | Minor | aidlc/spaces/default/intents/261214-dev2-priority-rules/inception/domain-design/traceability.json > upstream_ids／US2.3、US4.1、US4.2 | 這三則是主線的故事，stories.md 的範圍表只列出 US2.1、US2.2、US2.4、US2.5、US4.3～US4.7；stories.md 明說它們的畫面與同步部分不屬這份工作。traceability 卻把它們標成 `OK` 並指向 `PriorityRules`／`StatusRules`，與 US5.2 標 `N/A` 的做法不一致，讀者會以為整則故事都由規則模組完成。另外，US4.6 的 target 含 `StatusChange`，那是實體，不是元件。 | 把這三則改成 `N/A` 並註明只有規則部分歸入哪一則（例如歸入 US2.1、US4.7、US4.6），或在 target 欄寫明「僅規則部分」；US4.6 的 target 只留 `StatusRules`，實體另行說明。 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| aidlc engine sensor-traceability --stage domain-design | 未執行：此工具必須有 `--output-path`，而我被要求不寫入其他檔案 | 改為人工檢查；traceability.json 的 JSON 結構可讀，但未用工具驗證涵蓋度，請門檻處的感測器結果為準 |
| 手動：元件名稱唯一、無自我依賴 | PASS | 五個元件名稱不重複，沒有元件依賴自己 |
| 手動：depends_on／dependents 對稱（已宣告的部分） | PASS | PriorityRules、StatusRules、VulnData 與 VulnWeb、GitHubSync 的邊兩端一致；缺漏僅限上面 Major 提到的型別依賴 |
| 手動：依賴圖無循環 | PASS | 順序為 PriorityRules，接著 StatusRules，再接 VulnWeb 與 GitHubSync，VulnData 在底層，沒有循環 |
| 手動：實體唯一擁有、有識別碼、references 已宣告 | PASS | Vuln 與 StatusChange 都只屬於 VulnData，皆有 `id`；StatusChange 對 Vuln 的 reference 在 owned_by 下宣告 |
| 手動：與需求一致（A22～A26、拒絕順序、同步固定理由） | PASS | 拒絕三段順序、表格六列、同步固定理由、P1 與待分級限制都與 requirements.md 及主線 FR3.1 相符；ADR-004 的三種同步拒絕與表格一致 |
| 手動：ADR 結構 | PASS | 五則 ADR 都有 Context、Decision、Consequences、Alternatives Rejected 與安全與合規說明 |

### Summary

元件切分乾淨、圖無循環，拒絕順序與同步固定理由和需求一致，ADR 完整。主要風險是規則模組對共用 `Vuln`／`StatusChange` 型別的依賴沒有被宣告，還和 ADR-003「不匯入 db」的檢查互相牴觸，建議在核准前釐清；其餘為 Minor 的說明與追溯修正。
