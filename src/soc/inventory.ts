/**
 * SOC 通報的立即漏洞盤點（Issue #18：FR5.1～FR5.3、FR4.3～FR4.5）。
 * 純函式：不碰資料庫或 HTTP；呼叫端傳入當下的漏洞清單，每次開啟結果頁時重新計算（FR4.2）。
 */
import type { Vulnerability, VulnStatus } from "../contracts/domain";
import type { SocAdvisory, SocReport } from "../contracts/soc";

/**
 * 未關閉的狀態：新發現、處理中、已修復（FR5.3）。
 * 與 #15 的 `openVulnStatuses` 相同；#15 尚未合併進 main，先在這裡定義，合併後改為匯入。
 */
export const openVulnStatuses: readonly VulnStatus[] = ["new", "in_progress", "fixed"];

export interface AdvisoryInventory {
  advisory: SocAdvisory;
  /** 相關的未關閉漏洞，排序同列表頁。 */
  vulns: Vulnerability[];
  count: number;
  /** 不重複的受影響系統，依碼位排序。 */
  affectedSystems: string[];
}

export interface SocInventory {
  advisories: AdvisoryInventory[];
  /** 整份通報不重複的相關未關閉漏洞筆數（Q1）。 */
  distinctVulnCount: number;
  /** 整份通報不重複的受影響系統（Q1）。 */
  affectedSystems: string[];
  /** 沒有任何相關漏洞的項目數（AC7）。 */
  needsReviewCount: number;
}

function normalize(value: string): string {
  return value.toLocaleLowerCase("en-US");
}

function compareText(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/** null 排在前面，與 SQLite 的 ASC 排序一致。 */
function compareNullable(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return -1;
  if (b === null) return 1;
  return compareText(a, b);
}

/** 與列表頁相同（BR3.4）：P1→P4、待分級最後；再依期限；再依 id。 */
export function compareVulnsForList(a: Vulnerability, b: Vulnerability): number {
  if (a.priority === null && b.priority !== null) return 1;
  if (a.priority !== null && b.priority === null) return -1;
  return (
    compareNullable(a.priority, b.priority) || compareNullable(a.dueDate, b.dueDate) || a.id - b.id
  );
}

function distinctSorted(values: Iterable<string>): string[] {
  return [...new Set(values)].sort(compareText);
}

function matchTerms(advisory: SocAdvisory): string[] {
  return [...advisory.keywords, ...advisory.cveIds].map(normalize);
}

function isRelated(vuln: Vulnerability, terms: readonly string[]): boolean {
  const title = normalize(vuln.title);
  const system = normalize(vuln.affectedSystem);
  return terms.some((term) => title.includes(term) || system.includes(term));
}

export function inventorySocReport(
  report: SocReport,
  vulns: readonly Vulnerability[],
): SocInventory {
  const open = vulns.filter((vuln) => openVulnStatuses.includes(vuln.status));
  const related = new Map<number, Vulnerability>();
  const advisories = report.advisories.map((advisory): AdvisoryInventory => {
    const terms = matchTerms(advisory);
    const matched = open.filter((vuln) => isRelated(vuln, terms)).sort(compareVulnsForList);
    for (const vuln of matched) related.set(vuln.id, vuln);
    return {
      advisory,
      vulns: matched,
      count: matched.length,
      affectedSystems: distinctSorted(matched.map((vuln) => vuln.affectedSystem)),
    };
  });
  return {
    advisories,
    distinctVulnCount: related.size,
    affectedSystems: distinctSorted([...related.values()].map((vuln) => vuln.affectedSystem)),
    needsReviewCount: advisories.filter((item) => item.count === 0).length,
  };
}
