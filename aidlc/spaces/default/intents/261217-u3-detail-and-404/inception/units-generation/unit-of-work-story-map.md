# VulnTrack 故事與 Unit 對照（Units Generation）

> 依據：`stories.md`（US1.1～US7.3）、`mockups.md`、`interaction-spec.md`、`unit-of-work.md`。
> 每一列是一個故事；Units 欄列出實作它的 Unit。列出的每個 Unit 都要在自己的 Functional Design 中追蹤該故事的全部驗收條件中屬於它的部分。
> 「Reached through」只在該列只有 `library` Unit 時填寫：`existing: <在哪>` 表示使用者從既有畫面使用它；`interface` 表示呼叫者是開發人員或其他程式。

## 對照表

| Story | Unit ID | Directory | Reached through |
|-------|---------|-----------|-----------------|
| US1.1 | U1; U10 | u1-walking-skeleton; u10-dependabot-import | |
| US1.2 | U10 | u10-dependabot-import | existing: S1 列表的「同步 GitHub」按鈕（U1） |
| US1.3 | U11 | u11-security-agent-comments | existing: S1 列表的「同步 GitHub」按鈕（U1） |
| US1.4 | U10 | u10-dependabot-import | existing: S1 列表的「同步 GitHub」按鈕（U1） |
| US1.5 | U15 | u15-source-extensibility | interface |
| US1.6 | U16 | u16-security-agent-plugin | existing: S1 列表（U1）；S1-a2 審查按鈕與 `POST /security-agent/run` 由 U16 加在這一頁 |
| US2.1 | U1 | u1-walking-skeleton | |
| US2.2 | U1 | u1-walking-skeleton | |
| US2.3 | U7 | u7-vuln-forms | |
| US2.4 | U5 | u5-overdue | existing: S1 列表（U1）與 S2 詳細頁（U3）的 `OverdueTag` |
| US3.1 | U13 | u13-issue-launcher | |
| US3.2 | U13 | u13-issue-launcher | |
| US4.1 | U6 | u6-status-workflow | |
| US4.2 | U12 | u12-fixed-writeback | existing: S1 列表的「同步 GitHub」按鈕（U1）與 S2 詳細頁的狀態紀錄（U6） |
| US4.3 | U6 | u6-status-workflow | |
| US4.4 | U6 | u6-status-workflow | |
| US4.5 | U6 | u6-status-workflow | |
| US4.6 | U6 | u6-status-workflow | |
| US5.1 | U1; U4 | u1-walking-skeleton; u4-list-filter-sort-page | |
| US5.2 | U8 | u8-overview | |
| US6.1 | U7 | u7-vuln-forms | |
| US6.2 | U7 | u7-vuln-forms | |
| US6.3 | U3 | u3-detail-and-404 | |
| US6.4 | U1 | u1-walking-skeleton | |
| US7.1 | U14 | u14-sync-error-handling | existing: S1 列表的同步按鈕（U1）與 S2 的開 Issue 按鈕（U13） |
| US7.2 | U14 | u14-sync-error-handling | existing: S1 列表的同步按鈕與最小訊息區（U1；U2 合併後為完整的 `NoticeBanner`） |
| US7.3 | U14 | u14-sync-error-handling | existing: S2 詳細頁的開 Issue 區塊（U13） |

## 跨 Unit 的故事

| Story | 怎麼分 |
|-------|--------|
| US1.1 | 主要承擔者 U1（`traceability.json` 只列一個目標，列 U1）：同步按鈕、`POST /sync`、結果訊息，經假 client 寫一筆；U10：換成 `GitHubSync`，顯示新增筆數。已修復筆數由 U12 加入（屬 US4.2） |
| US5.1 | 主要承擔者 U1（`traceability.json` 列 U1）：列表顯示與預設排序（優先級、再期限）；U4：篩選、可選排序、分頁 |
| US2.4、US7.1～US7.3、US4.2、US1.x 匯入 | 功能在 library Unit，畫面入口在其他 Unit，見上表「Reached through」 |

## 沒有直接對應故事的 Unit

