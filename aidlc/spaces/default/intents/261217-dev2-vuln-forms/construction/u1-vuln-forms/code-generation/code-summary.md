# 程式產生摘要：u1-vuln-forms（Issue #12）

## 做了什麼

- **新增漏洞**（US6.1）：`GET /vulns/new` 顯示 S4 表單（曝露與攻擊程式只有是／否、預設否；發現日期預設今天；來源預設手動），`POST /vulns` 以 zod 驗證後呼叫既有 `VulnRegistry.create`，成功 303 導向 `vulns/<id>?notice=created`。
- **編輯漏洞與補齊分級**（US6.2、US2.3）：`GET /vulns/:id/edit` 顯示預填的 S3 表單（曝露與攻擊程式多「未判斷」；來源與來源連結唯讀；待分級時標題為「補齊分級：<標題>」；嚴重度原本空白時四個都不選並顯示說明），`POST /vulns/:id` 驗證後呼叫新的 `VulnRegistry.update`，成功 303 導向 `<id>?notice=updated`。
- **已關閉**：GET 與 POST 都回 400 的 S3-closed（「已關閉的漏洞不能編輯」與回詳細頁連結，不顯示表單、不驗證、不寫入）。目前狀態紀錄尚未儲存（`getById` 的 `changes` 一律為空），所以不顯示關閉日期；之後 U6 有紀錄時會自動顯示「這筆漏洞已在 <日期> 關閉。」。
- **規則**：`StatusWorkflow.checkEdit`（已關閉只回 `closed_locked`；已修復／接受風險不能把是／否改回未判斷；接受風險不能變 P1），`VulnRegistry.update` 照契約 C7 的 8 個步驟（找不到 → 已關閉 → 欄位原因 → 重算 → checkEdit → 合併原因 → 一次更新 9 個欄位 → 回傳）。
- **入口與通知**：導覽列「新增漏洞」（新增頁帶 `aria-current="page"`）；詳細頁未關閉時顯示「編輯」或「補齊分級」按鈕；詳細頁讀 `?notice=created|updated` 顯示「已新增漏洞」／「已儲存變更」（`role="status"`），其他值忽略。
- **樣式**：`public/style.css` 尾端只新增 `form-` 開頭的類別。

## 主要實作決定

- 表單只接受字串值：Hono `parseBody()` 的值若是檔案（File）或缺值，一律當成未填。同名欄位送多次時只看 Hono 解析後留下的單一值（實測為最後一個），不另處理、不報錯。本文無法解析（或不是表單格式）時當成全部空白，回 400。
- 字數以 Unicode 字元（code point）計算，先去除前後空白；剛好上限通過。
- 來源連結須以 `http://` 或 `https://` 開頭且能被 `URL.canParse` 解析；`javascript:`、`ftp:`、只有 `https://` 都擋下。
- 「發現日期晚於今天」新增與編輯都交給登錄層判斷，再由路由轉成欄位錯誤。
- 表單 `action`、取消連結、回詳細頁連結一律由 `rootPrefix(c.req.path)` 組出；驗證失敗重新顯示時用的是實際的 POST 路徑（`POST /vulns` → `./vulns`，`POST /vulns/<id>` → `../vulns/<id>`）。
- 成功導向是相對網址，只由數字 id 與固定代碼組成（`buildNoticeUrl`），沒有開放式重導。
- 錯誤摘要 `role="alert"`，標題 `<h2 tabindex="-1" autofocus>`（已用 `tsc` 確認 Hono JSX 的型別：`tabindex` 為 number、`autofocus` 為 boolean）。欄位錯誤 `id="<欄位>-error"`、前綴 ✕；控制項或 radio 的 `fieldset` 帶 `aria-invalid`、`aria-describedby`。
- radio 選項依模式：新增「是／否」，編輯「未判斷／是／否」並預選目前值。
- 不新增或改動任何資料表、欄位、索引；不新增 log。

## 建立與修改的檔案

建立：

- `src/web/vulnForm/schema.ts`：新增、編輯兩個 zod schema 與錯誤代碼轉換。
- `src/web/vulnForm/messages.ts`：欄位名稱、欄位 × 原因 → 繁中訊息、錯誤摘要組裝。
- `src/web/vulnForm/VulnFormPage.tsx`：`VulnFormPage`、`ErrorSummary`、`VulnForm`、`RadioGroup`、`ReadOnlySource`、`ClosedNotice`。
- `src/web/routes/vulnForm.tsx`：`registerNew`、`registerEdit`。
- `test/status/checkEdit.test.ts`、`test/registry/vulnRegistryUpdate.test.ts`、`test/web/vulnForm.test.ts`。

修改（只新增，除下列說明外不改既有行為）：

- `src/contracts/statusWorkflow.ts`：`EditCheckInput`、`StatusWorkflow.checkEdit`。
- `src/contracts/registry.ts`：`EditVulnInput`、`UpdateVulnerabilityReason`、`VulnRegistry.update`。
- `src/contracts/notices.ts`：`noticeCodes` 加 `created`、`updated`；`noticeTexts` 加兩則訊息；`detailNoticeCodes`、`parseDetailNotice`、`detailNoticeMessages`；`buildNoticeUrl` 與 `noticeMessages` 處理新代碼（列表頁仍忽略，與加入前相同）。
- `src/status/statusWorkflow.ts`：`checkEdit`，並加入 `statusWorkflow` 物件。
- `src/status/statusWorkflowMessages.ts`：`accepted_risk_edit_would_be_p1`、`cannot_revert_to_unknown` 換成定案文字（計畫中的訊息更新）。
- `src/registry/vulnRegistry.ts`：`update`。
- `src/web/layout.tsx`：`NavItem` 加 `"new"`，導覽列加「新增漏洞」。
- `src/web/routes/detail.tsx`：`EditButton`、`SuccessNotice`，`DetailPage` 多一個可選的 `notice`。
- `src/web/routes/list.tsx`：`noticeTone` 多兩個 `case`（見「與計畫的差異」）。
- `src/app.ts`：在 `registerDetail` 之前註冊 `registerNew`，之後、`registerVulnNotFound` 之前註冊 `registerEdit`。
- `public/style.css`：尾端新增 `form-` 類別。
- `test/status/statusWorkflowMessages.test.ts`：加上兩則新文字的斷言。
- `test/web/detail.test.ts`：三處 U3 時期的斷言（見「與計畫的差異」）。

