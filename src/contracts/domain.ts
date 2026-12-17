/**
 * C1 共用型別與列舉（contract-summary.md C1、functional-design/entities.md）。
 * 列舉值是程式識別字；中文名稱另外對照（見 domainLabels）。
 * 改 Severity、TriState、Priority、VulnStatus 需經 Dev 2 同意；改 SourceCode 需經 Dev 3 同意。
 */

/** 本機日曆日，格式 YYYY-MM-DD（BR2.3）。 */
export type IsoDate = string;

export const severities = ["critical", "high", "medium", "low"] as const;
export type Severity = (typeof severities)[number];

export const triStates = ["unknown", "yes", "no"] as const;
export type TriState = (typeof triStates)[number];

/** 待分級以 priority = null 表示，不另設列舉值。 */
export const priorities = ["P1", "P2", "P3", "P4"] as const;
export type Priority = (typeof priorities)[number];

export const vulnStatuses = ["new", "in_progress", "fixed", "closed", "risk_accepted"] as const;
export type VulnStatus = (typeof vulnStatuses)[number];

/** 未關閉的狀態：新發現、處理中、已修復（261217-systems-summary FR2.1）。只新增常數，不改 VulnStatus。 */
export const openVulnStatuses = [
  "new",
  "in_progress",
  "fixed",
] as const satisfies readonly VulnStatus[];

/** 新增來源只加值，不改既有值（NFR7）。 */
export const sourceCodes = ["manual", "dependabot", "aws_security_agent"] as const;
export type SourceCode = (typeof sourceCodes)[number];

export const changedByValues = ["person", "sync"] as const;
export type ChangedBy = (typeof changedByValues)[number];

export const severityLabels: Readonly<Record<Severity, string>> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
};

export const triStateLabels: Readonly<Record<TriState, string>> = {
  unknown: "未判斷",
  yes: "是",
  no: "否",
};

export const vulnStatusLabels: Readonly<Record<VulnStatus, string>> = {
  new: "新發現",
  in_progress: "處理中",
  fixed: "已修復",
  closed: "已關閉",
  risk_accepted: "接受風險",
};

/** 一筆要追蹤修補的漏洞；只由 VulnRegistry 讀寫（ADR-002）。 */
export interface Vulnerability {
  id: number;
  title: string;
  affectedSystem: string;
  /** AWS Security Agent 或對不上的匯入嚴重度時為 null（待分級）。 */
  severity: Severity | null;
  exposure: TriState;
  exploitAvailable: TriState;
  discoveredOn: IsoDate;
  assignee: string | null;
  source: SourceCode;
  /** http:// 或 https:// 開頭。 */
  sourceUrl: string | null;
  /** 去重用；手動新增為 null。 */
  sourceKey: string | null;
  status: VulnStatus;
  /** 寫入時由 TriageRules 算好存下（ADR-008）。 */
  priority: Priority | null;
  /** 同上；待分級為 null。 */
  dueDate: IsoDate | null;
  issueNumber: number | null;
  issueUrl: string | null;
  /** 寫入當下的時間（ISO 8601）。 */
  createdAt: string;
}

/** 狀態變更紀錄。U1 只宣告型別，資料表由 U6 建立。 */
export interface StatusChange {
  id: number;
  vulnerabilityId: number;
  fromStatus: VulnStatus;
  toStatus: VulnStatus;
  changedOn: IsoDate;
  /** 接受風險、重新開啟時必填。 */
  reason: string | null;
  /** 改成已關閉時必填。 */
  retestMethod: string | null;
  changedBy: ChangedBy;
}
