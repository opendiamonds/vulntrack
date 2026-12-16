# 測試說明：專案 README 與系統畫面截圖

這次只新增文件與圖片，不改程式，所以不新增 Vitest 測試；既有測試必須維持全綠。

## 全部檢查

```bash
npm run check
```

依序執行型別檢查、ESLint、Prettier（含 `README.md`）與 Vitest。預期 82 個測試全部通過。

## 文件專屬檢查

```bash
npx prettier --check README.md
```

另外逐一確認：

- README 中每個相對連結與 `docs/screenshots/*.png` 圖片路徑都存在（NFR3）。
- 每張截圖小於 500KB（NFR4）。
- README 與截圖中沒有成員姓名、email、token 或公司名稱（NFR1）。
- `git status` 只多出 `README.md` 與 `docs/screenshots/`（NFR5）。

## 預期涵蓋

- Minimal 策略：每項需求至少一個可驗證的檢查，見上方清單與 `code-generation-plan.md` Step 5。
- 截圖是否反映實際畫面，由 PO 打開 README 對照畫面確認。
