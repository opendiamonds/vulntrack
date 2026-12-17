/**
 * finding → 待匯入漏洞的對應與去重（FR2.2～FR2.6、FR3.2、AC1.1.2、AC1.1.3、AC1.2.3、AC2.1.3、
 * AC3.2.1～AC3.2.3）。
 * 匯入的漏洞一律：來源「AWS Security Agent」、狀態「新發現」、待分級
 * （曝露與攻擊程式為「未判斷」）。說明一律是純文字，跳脫交給畫面（NFR4）。
 */
import type { ReportFinding } from "./report.js";
import { repoKey, type TargetRepo } from "./targetUrl.js";

export type Severity = "Critical" | "High" | "Medium" | "Low";

export const SECURITY_AGENT_SOURCE = "AWS Security Agent";
export const MAX_TITLE_LENGTH = 200;
/** 漏洞說明的上限（OQ2 的預設值，看到實際資料後可再調整） */
export const MAX_DESCRIPTION_LENGTH = 4000;
/** 說明中修補建議的上限（OQ2） */
export const MAX_REMEDIATION_LENGTH = 2000;

export interface VulnImportCandidate {
  title: string;
  /** 純文字說明：檔案、行號與修補建議；沒有細節時為 null */
  description: string | null;
  affectedSystem: string;
  /** 報告沒有可用的嚴重度時為 null，由人補上 */
  severity: Severity | null;
  exposed: "unknown";
  exploitAvailable: "unknown";
  /** YYYY-MM-DD，本機日曆日 */
  discoveredOn: string;
  source: typeof SECURITY_AGENT_SOURCE;
  status: "新發現";
  /** 去重鍵：目標 repo + finding 識別碼 */
  dedupKey: string;
}

/** 報告摘要中各嚴重度的 finding 數；`unrated` 是沒有可用嚴重度、待人補的筆數。 */
export type SeverityCounts = Record<Severity, number> & { unrated: number };

const SEVERITY_MAP: Readonly<Record<string, Severity>> = {
  CRITICAL: "Critical",
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
};

export function mapSeverity(riskLevel: string | undefined): Severity | null {
  if (!riskLevel) return null;
  return SEVERITY_MAP[riskLevel.toUpperCase()] ?? null;
}

/** 以字元（而非 UTF-16 單位）計算長度，超過 max 時截斷並加「…」。 */
function truncateChars(text: string, max: number): string {
  const chars = Array.from(text);
  if (chars.length <= max) return text;
  return chars.slice(0, max).join("") + "…";
}

export function truncateTitle(name: string): string {
  return truncateChars(name.replace(/\s+/g, " ").trim(), MAX_TITLE_LENGTH);
}

function lineRange(start: number | undefined, end: number | undefined): string {
  if (start === undefined) return "";
  if (end === undefined || end <= start) return `（第 ${start} 行）`;
  return `（第 ${start}～${end} 行）`;
}

/**
 * 有細節時組成純文字說明：「檔案：…（第 a～b 行）」＋「修補建議：…」。
 * 修補建議最多 2000 字、整段最多 4000 字，超過截斷加「…」。沒有任何細節時回傳 null。
 */
export function buildDescription(finding: ReportFinding): string | null {
  const parts: string[] = [];
  const filePath = finding.filePath?.replace(/\s+/g, " ").trim();
  if (filePath) parts.push(`檔案：${filePath}${lineRange(finding.startLine, finding.endLine)}`);
  const remediation = finding.remediation?.trim();
  if (remediation) parts.push(`修補建議：${truncateChars(remediation, MAX_REMEDIATION_LENGTH)}`);
  if (parts.length === 0) return null;
  return truncateChars(parts.join("\n"), MAX_DESCRIPTION_LENGTH);
}

/** ISO 時間轉成本機日曆日；無法解析時用 today。 */
export function toLocalDate(iso: string, today: Date): string {
  const parsed = new Date(iso);
  const d = Number.isNaN(parsed.getTime()) ? today : parsed;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function dedupKeyFor(target: TargetRepo, findingId: string): string {
  return dedupKeyForTarget(repoImportTarget(target), findingId);
}

/**
 * 匯入的對象：去重鍵的前綴與漏洞的受影響系統。
 * 自動掃描以 GitHub repo 為對象；上傳報告以使用者選的系統名稱為對象。
 */
export interface ImportTarget {
  /** 去重鍵中的對象部分 */
  key: string;
  /** 匯入漏洞的受影響系統 */
  system: string;
}

export function repoImportTarget(target: TargetRepo): ImportTarget {
  return { key: repoKey(target), system: target.repo };
}

/** 以系統名稱為對象（上傳報告）；前綴 system: 避免和 owner/repo 形式的鍵相撞。 */
export function systemImportTarget(system: string): ImportTarget {
  return { key: `system:${system}`, system };
}

export function dedupKeyForTarget(target: ImportTarget, findingId: string): string {
  return `aws-security-agent:${target.key}:${findingId}`;
}

export interface CandidateResult {
  candidates: VulnImportCandidate[];
  /** ACTIVE 但缺 findingId 而略過的筆數（FR2.5） */
  skippedMissingIdCount: number;
}

/** 只匯入 status 為 ACTIVE 的 finding；缺 findingId 的那筆略過並計數，同一報告中重複的只算一次。 */
export function toCandidates(
  findings: readonly ReportFinding[],
  target: TargetRepo,
  today: Date,
): CandidateResult {
  return toCandidatesFor(findings, repoImportTarget(target), today);
}

/** 同 toCandidates，但對象可以是任何 ImportTarget（例如上傳報告時選的系統）。 */
export function toCandidatesFor(
  findings: readonly ReportFinding[],
  target: ImportTarget,
  today: Date,
): CandidateResult {
  const seen = new Set<string>();
  const candidates: VulnImportCandidate[] = [];
  let skippedMissingIdCount = 0;
  for (const f of findings) {
    if (f.status.toUpperCase() !== "ACTIVE") continue;
    const findingId = f.findingId?.trim();
    if (!findingId) {
      skippedMissingIdCount += 1;
      continue;
    }
    const dedupKey = dedupKeyForTarget(target, findingId);
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    candidates.push({
      title: truncateTitle(f.name),
      description: buildDescription(f),
      affectedSystem: target.system,
      severity: mapSeverity(f.riskLevel),
      exposed: "unknown",
      exploitAvailable: "unknown",
      discoveredOn: toLocalDate(f.createdAt, today),
      source: SECURITY_AGENT_SOURCE,
      status: "新發現",
      dedupKey,
    });
  }
  return { candidates, skippedMissingIdCount };
}

/** 報告摘要：各嚴重度的 finding 數（含已存在略過的，FR3.2、AC2.1.3）。 */
export function summarizeFindings(candidates: readonly VulnImportCandidate[]): SeverityCounts {
  const counts: SeverityCounts = { Critical: 0, High: 0, Medium: 0, Low: 0, unrated: 0 };
  for (const c of candidates) {
    if (c.severity === null) counts.unrated += 1;
    else counts[c.severity] += 1;
  }
  return counts;
}

/** 依既有的去重鍵分成「新增」與「已存在」。 */
export function splitByExisting(
  candidates: readonly VulnImportCandidate[],
  existingKeys: ReadonlySet<string>,
): { toCreate: VulnImportCandidate[]; existing: VulnImportCandidate[] } {
  const toCreate: VulnImportCandidate[] = [];
  const existing: VulnImportCandidate[] = [];
  for (const c of candidates) (existingKeys.has(c.dedupKey) ? existing : toCreate).push(c);
  return { toCreate, existing };
}
