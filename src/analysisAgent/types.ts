/**
 * 漏洞分析代理的共用型別（261217-analysis-agent：FR3.2、FR4.1、FR4.7、FR5.3、FR6.2、FR6.4；Issue #20）。
 * 261217-agent-chat（Issue #49 AC4、AC5）：每則問答屬於一個對話（FR4.1、FR8）。
 * 本模組與 src/securityAgent/ 各自獨立，不互相匯入（NFR5）。
 */
import type { IsoDate, Priority, Severity, SourceCode, VulnStatus } from "../contracts/domain";

/** runner 的失敗分類（FR4.7、FR5.2）。 */
export const agentFailureKinds = [
  "runner_missing",
  "runner_failed",
  "invalid_output",
  "timeout",
] as const;
export type AgentFailureKind = (typeof agentFailureKinds)[number];

/** 問答的狀態：分析中、完成、失敗（FR6.2）。 */
export type AgentQuestionStatus = "running" | "done" | "failed";

/** 一則問答紀錄；只存在記憶體，重新啟動後消失（FR6.4）。 */
export interface AgentQuestion {
  id: string;
  /** 所屬對話的編號（261217-agent-chat FR4.1）。 */
  conversationId: string;
  askedAt: Date;
  question: string;
  status: AgentQuestionStatus;
  /** 完成時的回答（純文字）；其他狀態為 null。 */
  answer: string | null;
  /** 失敗時的類別；其他狀態為 null。 */
  failure: AgentFailureKind | null;
}

/**
 * 一個對話（261217-agent-chat FR4.1、FR5.2）：只存在記憶體，重新啟動後消失。
 * questionIds 依送出順序排列。
 */
export interface AgentConversation {
  id: string;
  createdAt: Date;
  /** 最後一次有人在這個對話送出問題的時間；淘汰時用（NFR3）。 */
  lastUsedAt: Date;
  questionIds: string[];
}

/**
 * 快照中的一筆漏洞：只有這 9 個欄位（FR3.2）。
 * 處理人、來源連結、Issue 連結與其他欄位一律不進快照（FR3.3、NFR1）。
 */
export interface VulnSnapshotItem {
  id: number;
  title: string;
  affectedSystem: string;
  severity: Severity | null;
  /** 待分級為 null。 */
  priority: Priority | null;
  status: VulnStatus;
  discoveredOn: IsoDate;
  dueDate: IsoDate | null;
  source: SourceCode;
}

/** 交給代理的資料快照（FR3.2、FR3.4）。 */
export interface VulnSnapshot {
  today: IsoDate;
  /** 資料庫中的總筆數（截斷前）。 */
  total: number;
  /** 超過上限、只放了前幾筆時為 true。 */
  truncated: boolean;
  vulnerabilities: VulnSnapshotItem[];
}
