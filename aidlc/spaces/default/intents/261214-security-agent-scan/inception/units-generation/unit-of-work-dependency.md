# 工作單元依賴：AWS Security Agent 掃描功能

## 依賴圖

- U2 `u2-scan-web` 依賴 U1 `u1-scan-domain`：U2 的路由、Drizzle 實作與測試要用 U1 的 ScanService、`ScanImportStore`／CodeReviewRegistry 介面與結果型別。
- U1 不依賴任何 Unit，只依賴專案現況（既有 `src/securityAgent/`）。
- U2 另外依賴本工作之外的主線骨架（`261214-vulntrack-build`，彥志負責）：Hono app、Drizzle schema 與漏洞表。這不是本工作的 Unit。

```mermaid
graph LR
  U2[u2-scan-web] -->|使用介面與結果型別| U1[u1-scan-domain]
  U2 -.->|外部：主線骨架| Skeleton[主線骨架]
```

文字版：u2-scan-web → u1-scan-domain；u2-scan-web 另依賴主線骨架（虛線，非本工作 Unit）。

## 整合點

| 介面 | 提供者 | 使用者 | 形式 |
|---|---|---|---|
| `ScanImportStore`（建立進行中、完成更新、中斷改失敗、列出、查去重鍵、單一交易寫入） | U1 定義 | U2 以 Drizzle 實作 | 同行程 TypeScript 介面 |
| CodeReviewRegistry 介面 | U1 定義 | U2 以 Drizzle 實作 | 同行程 TypeScript 介面 |
| ScanService（開始掃描、上傳、是否進行中、重啟復原） | U1 | U2 路由呼叫 | 同行程函式呼叫 |
| 漏洞表與 `data/app.db` | 主線骨架 | U2 | 共用 SQLite schema |

## 可平行開發

- 只有兩個 Unit 且有依賴，沒有可平行的 Unit 組合；U1 可在主線骨架完成前進行。

## 骨架

- 本工作不另做骨架（`team-practices.md` Walking Skeleton）：主線骨架由彥志負責；U1 不需要骨架即可完成並以 `npm test && npx tsc --noEmit` 驗證，U2 在骨架合併並經 PO 核准後才開始。

主線骨架是 U2 的外部前置條件，不是本工作的 Unit，所以不列入 `depends_on`。

```yaml
units:
  - name: u1-scan-domain
    kind: library
    depends_on: []
  - name: u2-scan-web
    kind: service
    depends_on: [u1-scan-domain]
```
