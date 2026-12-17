# U2 u2-overdue 的實體（Functional Design）

> 來源：`inception/requirements-analysis/requirements.md`（FR2.3）、`inception/user-stories/stories.md`（US2.4、AC2.4.1～AC2.4.4、AC2.5.1）、`inception/units-generation/unit-of-work.md`（U2）、主線契約 C5（`261214-vulntrack-build/inception/contract-design/contract-summary.md`）、`src/contracts/domain.ts`、`functional-design-questions.md` Q1。
>
> U2 不新增資料表或欄位，只新增一個輸入型別。`Vulnerability`、`VulnStatus`、`IsoDate` 沿用 `src/contracts/domain.ts`（彥志擁有，`VulnStatus` 改值需 Dev 2 同意）。

```yaml
entities:
  - name: OverdueInput
    owner: TriageRules（彥煒，Dev 2）
    file: src/contracts/triage.ts
    fields:
      - name: dueDate
        type: IsoDate | null
        note: U1 的 computeDueDate 算出；null 表示待分級，沒有期限
      - name: status
        type: VulnStatus
        values: [new, in_progress, fixed, closed, risk_accepted]
      - name: today
        type: IsoDate
        note: 呼叫端傳入（Clock 的 localDateOf），規則不讀系統時鐘
    output: boolean
  - name: Vulnerability
    owner: VulnRegistry（彥志）
    file: src/contracts/domain.ts
    note: 只讀取 dueDate、status；U2 不改它
```

## 狀態與逾期的關係

| 狀態 | 中文 | 可能逾期 |
|------|------|----------|
| `new` | 新發現 | 是 |
| `in_progress` | 處理中 | 是 |
| `fixed` | 已修復 | 是（尚待複測關閉，FR2.3 未排除） |
| `closed` | 已關閉 | 否 |
| `risk_accepted` | 接受風險 | 否 |