| Unit | 理由與依據 |
|------|------------|
| U2 `u2-shared-layout` | 實作 mockups「共同版面」與 interaction-spec 的 `SiteNav`、`NoticeBanner`、`PriorityBadge`、`Button`、響應式規則；所有故事的畫面都用它，但不單獨實作任何一個故事的驗收條件 |
| U9 `u9-octokit-client` | 實作 NFR1（client 以介面注入）、NFR3（token 不外洩）、NFR5（逾時 10 秒）；US1.2、US1.3、US3.1、US4.2 在正式執行時經它呼叫 GitHub，但驗收條件由各自的 Unit 以假 client 測試 |

## 畫面與控制項的歸屬

| 畫面／元件（mockups、interaction-spec） | 建立它的 Unit |
|------------------------------------------|---------------|
| 共同版面、`SiteNav`、`NoticeBanner`、`PriorityBadge`、`Button`、響應式規則總表、S1-f 窄螢幕 | U2（U1 先有最小版本） |
| S1-a 列表一般狀態、`VulnTable` 基本欄位、S1-b 同步成功、同步按鈕 `POST /sync` | U1 |
| `FilterForm`、`VulnTable` 排序、`Pagination`、S1-e 沒有符合條件 | U4 |
| `OverdueTag` | U5 |
| S1-a2 審查按鈕、`POST /security-agent/run` | U16 |
| S1-c 同步失敗、S1-d 沒有 token | U14 |
| S2-a、S2-d、S2-e 詳細頁、S6 404、`GET /vulns/:id` | U3 |
| S2-b 變更狀態、`StatusChangeForm`、`POST /vulns/:id/status` | U6 |
| S2-c 開 Issue 區塊、`POST /vulns/:id/issue` | U13（失敗訊息由 U14） |
| S3／S4 表單、`TriStateField`、`FormField`／`ErrorSummary`、`POST /vulns`、`POST /vulns/:id` | U7 |
| S5 總覽、`StatCard`、`GET /overview` | U8 |

## 各 Unit 內的實作順序

依 `team.md` Testing Posture（test-after）：每完成一個可測試的程式層就寫並跑該層的測試，再進下一層。以下只是各 Unit 內部的層次草案，不涉及 Unit 之間的先後；各 Unit 的 Functional Design 可以調整。

- U1：專案設定 → `TriageRules`（優先級、期限）→ 資料表與 `VulnRegistry` → `SeedData` → `GitHubClient` 介面與假 client → Hono app、列表與 `POST /sync`
- U2：版面元件 → CSS 與響應式
- U3：`VulnRegistry` 取一筆 → 詳細頁與 404 路由
- U4：`VulnRegistry` 篩選排序分頁查詢 → 篩選表單、表格、分頁
- U5：逾期判斷 → `OverdueTag`
- U6：`StatusWorkflow` → `VulnRegistry` 改狀態與紀錄 → 改狀態路由與區塊
- U7：zod 結構 → `VulnRegistry` 新增與編輯 → 表單路由與畫面
- U8：`OverviewStats` → 總覽路由與畫面
- U9：Octokit 實作各操作 → 錯誤分類轉換
- U10：`DependabotConnector` → `VulnImport` → `GitHubSync` → `POST /sync` 改用同步
- U11：`SecurityAgentCommentConnector` → 加入 `GitHubSync`
- U12：關閉原因判斷 → 回寫經 `StatusWorkflow` → 同步結果顯示已修復筆數
- U13：`IssueLauncher` 前提與鎖 → 呼叫 GitHub 並存回 → 路由與區塊
- U14：`AppSettings` token 判斷 → 同步全有或全無與錯誤分類 → 錯誤畫面與停用按鈕
- U15：`SourceCatalog` 擴充方式 → 假來源測試
- U16：技術驗證（#25）→ runner 介面與假 runner → 輸出 zod 驗證 → 背景執行與匯入 → 按鈕與路由

## 涵蓋檢查

- `stories.md` 的 27 個故事（US1.1～US7.3）都已分配到至少一個 Unit，沒有 `none`。
- 16 個 Unit 中，14 個至少出現在一列；U2、U9 沒有直接對應的故事，理由見上方。
- mockups 的每個畫面與 interaction-spec 的每個元件都有建立它的 Unit。
