# 設計系統對應

專案沒有元件庫，樣式是手寫的 `public/style.css`（彥志負責）。本工作沿用既有 class，只在 `style.css` 尾端新增表單需要的樣式（需求 Q2）。

## 沿用既有的

| 用途 | 既有 class／元素 | 來源 |
|---|---|---|
| 頁面框架、導覽列 | `Layout`（`src/web/layout.tsx`）、既有 nav 樣式 | codekb code-structure.md |
| 按鈕與按鈕樣式連結 | 既有 `button` 樣式 | `public/style.css` |
| 成功／錯誤通知 | 既有 notice 區塊樣式（同步結果使用的） | `public/style.css` |
| 404 頁 | `vulnNotFound.tsx` | codekb api-documentation.md |

實作時先讀 `style.css` 確認實際 class 名稱，有對應的就沿用，不重複定義。

## 本工作新增（`style.css` 尾端，前綴 `form-`）

| class | 用途 |
|---|---|
| `.form-field` | 一個欄位（label、錯誤、控制項）的容器，上下間距 |
| `.form-hint` | 欄位下方的說明文字（例如「格式 YYYY-MM-DD，不能晚於今天」） |
| `.form-error` | 欄位錯誤文字：紅色 + 前綴 ✕ |
| `.form-field--invalid` | 錯誤欄位的控制項紅框（另有 `aria-invalid`，不只靠顏色） |
| `.form-summary` | 錯誤摘要框 |
| `.form-choice-group` | radio 群組（`fieldset`）水平排列，窄螢幕換行 |
| `.form-readonly` | 唯讀的來源、來源連結 |
| `.form-actions` | 取消、送出按鈕列，靠右 |

## 響應式

- 寬度 ≥ 640px：曝露與攻擊程式兩個 fieldset 並排。
- 寬度 < 640px：所有欄位單欄，按鈕全寬。
- 文字放大到 200% 不出現水平捲軸。

## 色彩

沿用 `style.css` 既有的錯誤色；文字與背景對比至少 4.5:1。錯誤一律同時有 ✕ 符號與文字。
