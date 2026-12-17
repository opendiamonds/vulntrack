# 故事與 Unit 對應：新增與編輯漏洞表單

| Story | Unit ID | Directory | 說明 |
|---|---|---|---|
| US6.1 | U1 | u1-vuln-forms | 手動新增漏洞（S4、導覽列「新增漏洞」、`POST /vulns`、AC6.1.1～AC6.1.10） |
| US6.2 | U1 | u1-vuln-forms | 編輯漏洞（S3、S3-closed、詳細頁「編輯」、`checkEdit`、`update`、AC6.2.1～AC6.2.9） |
| US2.3 | U1 | u1-vuln-forms | 補齊或改回分級（「補齊分級」按鈕、仍待分級提示、AC2.3.1～AC2.3.5） |

## 跨 Unit 的關注點

沒有：三個故事都由 U1 實作。共用的關注點（錯誤摘要、成功通知、`form-` 樣式、無障礙）也在 U1 內。

## 畫面與控制項的歸屬

`mockups.md` 與 `interaction-spec.md` 列出的 S4、S3、S3-closed、錯誤摘要、欄位錯誤、導覽列連結、詳細頁按鈕、仍待分級提示與成功通知，全部列在 `unit-of-work.md` U1 的「負責與交付」中。

## U1 內的實作順序

1. `checkEdit`（US6.2、US2.3 的規則）。
2. `update`（US6.2、US2.3 的存檔）。
3. 通知代碼（US6.1、US6.2）。
4. 表單與畫面（US6.1、US6.2、US2.3）。
5. 路由與入口（US6.1、US6.2、US2.3）。

## 覆蓋檢查

- 三個故事都已分配給 U1。
- U1 有對應的故事列。
