# 使用者故事評估

- **決定**：Execute（執行）。
- **理由**：本工作是使用者看得到的功能（新增與編輯表單），含多條業務規則（優先級重算、狀態限制、三態欄位、來源限制），用故事與 Given/When/Then 驗收條件能讓 QA（D.C）直接對照測試。
- **考量因素**：
  - 專案類型：brownfield，接在 `main` 既有骨架上。[codekb business-overview.md]
  - 使用者面向：資安人員直接操作的兩張表單與兩個入口（導覽列、詳細頁按鈕）。[requirements.md FR1、FR2、FR5]
  - 複雜度訊號：編輯規則跨狀態與優先級（FR2.5、FR2.6、FR3.2、FR4）。
- **最有價值的地方**：
  - 把主線 US6.1、US6.2、US2.3 的驗收條件與本工作的需求（FR1～FR6）對齊，補上需求審查提出的缺口（R-02、R-03、R-04）與狀態碼決定（Q2）。
  - 驗收條件以 `app.request()` 可測的形式寫出。[team-practices.md Testing Posture]
