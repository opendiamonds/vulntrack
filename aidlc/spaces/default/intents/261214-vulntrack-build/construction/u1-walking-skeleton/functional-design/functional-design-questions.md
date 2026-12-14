# U1 骨架 Functional Design 問題

> Unit：`u1-walking-skeleton`（#1、#2、#6）。依據：`unit-of-work.md` U1、`unit-of-work-story-map.md`（US1.1、US2.1、US2.2、US5.1、US6.4）、`stories.md`、`requirements.md`、`components.md`、`contract-summary.md`（C1～C5、C7、C8、C10、C14、C15）。
> 已在前面階段定案的事（優先級表、期限天數、預設排序、資料表與自動補欄位、`createApp(deps)` 組裝方式、`notice=sync` 訊息文字）不再問。下面只問前面沒有決定、會影響骨架設計的地方。

## Q1. [開發] 骨架的「同步 GitHub」連按兩次時，同一則假警示怎麼處理？

骨架的最小同步（`skeletonSync`）會把假 client 回傳的第一則 Dependabot 警示寫成一筆待分級漏洞。漏洞表對「來源＋來源鍵」設了唯一限制（C3），所以第二次寫入同一則警示會撞到限制；如果不處理，第二次按同步會變成 HTTP 500。正式的去重（`VulnImport`）要到 U10 才有。

A. 骨架先查「同來源、同來源鍵是否已存在」，存在就略過，畫面顯示「本次新增 0 筆」（把 C7 的 `existsBySourceKey` 提前在 U1 加入；這是約定允許的「新增」，U10 直接沿用）
B. 假 client 每次回傳不同編號的警示，每按一次就多一筆（不會撞限制，但骨架看起來像「每次都重複匯入」）
C. 不處理，第二次按同步回 500，等 U10 再修
X. Other (please specify)

[Answer]: A

## Q2. [開發] 骨架階段 `.env` 沒有設定 `GITHUB_TOKEN` 或 `GITHUB_REPO` 時，按「同步 GitHub」要怎樣？

約定 C10 寫明：同步開始前先查 `AppSettings.github()`，沒設定就回 `github_not_configured`，「U1 起就有」。但骨架用的是假 client，其實不需要 token；全新 clone 也還沒有 `.env`。按鈕停用與完整的「沒有 token」畫面屬於 U14。

A. 照約定檢查：沒設定就重導到 `/?notice=no_token`，訊息區顯示「尚未設定 GitHub token 或 repo」（最小版本，按鈕停用留給 U14）；`.env.example` 寫上可直接複製的示範值，人示範骨架時先複製成 `.env`
B. 骨架先不檢查，一律經假 client 匯入；檢查留到 U9 或 U14 再加（與約定 C10 不一致，要改約定）
X. Other (please specify)

[Answer]: A

## Q3. [產品] 10 筆種子資料的狀態要怎麼分布？

FR7.1、AC6.4.2 只規定：10 筆虛構的手動漏洞、P1～P4 都有、至少 2 筆逾期、發現日期相對於啟動當天計算。狀態沒有規定。要注意：「已關閉」「接受風險」等狀態照規則都要有狀態變更紀錄（理由、複測方式），但狀態變更紀錄表要到 U6 才建立；總覽的平均修補天數（U8）也要靠「改成已關閉」的紀錄才算得出來。

A. 只用「新發現」和「處理中」（例如 7 筆新發現、3 筆處理中）；其他狀態等 U6 之後由人在畫面上操作產生
B. 也放「已修復」「已關閉」「接受風險」各一筆，但沒有狀態變更紀錄（列表看起來比較完整，但總覽的平均修補天數會是「—」，且這幾筆缺少理由與複測方式）
C. 全部是「新發現」
X. Other (please specify)

[Answer]: A

## Q4. [產品] U9 合併前，`npm run dev` 用的假 GitHub client 要回傳什麼資料？

真正的 Octokit client 要到 U9 才有，在那之前 `src/server.ts` 接的是假 client（C14）。骨架的示範是「按同步 → 列表多一筆待分級漏洞」，所以假 client 至少要回傳一則 Dependabot 警示。這筆資料只用在本機示範，不用在測試（測試各自設定假 client 的回傳值）。

A. 固定一則虛構的 Dependabot 警示：標題類似「lodash 原型污染（Prototype Pollution）」、嚴重度 High、套件 `lodash`、檔案 `package.json`、網址指向 `GITHUB_REPO` 的 Dependabot 警示頁；匯入後嚴重度帶入 High，曝露與攻擊程式為「未判斷」，所以是待分級
B. 固定三則（Critical、High、Medium 各一），骨架只匯入第一則；U10 合併後三則都會匯入
X. Other (please specify)

[Answer]: B

## Consolidated Summary Confirmation

- 重複同步：骨架先查「同來源、同來源鍵」是否已存在，存在就略過、顯示新增 0 筆；`existsBySourceKey` 提前在 U1 加入，U10 沿用（Q1）。
- 沒有 token：照約定 C10，同步前先查設定，沒設定就重導 `/?notice=no_token`，訊息區顯示「尚未設定 GitHub token 或 repo」；`.env.example` 附示範值（Q2）。
- 種子資料：10 筆只用「新發現」與「處理中」（約 7 比 3），P1～P4 都有、至少 2 筆逾期，發現日期相對於啟動當天（Q3）。
- 開發用假 client：固定回傳三則虛構 Dependabot 警示（Critical、High、Medium 各一），骨架只匯入第一則（Critical，曝露與攻擊程式未判斷，所以是待分級）；U10 合併後三則都匯入（Q4）。

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
