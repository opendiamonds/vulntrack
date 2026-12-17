/**
 * C7 VulnRegistry：唯一讀寫漏洞資料表的元件（ADR-002）。
 * U1 提供 create、list、isEmpty、existsBySourceKey；U3 新增 getById（FR1.3、AC6.3.1、AC6.3.2）；
 * update 由 261217-dev2-vuln-forms（Issue #12，主線 U7）新增（US6.2、US2.3、FR6.1、FR6.2）；
 * 其他操作由後續 Unit 新增。
 */
import type {
  IsoDate,
  Priority,
  Severity,
  SourceCode,
  StatusChange,
  TriState,
  Vulnerability,
  VulnStatus,
} from "./domain";
import type { Result, StatusWorkflowReason, ValidationReason, VulnRegistryReason } from "./result";

/**
 * 新增漏洞的輸入。只給分級欄位，不給 priority、dueDate（BR2.2）。
 * U1 接受任何 SourceCode 與 TriState（骨架同步要寫 dependabot＋unknown）；
 * 表單只允許的值由 U7 的表單驗證限制，不放在登錄層。
 */
export interface NewVulnerabilityInput {
  title: string;
  affectedSystem: string;
  severity: Severity | null;
  exposure: TriState;
  exploitAvailable: TriState;
  discoveredOn: IsoDate;
  assignee?: string | null;
  source: SourceCode;
  sourceUrl?: string | null;
  sourceKey?: string | null;
  /** 只有種子資料（origin = "seed"）可以指定 in_progress（BR3.2）。 */
  initialStatus?: VulnStatus;
}

/** 呼叫端的種類；只有 seed 可以指定初始狀態 in_progress（BR3.2）。 */
export type CreateOrigin = "user" | "sync" | "seed";

/** 列表條件（C7 ListFilters 的 U1 版本）。U1 一律列出全部，篩選由 U4 實作。 */
export interface ListFilters {
  priority?: Priority | "untriaged";
  status?: VulnStatus;
  source?: SourceCode;
  untriaged: boolean;
}

export interface VulnList {
  items: Vulnerability[];
  total: number;
}

export type CreateVulnerabilityReason = VulnRegistryReason | ValidationReason;

/**
 * 一個受影響系統的未關閉漏洞優先級分布（261217-systems-summary FR2、FR6）。
 * total = p1 + p2 + p3 + p4 + untriaged（FR2.4）。
 */
export interface SystemSummary {
  affectedSystem: string;
  p1: number;
  p2: number;
  p3: number;
  p4: number;
  /** priority 為 null 的未關閉漏洞數（FR2.3）。 */
  untriaged: number;
  total: number;
}

/**
 * 詳細頁需要的一筆漏洞與它的狀態變更紀錄（C7，U3）。
 * U3 版本 changes 一律為空陣列；U6 建立 status_changes 表後改成讀表（由新到舊）。
 */
export interface VulnDetail {
  vuln: Vulnerability;
  changes: StatusChange[];
}

/**
 * 編輯漏洞的輸入（C7 update，Issue #12）：新增欄位去掉來源、來源連結、sourceKey 與初始狀態（FR2.4）。
 * severity 為 null 只在原本就是 null 時允許（FR3.3）。
 */
export interface EditVulnInput {
  title: string;
  affectedSystem: string;
  severity: Severity | null;
  exposure: TriState;
  exploitAvailable: TriState;
  discoveredOn: IsoDate;
  assignee: string | null;
}

/** update 的失敗原因；不含 TriageReason（computeDueDate 失敗視為程式錯誤，C7 步驟 4）。 */
export type UpdateVulnerabilityReason =
  VulnRegistryReason | StatusWorkflowReason | ValidationReason;

export interface VulnRegistry {
  create(
    input: NewVulnerabilityInput,
    today: IsoDate,
    origin?: CreateOrigin,
  ): Result<Vulnerability, CreateVulnerabilityReason>;
  /** 依 priority P1→P4（待分級最後）、dueDate、id 排序（BR3.4）。U1 不分頁。 */
  list(filters: ListFilters, page: number, today: IsoDate): VulnList;
  isEmpty(): boolean;
  existsBySourceKey(source: SourceCode, sourceKey: string): boolean;
  /**
   * 依受影響系統彙總未關閉漏洞（261217-systems-summary FR2、FR3、FR6）。
   * 只有已關閉或接受風險漏洞的系統不出現；依 P1→P4→待分級由多到少、再依名稱碼位排序。
   */
  summarizeOpenBySystem(): SystemSummary[];
  /** 依主鍵取一筆；找不到回 not_found（C7、NFR10.4）。只讀，不需要「今天」。 */
  getById(id: number): Result<VulnDetail, "not_found">;
  /**
   * 編輯一筆漏洞並重算優先級與期限（C7 的 8 個步驟，FR6.1、FR6.2）。
   * 拒絕時不寫入；不改狀態、來源、sourceKey、Issue 欄位，不寫 StatusChange。
   */
  update(
    id: number,
    input: EditVulnInput,
    today: IsoDate,
  ): Result<Vulnerability, UpdateVulnerabilityReason>;
}
