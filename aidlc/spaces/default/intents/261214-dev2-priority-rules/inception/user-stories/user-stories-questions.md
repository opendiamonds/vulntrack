# User Stories 問題（Dev 2：分級與狀態規則）

## 故事計畫

- **範圍**：Issue #6～#8 的規則模組，對應這份工作 `requirements.md` 的 FR2.1～FR2.4、FR3.1～FR3.4。
- **來源**：主線工作已核准的 `aidlc/spaces/default/intents/261214-vulntrack-build/inception/user-stories/stories.md` 已經有對應故事：US2.1 優先級、US2.2 期限、US2.4 逾期、US4.3 填複測方式後關閉、US4.4 接受風險、US4.5 重新開啟、US4.6 狀態變更紀錄；US2.3（補齊分級欄位）、US4.1（改成處理中）、US4.2（同步改成已修復）中與規則有關的驗收條件也屬於這份工作。
- **格式**：INVEST、Given/When/Then；優先順序 MoSCoW（沿用主線的 Must／Should）。
- **分組方式**：沿用主線「依使用流程分組」（第 2 組分級、第 4 組修補回寫與關閉）。

## Q1. [產品經理] 故事編號要沿用主線嗎？

背景：需求階段你選了原樣沿用主線的需求編號。這次需求另外補了幾個驗收條件（拒絕的判斷順序、只填空白視為未填、同步來源的固定理由、非法日期、16 種組合對照表），主線故事裡沒有。

A. 原樣沿用主線的故事與驗收條件編號；這次補的條件接在各故事後面，用下一個未用的 AC 編號（例如 AC4.4.5）
B. 另立一套新的故事編號（例如 US8.x），在文件中對照主線編號
X. Other (please specify)

[Answer]: A

## Q2. [產品經理] 故事的角色要怎麼寫？

背景：主線有兩個角色：資安人員（林資安，主要）與開發人員（陳開發）。這份工作做的是規則模組，直接呼叫它的是組員的程式：彥志的表單與詳細頁、金泓的同步回寫「已修復」。

A. 沿用兩個角色，另加一個「組員開發者」角色，寫規則模組介面相關的故事（例如同步呼叫狀態規則時拿到一致的結果）
B. 只沿用兩個角色；介面要求只寫在驗收條件裡
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- 故事與驗收條件原樣沿用主線編號（US2.1、US2.2、US2.4、US4.3～US4.6，以及 US2.3、US4.1、US4.2 中與規則有關的條件）；這次需求補的條件接在各故事後面，用下一個未用的 AC 編號（Q1）
- 角色沿用資安人員、開發人員，另加「組員開發者」角色，新增規則模組介面的故事（Q2）

- Looks correct
- Request changes

[Answer]: Looks correct
