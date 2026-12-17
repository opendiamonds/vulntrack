# 互動規格：新增與編輯漏洞表單

格式依 `component-spec-template.md`。所有互動都是一般 HTML 表單送出，不需要前端腳本（NFR7）。

## 元件：VulnForm（S3／S4 共用）

- **用途**：輸入或修改一筆漏洞的欄位。[US6.1][US6.2][US2.3]
- **模式**：`create`（S4）、`edit`（S3）。
- **輸入**：目前的值（編輯時）、使用者上次送出的值（錯誤重新顯示時）、欄位錯誤與規則原因、今天日期。
- **輸出**：`POST /vulns`（create）或 `POST /vulns/:id`（edit），`application/x-www-form-urlencoded`。

### 欄位

| 欄位 | name | 控制項 | create | edit | 規則 |
|---|---|---|---|---|---|
| 標題 | `title` | text | 必填 | 必填 | 去除前後空白；1～200 字元 |
| 受影響系統 | `affectedSystem` | text | 必填 | 必填 | 1～100 字元 |
| 嚴重度 | `severity` | radio ×4 | 必選 | 原本空白時四個都不選取、可空白送出；原本有值必選；選了就不能回到空白 | `critical`／`high`／`medium`／`low` |
| 對外曝露 | `exposure` | radio | 是／否，預設否 | 未判斷／是／否 | `yes`／`no`（create）；加 `unknown`（edit） |
| 已有公開攻擊程式 | `exploitAvailable` | radio | 同上 | 同上 | 同上 |
| 發現日期 | `discoveredOn` | `type="date"` | 必填，預設今天 | 必填 | 有效的 `YYYY-MM-DD`，不晚於今天 |
| 處理人 | `assignee` | text | 選填 | 選填 | 0～100 字元，空白存成空值 |
| 來源 | `source` | radio | `manual`／`aws_security_agent`，預設 `manual` | 唯讀文字，不送出 | 送來的值在 edit 一律忽略 |
| 來源連結 | `sourceUrl` | `type="url"` | 選填 | 唯讀文字，不送出 | `http://` 或 `https://` 開頭，最多 2000 字元 |

字元數以 Unicode 字元（code point）計算；剛好上限通過，超過一個字元即擋下。

### 狀態

| 狀態 | 觸發 | 畫面 | HTTP |
|---|---|---|---|
| 初始 | `GET` | 空白（create）或預填（edit） | 200 |
| 驗證失敗 | 欄位不合規則 | 錯誤摘要 + 欄位錯誤，保留全部輸入 | 400 |
| 規則擋下 | `checkEdit` 拒絕 | 同上，原因列在摘要 | 400 |
| 已關閉 | 漏洞狀態「已關閉」，`GET /vulns/:id/edit` 或 `POST /vulns/:id` | S3-closed，不顯示表單 | 400（GET 與 POST 相同） |
| 找不到 | 編號不存在或不是正整數 | 既有 404 頁 | 404 |
| 成功 | 寫入成功 | 303 導向詳細頁，詳細頁顯示通知 | 303 |
| 成功但仍待分級 | 寫入成功，但曝露、攻擊程式或嚴重度仍有「未判斷」／空白 | 303 導向詳細頁；除了成功通知，另顯示「仍待分級，尚缺：<欄位>」與「補齊分級」連結（AC2.3.3） | 303 |

### 錯誤摘要

- 位置：表單最上方；`role="alert"`；標題 `<h2 tabindex="-1" autofocus>` 讓焦點落在摘要上。
- 每項格式「欄位名稱：原因」，是指向該欄位 `id` 的頁內連結（FR5.4）。
- 規則原因的連結目標：不可改回未判斷 → 被改回的欄位；接受風險變 P1 → `#field-exposure`；已關閉 → 純文字、不加連結。
- 順序：欄位錯誤依表單由上到下，再列規則原因（已關閉 → 不可改回未判斷 → 接受風險變 P1）。

### 欄位錯誤

- 錯誤文字放在 label 與控制項之間，前綴「✕」，`id="<欄位>-error"`。
- 控制項帶 `aria-invalid="true"` 與 `aria-describedby="<欄位>-error"`；radio 群組加在 `<fieldset>` 上。

## 元件：導覽列「新增漏洞」連結

- `NavItem` 新增 `"new"`；`/vulns/new` 頁傳 `current="new"`，連結帶 `aria-current="page"`。
- 連結路徑經 `rootPrefix(requestPath)` 組出，與既有連結一致。

## 元件：詳細頁「編輯」／「補齊分級」按鈕

- 位置：`detail.tsx` 的預留註解處。
- 已關閉不顯示；待分級顯示「補齊分級」，其他顯示「編輯」。
- `<a class="button" href="<prefix>vulns/<id>/edit">`。

## 成功通知

- 詳細頁讀 `?notice=created`／`updated`，顯示「已新增漏洞」／「已儲存變更」（`role="status"`）。不認得的 notice 值忽略。

## 雙重送出與重新整理

- 成功一律 303 導向（Post/Redirect/Get），重新整理詳細頁不會重送。[requirements A3]
- 送出按鈕不做前端停用；連按兩次在本機單人情境下可能建立兩筆，記為已知限制。[requirements A4]

## 來源

主線 `interaction-spec.md` 的表單規格；本工作 `requirements.md`、`stories.md`、`mockups.md`。
