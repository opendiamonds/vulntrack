/**
 * SeedData（BR5.1、BR5.2、functional-spec.md W4）：10 筆虛構的手動漏洞。
 * 發現日期以「今天 − 往前天數」計算，任何一天啟動都有 P1～P4、3 筆逾期、3 筆處理中。
 */
import type { IsoDate, Severity, TriState, VulnStatus } from "../contracts/domain";
import type { VulnRegistry } from "../contracts/registry";
import { addDays } from "../dates";

interface SeedRow {
  title: string;
  affectedSystem: string;
  severity: Severity;
  exposure: TriState;
  exploitAvailable: TriState;
  daysAgo: number;
  status: Extract<VulnStatus, "new" | "in_progress">;
  assignee: string | null;
}

/** 內容全部虛構（functional-spec.md「種子資料內容」）。 */
export const seedRows: readonly SeedRow[] = [
  {
    title: "會員登入 API 存在 SQL 注入",
    affectedSystem: "會員系統",
    severity: "critical",
    exposure: "yes",
    exploitAvailable: "yes",
    daysAgo: 7,
    status: "in_progress",
    assignee: "陳開發",
  },
  {
    title: "檔案上傳未檢查副檔名",
    affectedSystem: "客服附件服務",
    severity: "high",
    exposure: "yes",
    exploitAvailable: "yes",
    daysAgo: 1,
    status: "new",
    assignee: null,
  },
  {
    title: "內部排程主機的套件有遠端執行漏洞",
    affectedSystem: "排程主機",
    severity: "critical",
    exposure: "no",
    exploitAvailable: "no",
    daysAgo: 20,
    status: "new",
    assignee: null,
  },
  {
    title: "後台管理頁缺少 CSRF 防護",
    affectedSystem: "後台管理系統",
    severity: "high",
    exposure: "yes",
    exploitAvailable: "no",
    daysAgo: 5,
    status: "in_progress",
    assignee: "林工程",
  },
  {
    title: "報表匯出可讀取其他部門資料",
    affectedSystem: "報表服務",
    severity: "high",
    exposure: "no",
    exploitAvailable: "yes",
    daysAgo: 10,
    status: "new",
    assignee: null,
  },
  {
    title: "舊版加密函式庫仍在使用",
    affectedSystem: "帳務批次",
    severity: "high",
    exposure: "no",
    exploitAvailable: "no",
    daysAgo: 30,
    status: "new",
    assignee: null,
  },
  {
    title: "錯誤頁面顯示伺服器版本",
    affectedSystem: "官網",
    severity: "medium",
    exposure: "yes",
    exploitAvailable: "no",
    daysAgo: 70,
    status: "in_progress",
    assignee: "王維運",
  },
  {
    title: "內部 Wiki 的 session 逾時過長",
    affectedSystem: "內部 Wiki",
    severity: "medium",
    exposure: "no",
    exploitAvailable: "no",
    daysAgo: 15,
    status: "new",
    assignee: null,
  },
  {
    title: "行銷活動頁的 cookie 未設 Secure",
    affectedSystem: "活動網站",
    severity: "low",
    exposure: "yes",
    exploitAvailable: "yes",
    daysAgo: 40,
    status: "new",
    assignee: null,
  },
  {
    title: "測試環境的預設帳號未停用",
    affectedSystem: "測試環境",
    severity: "low",
    exposure: "no",
    exploitAvailable: "no",
    daysAgo: 2,
    status: "new",
    assignee: null,
  },
];

/**
 * 資料庫沒有任何漏洞時載入種子資料，回傳寫入筆數；已有資料時不做任何事並回傳 0（BR5.1）。
 * 種子資料是固定的，任何一筆寫入失敗都是程式錯誤，直接 throw（啟動失敗）。
 */
export function seedData(registry: VulnRegistry, today: IsoDate): number {
  if (!registry.isEmpty()) return 0;
  for (const [index, row] of seedRows.entries()) {
    const result = registry.create(
      {
        title: row.title,
        affectedSystem: row.affectedSystem,
        severity: row.severity,
        exposure: row.exposure,
        exploitAvailable: row.exploitAvailable,
        discoveredOn: addDays(today, -row.daysAgo),
        assignee: row.assignee,
        source: "manual",
        initialStatus: row.status,
      },
      today,
      "seed",
    );
    if (!result.ok) {
      throw new Error(`種子資料第 ${index + 1} 筆寫入失敗：${result.reason}`);
    }
  }
  return seedRows.length;
}
