## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-17T00:00:00Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261217-u3-detail-and-404/construction/u3-detail-and-404/nfr-requirements/tech-stack-decisions.md > NFR1.12 與「選用」表的路由列 | 已用 Hono 實測（`hono` ^5.0.3，`app.request()`）：`app.all("/vulns/:id/*")` 也會比對到 `/vulns/:id` 本身。把萬用路由放在 `GET /vulns/:id` 之前時，`GET /vulns/1` 回 404；放在之後時 `GET /vulns/1` 回 200，但 `POST /vulns/1` 仍回 404。NFR1.12 只規定萬用路由相對於 U6、U7、U13 與 `serveStatic` 的順序，沒有規定它必須在 `registerDetail` 之後。`functional-spec.md` W4 第 5 點說「`/vulns/:id` 本身由 U7 決定，U3 不處理」，但實際上萬用路由會吃掉 `POST /vulns/:id`；U7 若晚於它註冊，編輯會永遠 404。 | 在 NFR1.12 補明確的順序：`registerDetail` 先於 `registerVulnNotFound`，並說明萬用路由也會比對 `/vulns/:id` 本身的非 GET 方法，U7 的 `POST /vulns/:id` 必須註冊在它之前。NFR1.11 另加一則測試：`POST /vulns/1`（U7 尚未合併時）回 404，且 `GET /vulns/1` 回 200。W4 第 5 點的措辭也要對齊。 | New |
| R-02 | Minor | aidlc/spaces/default/intents/261217-u3-detail-and-404/construction/u3-detail-and-404/nfr-requirements/security-requirements.md > NFR4.6 | 網址只比對 `http://` 或 `https://` 前綴，沒有說明含空白、換行或控制字元的值。不分大小寫比對雖然正確，但需求沒有說要不要先 trim，也沒有測試涵蓋前導空白與 `HTTP://`。`javascript:` 前面加空白時，現行規則會因前綴不符而以純文字顯示，行為安全，但沒有寫成測試。 | 在驗證方式加兩列：` javascript:alert(1)`（前導空白）以純文字顯示；`HTTPS://x` 輸出成連結。並註明不 trim。 | New |
| R-03 | Minor | aidlc/spaces/default/intents/261217-u3-detail-and-404/construction/u3-detail-and-404/nfr-requirements/security-requirements.md > NFR4.9、NFR4.10 | NFR4.9 的測試只涵蓋一個含 `<b>` 的 `:id`；`renderErrorPage(c.req.path)` 與 S6 都把 `requestPath` 傳給 `Layout`，用來算 `rootPrefix`。需求沒有說明 S6 只用路徑深度算相對前綴、不輸出路徑文字。NFR4.10 也未說 S6 的 `<title>` 是固定文字。 | NFR4.9 補一句：`requestPath` 只用於計算相對前綴，不進入任何輸出文字；測試另涵蓋子路徑（`/vulns/%3Cb%3E/%3Ci%3E`）的 `<title>` 與本文。 | New |
| R-04 | Minor | aidlc/spaces/default/intents/261217-u3-detail-and-404/construction/u3-detail-and-404/nfr-requirements/security-requirements.md > NFR9.4；tech-stack-decisions.md > NFR7.5、NFR8.3 | NFR9.4 與 NFR7.5 的驗證方式只有「PR 審查」，沒有明確的通過／不通過標準。NFR9.4 可以用假 logger 測：`GET /vulns/999` 與 `GET /vulns/1` 不產生任何 log 呼叫。 | NFR9.4 改為測試：以記錄呼叫的假 logger 確認 404 與 200 都沒有 log 呼叫。 | New |
| R-05 | Minor | aidlc/spaces/default/intents/261217-u3-detail-and-404/construction/u3-detail-and-404/nfr-requirements/performance-requirements.md > NFR10.4 | NFR10.4（不掃描整張表）只靠 PR 審查。NFR10.6 的「不呼叫 `getById`」可以用測試，但 `getById` 本身以主鍵查詢沒有任何檢查。 | 可接受；若要可驗證，加一則用 1,000 筆資料呼叫 `getById` 的測試，或在 PR 審查清單中明列檢查項。 | New |
| R-06 | Minor | aidlc/spaces/default/intents/261217-u3-detail-and-404/construction/u3-detail-and-404/nfr-requirements/ (整體編號) | 與 U1 的編號沒有衝突：U1 用到 NFR1.1～1.9、2.1～2.3、3.1～3.3、4.1～4.4、7.1～7.4、8.1～8.2、9.1～9.3、10.1～10.3，U3 的 NFR1.10～1.12、2.4、3.4、4.5～4.10、7.5、8.3、9.4、10.4～10.6 都接在後面。但各 Unit 各自從 U1 的下一個號碼接續，其他 Unit 可能也會用同一組號碼。這一點我不能驗證，因為不得讀其他 Unit 的資料夾。 | 請人確認 intent 層級是否有編號分配規則；若沒有，驗證追溯時以「Unit 名稱＋NFR 編號」作唯一鍵。 | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Hono 5 `app.request()` 實測（暫存腳本，已刪除） | 萬用路由在前：`GET /vulns/1` 為 404；萬用路由在後：`GET /vulns/1` 為 200，`POST /vulns/1`、`GET /vulns/1/`、`GET /vulns/1/x` 皆為 404 | 證明萬用路由也比對 `/vulns/:id`，對應 Major 發現 |
| U1 編號比對（grep） | 無重複 | U3 新編號與 U1 不衝突 |
| inception NFR 覆蓋（traceability.json） | NFR1～NFR10 皆 OK 或 N/A | NFR5（不呼叫 GitHub）與 NFR6（由 U1 處理）的 N/A 理由成立 |

### Summary

資安控制（跳脫、`http(s)` 限定、`rel=noopener noreferrer`、404 不回顯網址、`parseVulnId` 的 16 位數上限與 `Number.isSafeInteger`）足夠且可測，NFR 覆蓋完整、編號不與 U1 衝突。主要要人注意的是萬用路由 `/vulns/:id/*` 在 Hono 中也會吃掉 `/vulns/:id` 本身的非 GET 請求，NFR1.12 要補上與 `registerDetail`、U7 的註冊順序；其餘為可測性上的 Minor 改進。
