# U1 骨架：效能需求

> Unit：`u1-walking-skeleton`。依據：`requirements.md` NFR10、`contract-summary.md` C3（索引）、本 Unit 的 `functional-spec.md` W2 與 `rules.md` BR3.4、`nfr-requirements-questions.md` Q2。

| ID | 需求 | 驗證方式 |
|----|------|----------|
| NFR10.1 | `vulnerabilities` 表建立 `priority`、`due_date`、`status`、`source` 四個索引（C3），列表預設排序（BR3.4）使用前兩個 | 測試：建表後查詢資料庫的索引清單包含這四個 |
| NFR10.2 | 「1,000 筆時列表與總覽 1 秒內回應」的驗收**不在 U1**：U1 的列表一次列出全部、不分頁，正式驗收由 U4（列表分頁版本）與 U8（總覽）負責（Q2） | 由 U4、U8 的測試驗證 |

U1 不設其他效能目標：資料量只有 10 筆種子加上骨架同步的 1 筆，GitHub 呼叫在 U9 之前是假 client。
