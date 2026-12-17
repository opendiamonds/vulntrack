# 團隊分配：新增與編輯漏洞表單

Bolt：一次把一部分工作做到能實際執行為止的建造回合。這份工作沒有跑團隊組成階段，也只有一個 Bolt，所以沒有多團隊的排程看板。

| Bolt | 建造者 | 審查 |
|---|---|---|
| `bolt-1` vuln-forms | 彥煒（Dev 2）搭配 AI 開發代理（aidlc-developer-agent） | 測試由 QA D.C 審查；共用檔改動由彥志（Dev 1）審查 |

- 建造只在彥煒的分支 `unit/vuln-forms` 上進行。
- 不與其他成員平行改同一批檔案；共用檔只新增內容（清單見 `domain-design/components.md`「本工作改動的共用檔」）。
- PR 由人以 squash 合併，AI 不合併。
