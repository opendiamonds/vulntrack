# Unit 相依關係：新增與編輯漏洞表單

## 相依圖

這份工作只有一個 Unit，沒有 Unit 之間的相依。

```mermaid
graph LR
  U1["U1 u1-vuln-forms"]
```

文字版：U1 `u1-vuln-forms` 單獨一個節點，沒有任何邊。

## 對既有程式的依賴（不是本工作的 Unit）

U1 建在 `main` 現有的程式上，這些都已合併：

- 主線骨架與 U3（列表、詳細頁、404 路由、`VulnRegistry.create`／`getById`）。
- Dev 2 先前的 TriageRules（優先級、期限、`missingTriageFields`）與 StatusWorkflow（`checkTransition`、`failAll`、訊息檔）。

U1 的程式與測試只靠自己的程式和現有的 `main` 就能通過。

## 整合點

| 整合點 | 方式 | 說明 |
|---|---|---|
| WebUI → VulnRegistry | 同步函式呼叫 | `getById`、`create`、新增的 `update` |
| VulnRegistry → StatusWorkflow | 同步函式呼叫 | 新增的 `checkEdit`，回傳 `failAll` 形狀 |
| VulnRegistry → TriageRules | 同步函式呼叫 | 重算優先級與期限 |
| WebUI → notices.ts | 共用常數 | `created`、`updated` 代碼與訊息 |
| `src/app.ts` 路由註冊 | 註冊順序 | `/vulns/new` 在詳細頁前；編輯路由在 404 前 |

## 平行開發

只有一個 Unit，沒有可平行的 Unit 組合。

## 骨架

不適用：主線骨架已合併並經核准，這份工作不另做骨架。

## 機器可讀相依

```yaml
units:
  - name: u1-vuln-forms
    kind: ui
    depends_on: []
```
