# 使用者角色（Personas）：AWS Security Agent 掃描功能

> 沿用主線工作的人物（`aidlc/spaces/default/intents/261214-vulntrack-build/inception/user-stories/personas.md`），只補充與掃描功能有關的部分。

## P-SEC 資安人員：林資安（主要角色）

- **職責**：管理公司各應用系統的漏洞。用 AWS Security Agent 掃描各系統的 GitHub repo，把找到的漏洞放進 VulnTrack 排優先級、追期限。
- **目標**：
  - 掃描結果不必手動抄寫就變成待分級的漏洞。
  - 同一個 finding 不管匯入幾次都只有一筆。
  - 掃描失敗或逾時時知道原因，以及下一步怎麼做。
- **痛點**：
  - 完整掃描要很久（juice-shop 超過 60 分鐘），等不到結果，或結果留在 AWS 主控台。
  - 自動掃描需要的工具多（git、Claude Code、plugin、AWS 認證），環境沒準備好時看不出缺什麼。
- **情境**：在自己的電腦上執行 VulnTrack（`http://127.0.0.1:3000`）。小 repo 直接在「掃描」頁輸入 GitHub URL 開始掃描；大 repo 或自動掃描關閉時，在 Claude Code 或 CLI 跑掃描，再把 `aws securityagent list-findings` 的結果上傳。
- **會用到的功能**：開始掃描、上傳報告、掃描紀錄列表、漏洞詳細頁的掃描連結、手動新增漏洞（備案）。

## P-DEV 開發人員：陳開發（次要角色）

- **職責**：修補資安人員交辦的漏洞。
- **和本功能的關係**：在漏洞詳細頁可以看到漏洞來自哪一次掃描，以及檔案、行號與修補建議（自動掃描時）。不為開發人員另加功能。

## 角色關係與優先順序

| 優先 | 人物 | 說明 |
|------|------|------|
| 1 | P-SEC | 唯一會觸發掃描、上傳報告的人；所有故事以這個角色為主 |
| 2 | P-DEV | 只讀取匯入後的漏洞細節 |
