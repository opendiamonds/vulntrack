# U1 骨架：單元測試說明

> Unit：`u1-walking-skeleton`。Test Strategy：Minimal；scope：`workshop`（不另加新測試門檻，既有測試保持全綠）；Testing Contract：test-after。

## 測試框架與設定

- Vitest（`unit/project-init` 已建立 `vitest.config.ts`，收 `src/**/*.test.ts(x)` 與 `test/**/*.test.ts(x)`）。
- HTTP 一律以 Hono 的 `app.request()` 測試，不開真的 port。
- 本 Unit 不需要額外的測試設定檔。

## 執行本 Unit 的測試

在專案根目錄執行：

```bash
npx vitest run test/triage/triageRules.test.ts test/db/ensureSchema.test.ts test/registry/vulnRegistry.test.ts test/seed/seedData.test.ts test/sync/skeletonSync.test.ts test/web/app.test.ts test/web/security.test.ts
```

型別檢查（全專案，合併前必跑）：

```bash
npx tsc --noEmit
```

## 預期覆蓋

- 不設行覆蓋率門檻（`team.md` Testing Posture）；以 `vision.md` §5 必測案例中 U1 負責的部分為最低要求：四種優先級各至少一例、待分級、期限、預設排序、種子資料、同步兩次不重複、無 token、client 錯誤不回 500。
- 約 40 個測試，7 個測試檔（見 `code-generation-plan.md` Step 5、7、8、9、12）。

## 假物件與替身

- GitHub：只用 `test/fakes/fakeGitHubClient.ts`，每個測試自行設定回傳資料或錯誤；不連網路、不呼叫真的 GitHub。
- 紀錄：`test/fakes/fakeLogger.ts` 收集事件，用來檢查 token 不出現在紀錄中。
- 今天：注入固定 `Clock`，預設 2026-12-14。
- 設定：測試以 `createSettings({ token, repo })` 建立，token 用明顯的假字串（例如 `test-token-should-not-leak`）。

## 測試資料

- 每個測試以 `test/helpers/createTestDb.ts` 建立獨立的記憶體 SQLite，經與啟動相同的 `ensureSchema`。
- 需要列表資料的測試呼叫 `seedData`，或經 `VulnRegistry.create` 寫入自己需要的幾筆。
- 不使用 `data/app.db`。