## 測試結果

| 指令 | 結果 |
|---|---|
| 開始前 `npx vitest run`（基準） | 25 個檔案、569 個測試全部通過 |
| Step 4：`npx vitest run test/status/checkEdit.test.ts test/status/statusWorkflowMessages.test.ts` | 2 個檔案、46 個測試通過（checkEdit 28、訊息 18） |
| Step 6：`npx vitest run test/registry/vulnRegistryUpdate.test.ts` | 1 個檔案、20 個測試通過 |
| Step 9：`npx vitest run test/web/vulnForm.test.ts` | 1 個檔案、68 個測試通過 |
| 本 Unit 指令（`unit-test-instructions.md`，四個檔案） | 4 個檔案、134 個測試通過 |
| `npm run check`（tsc、ESLint、Prettier、Vitest） | 全部通過；Vitest 28 個檔案、686 個測試通過 |

本 Unit 新增 116 個測試（checkEdit 28、update 20、路由 68），另在訊息測試加 2 個斷言列。所有測試都在本階段執行過，沒有寫了但未執行的測試。NFR5.4（只用鍵盤完成流程）需要人工操作檢查，這裡只以原生表單元素與連結實作，沒有自動化測試。

## 如何執行

- 測試：`npx vitest run test/status/checkEdit.test.ts test/status/statusWorkflowMessages.test.ts test/registry/vulnRegistryUpdate.test.ts test/web/vulnForm.test.ts`；完整檢查 `npm run check`。
- 畫面：`npm run dev` 後開 `http://127.0.0.1:3000`，從導覽列「新增漏洞」或詳細頁「編輯」／「補齊分級」進入。不需要刪除 `data/app.db`（資料表沒有變更）。

## 與計畫的差異

1. **`test/web/detail.test.ts` 三處既有斷言**：U3 時期的測試斷言 `GET /vulns/new` 回 404、`POST /vulns/1` 回 404、`POST /vulns/1` 不呼叫 `getById`。這三點正是契約 C15 要改變的行為（新增頁與儲存編輯），不改就無法通過 `npm run check`。改法：404 清單拿掉 `"new"`；另外兩處把 `POST /vulns/1` 換成 `PUT /vulns/1`，保留「其他方法由萬用 404 接走、不呼叫登錄」的原意。新行為改由 `test/web/vulnForm.test.ts` 測試。
2. **`src/web/routes/list.tsx` 的 `noticeTone`**：`noticeCodes` 加了 `created`、`updated` 後，這個 `switch` 不再涵蓋所有代碼，`tsc` 報錯。只加兩個 `case`（歸為 success）；列表頁的訊息本來就是空陣列，畫面不變。
3. **`statusWorkflowMessages.test.ts`**：計畫寫「更新斷言舊暫定文字的測試」，實際上既有測試沒有斷言舊文字，所以改為新增兩列斷言新文字。
4. **`EditButton` 的 class**：設計寫 `<a class="button">`，但 `style.css` 沒有 `.button`；依 design-system-mapping「沿用既有按鈕樣式」，使用 `button-primary` 再加 `form-edit-button`（只新增的 `form-` 類別，讓連結有按鈕外觀）。
5. **成功通知的位置**：放在 `DetailPage` 既有的 NoticeArea 預留註解處（「回漏洞列表」連結之上），與畫面稿中通知在麵包屑之下略有不同。

## PR 說明要告知彥志

本工作改到的共用檔（都是只新增；第 1、2 點的既有測試與 `list.tsx` 例外見上一節）：

- `src/contracts/statusWorkflow.ts`、`src/contracts/registry.ts`、`src/contracts/notices.ts`
- `src/registry/vulnRegistry.ts`（新增 `update`）
- `src/web/layout.tsx`（`NavItem` 加 `"new"`、導覽列「新增漏洞」）
- `src/web/routes/detail.tsx`（按鈕與成功通知）、`src/web/routes/list.tsx`（`noticeTone` 兩個 `case`）
- `src/app.ts`（路由註冊順序）
- `public/style.css`（尾端 `form-` 類別）
- `test/web/detail.test.ts`（三處 U3 斷言改寫）

與主線契約的三個差異（請彥志確認）：

1. **C6**：`checkEdit` 的輸入多兩個欄位 `previousExposure`、`previousExploitAvailable`（編輯前的值，用來判斷「改回未判斷」，ADR-003）。
2. **C15**：對已關閉漏洞 `POST /vulns/:id` 回 **400**（S3-closed），不是主線寫的 303（契約設計 Q1 = A）。
3. **C2**：新增通知代碼 `created`（「已新增漏洞」）、`updated`（「已儲存變更」），只在詳細頁顯示。主線 `interaction-spec.md` 的通知代碼表需要補上這兩個代碼；主線那份工作的檔案本工作不改，請彥志在主線補上。
