# Build and Test 摘要：專案 README 與系統畫面截圖

## 整體狀態

- **建置**：成功，`npm run check` 結束碼 0。
- **測試**：82 個全部通過；這次沒有新增程式測試。
- **文件**：README 格式、連結、截圖大小、個資檢查全部通過。

## 產生的測試說明

Test Strategy 為 Minimal，沒有另外產生整合、效能或安全測試說明。

## 覆蓋期望

不設行覆蓋率門檻；既有測試維持全綠，每項需求至少有一個檢查（見下表）。

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-SUITE-GREEN | `code-generation-plan.md` Testing Contract › scope_floor | 既有測試全綠 | 82/82 通過 | `test-results.md` › 建置 | build-and-test | Met |
| TC-MIN-PER-REQ | Testing Contract › strategy_volume | 每項需求一個可驗證的檢查 | FR1、FR2、NFR1～NFR5 各有檢查 | `test-results.md` › 文件檢查；`code-generation/traceability.json` 18 項全部 OK | build-and-test | Met |
| TC-CI | team.md › 品質關卡 | 合併前在 CI 執行 | — | the plan runs no CI Pipeline | — | N/A |
| NFR1 | `requirements.md` NFR1 | 沒有個資、token、公司名稱 | 搜尋 0 筆；5 張截圖親自檢視 | `test-results.md` | build-and-test | Met |
| NFR2 | `requirements.md` NFR2 | README 通過 Prettier；`npm run check` 通過 | 兩者都通過 | `test-results.md` | build-and-test | Met |
| NFR3 | `requirements.md` NFR3 | 連結與圖片都存在 | 8/8 存在 | `test-results.md` | build-and-test | Met |
| NFR4 | `requirements.md` NFR4 | 每張截圖小於 500KB | 最大 203,128 bytes | `test-results.md` | build-and-test | Met |
| NFR5 | `requirements.md` NFR5 | 不改程式、不加截圖工具到 `package.json` | 只新增 `README.md`、`docs/screenshots/` | `git status` | build-and-test | Met |
| FR2.1 | `requirements.md` FR2.1 | 截圖來自執行中的服務 | 5 張皆以無頭 Chromium 擷取 `http://127.0.0.1:3000` | `code-generation/code-summary.md` | build-and-test | Met |

## 就緒評估

- **可建置、可測試**：是。
- **可交付**：是。這次的變更隨 PR 合併進 `main`，README 會在 GitHub 首頁顯示。

## 已知限制與待辦

- `.prettierignore` 排除 `*.md`，之後修改 README 不會被 `npm run check` 檢查；要涵蓋的話，可以加上 `!README.md`。這是團隊原本就有的檔案，這次沒有修改。
- 同步成功的截圖中，表格欄位會換成兩行，屬於版面的後續調整。
- 截圖反映 `unit/ui-style` 分支的新版畫面，README 要和版面改版一起合併，或在版面改版之後合併。
