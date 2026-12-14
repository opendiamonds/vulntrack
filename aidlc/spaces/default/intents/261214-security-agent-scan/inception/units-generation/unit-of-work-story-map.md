# 故事對應：AWS Security Agent 掃描功能

| Story | Unit ID | Directory | Reached through | 說明 |
|---|---|---|---|---|
| US1.1 | U1; U2 | u1-scan-domain; u2-scan-web | U2「掃描」頁上傳表單 | U1：報告解析、欄位對應、ACTIVE 篩選；U2：上傳表單、檔案檢查、純文字顯示 |
| US1.2 | U1; U2 | u1-scan-domain; u2-scan-web | U2「掃描」頁上傳表單 | U1：去重、缺識別碼略過、逾時後補匯入（記憶體 store）；U2：AC1.2.4 的 Drizzle 單一交易（全有或全無） |
| US1.3 | U2 | u2-scan-web | U2 漏洞詳細頁 | 漏洞詳細頁的掃描連結 |
| US2.1 | U1; U2 | u1-scan-domain; u2-scan-web | U2「掃描」頁 | U1：報告摘要計數、狀態；U2：列表、空狀態、進行中顯示 |
| US3.1 | U1; U2 | u1-scan-domain; u2-scan-web | U2「掃描」頁開始掃描表單 | U1：啟用與設定檢查、URL 驗證、clone、清設定、單一執行、子程序安全；U2：表單與停用說明 |
| US3.2 | U1; U2 | u1-scan-domain; u2-scan-web | U2「掃描」頁開始掃描表單、漏洞詳細頁 | U1：細節帶入、code review 重用與清除；U2：code review 對應的 Drizzle 實作、漏洞說明的純文字顯示、「細節取得失敗」註記顯示 |
| US3.3 | U1; U2 | u1-scan-domain; u2-scan-web | U2「掃描」頁 | U1：失敗分類、逾時、清理、重啟復原、log；U2：啟動時呼叫重啟復原、失敗訊息顯示 |
| US4.1 | U2 | u2-scan-web | 主線手動新增表單（existing: 主線骨架） | 只確認來源清單一致；表單由主線交付 |
| US1.6 | none | — | — | 主線工作的故事，已由本工作 US3.1～US3.3 取代；不在本工作建構 |
| US1.7 | none | — | — | 主線工作的故事，已由本工作 US1.1、US1.2 取代；不在本工作建構 |

## 跨 Unit 的關注點

- 安全邊界（白名單、名稱排除、不受信任資料、純文字顯示、log 不含敏感資料）：U1 實作規則，U2 在畫面與路由沿用，不另寫一份。
- 失敗原因類別與繁中訊息：U1 定義，U2 只顯示。

## 各 Unit 內的實作順序（僅供參考）

> 實際順序由各 Unit 的 Code Generation 計畫決定，以計畫為準。

- **U1**：共用結果型別 → TargetUrl 名稱規則 → ReportIntake 細節與計數 → ScanRecord／ScanImportStore 新操作 → CodeReviewRegistry → ScanService（背景、逾時、重用、重啟復原）→ ScanRunnerAdapters 指示與輸出 → `tsconfig.json` 納入 `scripts/`。每完成一層就寫並跑該層測試。
- **U2**：Drizzle 實作 → 路由與上傳／開始掃描 → 畫面（列表、詳細、停用說明）→ 漏洞掃描連結 → 啟動時重啟復原 → 來源清單確認。

## 涵蓋檢查

- 本工作的 8 則故事都已指派；兩個 Unit 都有對應的故事列。
