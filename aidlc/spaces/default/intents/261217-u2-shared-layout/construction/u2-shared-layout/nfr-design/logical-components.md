# U2 `u2-shared-layout` 邏輯元件

> U2 是 embedded 的 `ui` Unit，在同一個 Hono 程序內，沒有自己的服務、資料庫或外部連線。這份文件列出 NFR 設計落在哪些檔案、互相的依賴，以及改壞時影響的範圍。

## 1. 元件清單

| 元件 | 檔案 | 責任 | 套用的 NFR |
|------|------|------|-----------|
| `Layout`（既有，修改） | `src/web/layout.tsx` | 文件骨架、跳到主要內容、頁首；改用 `SiteNav`；`NavItem` 型別擴大 | NFR4.12、NFR4.13、NFR8.9 |
| `NoticeArea`（既有，修改） | `src/web/layout.tsx` | 訊息區；新增 `title` 與螢幕閱讀器前綴 | NFR4.11、NFR8.4、NFR8.8 |
| `SiteNav`（新） | `src/web/components.tsx` | 導覽清單陣列、`aria-current` | NFR4.13、NFR8.4、NFR8.9 |
| `PriorityBadge`（新） | `src/web/components.tsx` | 優先級標籤與螢幕閱讀器文字 | NFR4.11、NFR8.4、NFR10.9 |
| `Button`（新） | `src/web/components.tsx` | 主要／次要／停用按鈕 | NFR2.6、NFR8.7、NFR8.9 |
| 樣式表（既有，修改） | `public/style.css` | `.visually-hidden`、按鈕、焦點、斷點 | NFR1.14、NFR8.5～8.7、NFR10.8 |
| 列表頁（既有，修改呼叫） | `src/web/routes/list.tsx` | 改用 `PriorityBadge`、`Button` | NFR10.9 |

## 2. 依賴方向

```mermaid
flowchart LR
  list[routes/list.tsx] --> layout[layout.tsx]
  list --> comp[components.tsx]
  layout --> comp
  layout --> paths[paths.ts]
  comp --> contracts[contracts Priority 型別]
```

<!-- Text fallback: routes/list.tsx 依賴 layout.tsx 與 components.tsx；layout.tsx 依賴 components.tsx 與 paths.ts；components.tsx 只依賴 contracts 的 Priority 型別。 -->

為避免循環匯入，`NavItem` 型別定義在 `components.tsx` 並由 `layout.tsx` 重新匯出（`export type { NavItem }`），既有 `import { NavItem } from "./layout"` 仍可用。

## 3. 影響範圍（改壞時）

| 改動 | 影響 | 防護 |
|------|------|------|
| `Layout`／`SiteNav` | 所有頁面的頁首與導覽 | 列表頁、錯誤頁的既有測試；`components.test.ts` |
| `NoticeArea` | 列表頁同步結果；U3、U14 以後的訊息 | 三種 tone 的測試；`data-testid="notice"` 不變 |
| `style.css` 斷點 | 所有頁面在窄螢幕的排版 | 樣式表字串測試 + PO 人工確認 |
| `.visually-hidden` 與 U3 重複 | 合併衝突 | 內容相同，解衝突時保留一份 |

## 4. 不適用

沒有服務邊界、故障域或共用資源；不涉及 Infrastructure Design。
