# U3 u3-status-rules 的安全與品質需求（NFR Requirements）

> 來源：`inception/requirements-analysis/requirements.md`（NFR1、NFR2、NFR7、NFR8）、`inception/contract-design/contract-summary.md`（錯誤與重試的約定，名稱改以主線 C6 為準）、`construction/u3-status-rules/functional-design/functional-spec.md`（W8～W10、§7）、`rules.md`（BR6.1～BR9.3）、主線契約 C2、C6。
>
> U3 是純函式（library），沒有入口、網路、儲存或憑證，身分驗證、授權、加密都不適用。這一步沒有需要問你的新決定：要求都來自需求的 NFR 與 Functional Design 的 Q1～Q8。

## 1. 威脅與範圍

| 項目 | 是否適用 | 理由 |
|------|----------|------|
| 身分驗證、授權、加密 | 不適用 | 同一程式內的純函式，不連網、不儲存 |
| 輸入驗證 | 適用 | 理由與複測方式是使用者輸入，只含空白要視為未填（BR6.6） |
| 狀態規則被繞過 | 適用 | 畫面與同步都必須經過同一個 `checkTransition`；清單與驗證要一致（BR8.1） |
| 錯誤資訊外洩 | 適用 | 拒絕結果只帶代碼與欄位名稱，不帶輸入內容 |
| 記錄（log） | 適用 | 不寫 log（團隊規則） |
| 共用介面變更 | 適用 | `src/contracts/result.ts` 屬彥志：新增 `status_unchanged` 與可選的 `reasons` |

## 2. 需求

| ID | 需求 | 驗收方式 | 來源 |
|----|------|----------|------|
| NFR1.1 | `checkTransition`、`listAllowedTargets` 的測試不需要資料庫、網路或 GitHub，也不讀系統時鐘。 | `test/status/` 的測試不建立資料庫即通過 | NFR1、BR9.3 |
| NFR1.2 | FR3.1 每一列允許的轉換各至少一個測試（接受風險三個起點各一個），加上 functional-spec §8 列的拒絕情況。 | `npm test` 全綠 | NFR1、AC4.7.6 |
| NFR1.3 | 以測試比對 `listAllowedTargets` 與 `checkTransition`：每個狀態 × P1／P3／待分級，清單中可選的目標在填好必填欄位後一定允許，停用或不在清單的一定拒絕。 | 單元測試 | NFR1、BR8.1、AC4.7.5 |
| NFR1.4 | 既有測試全部保持通過，包含 `Result`、`fail()` 調整後的其他元件測試。 | `npm test` 全綠 | NFR1 |
| NFR2.1 | 程式與測試在 `npx tsc --noEmit` 下零錯誤，不使用 `any`；狀態與原因用字面值聯集。 | `npx tsc --noEmit`、ESLint | NFR2、AC4.7.8 |
| NFR2.2 | `Result` 失敗分支新增可選 `reasons`、`fail()` 可選地帶入 `reasons`，都是只新增：沒帶 `reasons` 的既有呼叫端與測試不需修改；`reason` 一律等於 `reasons[0]`。成功分支沿用既有的 `ok(undefined)`。 | `npx tsc --noEmit`；既有測試不修改即通過；單元測試確認 `reason === reasons[0]` | NFR2、Q2、審查意見 |
| NFR2.3 | `priority` 是判斷的依據；`triage` 只用來標出缺值欄位。`priority` 為 `null` 而 `triage` 三欄都有值時，仍回 `untriaged_cannot_accept_risk`，`fields` 不標分級欄位；`priority` 有值時忽略 `triage`。 | 單元測試 | NFR2、BR7.4、審查意見 |
| NFR2.4 | 拒絕結果與例外訊息都不含理由、複測方式的輸入內容；`src/status/` 不寫 log。 | 單元測試確認結果中沒有輸入字串；程式審查 | NFR2、team.md Code Style |
| NFR7.1 | 規則不依漏洞來源分支：輸入型別不含 `source`。 | 由型別保證；另以測試用假來源的漏洞欄位呼叫，結果相同 | NFR7 |
| NFR8.1 | 每個 `StatusWorkflowReason` 都有繁中訊息（`satisfies Record<StatusWorkflowReason, string>`），文字與 rules.md 的對照表相同。 | 型別檢查加單元測試 | NFR8、AC4.7.7 |
| NFR8.2 | 識別字英文 camelCase，型別 PascalCase。 | ESLint、程式審查 | NFR8 |

## 3. 已知後果與待協調

- `result.ts` 的兩處新增要在開 PR 前先告知彥志（團隊約定）。
- 紀錄內容改由寫入端產生（Functional Design Q4 B、Q8 A）。主線 U6 的狀態寫入與金泓的同步回寫要照 functional-spec W10 的約定實作，U3 只能以 `syncFixedReason` 常數保證理由文字一致。
