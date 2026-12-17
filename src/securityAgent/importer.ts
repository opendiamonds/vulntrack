/**
 * 把掃描結果寫進 VulnTrack（FR2.4、FR2.7、FR2.8、FR3.1、FR3.2、AC1.2.1～AC1.2.5、AC2.1.2～AC2.1.4、
 * AC3.3.4）：建立待分級漏洞並留下掃描紀錄。
 * 這裡只定義介面、流程與記憶體實作；Drizzle 實作在 U2（ADR-002）。
 */
import {
  splitByExisting,
  summarizeFindings,
  type SeverityCounts,
  type VulnImportCandidate,
} from "./mapping.js";
import { repoKey } from "./targetUrl.js";
import type { ScanFailure, ScanFailureKind, ScanMethod, ScanStatus, ScanSuccess } from "./types.js";

/** 掃描紀錄：「掃描」頁的歷史列表與詳細內容使用（FR3.1、FR3.2）。 */
export interface ScanRecord {
  scanId: string;
  method: ScanMethod;
  /** 正規化（小寫）的 owner/repo */
  targetRepo: string;
  /** 掃描到的 commit；上傳時為 null */
  commit: string | null;
  startedAt: Date;
  /** 進行中時為 null */
  finishedAt: Date | null;
  status: ScanStatus;
  /** 只存原因類別，不存原始錯誤內容（AC2.1.4） */
  failureKind: ScanFailureKind | null;
  /** AWS 掃描工作編號（拿得到時） */
  awsJobId: string | null;
  codeReviewId: string | null;
  /** 細節取得失敗，仍以摘要匯入（AC3.2.2） */
  detailsFailed: boolean;
  severityCounts: SeverityCounts;
  createdCount: number;
  skippedExistingCount: number;
  skippedMissingIdCount: number;
}

/** 寫入主線漏洞表所需的最小欄位（unit-of-work U1）；U2 依此對應主線 schema。 */
export interface NewVulnFromScan {
  source: VulnImportCandidate["source"];
  status: VulnImportCandidate["status"];
  severity: VulnImportCandidate["severity"];
  exposure: VulnImportCandidate["exposed"];
  exploit: VulnImportCandidate["exploitAvailable"];
  title: string;
  /** 純文字，可空 */
  description: string | null;
  affectedSystem: string;
  /** YYYY-MM-DD */
  discoveredOn: string;
  dedupKey: string;
  /** 建立這筆漏洞的掃描（FR2.7） */
  scanId: string;
}

export interface ScanImportStore {
  /** 建立狀態為 running 的紀錄（掃描開始時） */
  createRunning(record: ScanRecord): Promise<void>;
  /** 回傳 keys 中已經存在的去重鍵 */
  findExistingDedupKeys(keys: readonly string[]): Promise<ReadonlySet<string>>;
  /**
   * 單一交易：寫入 toCreate 並把紀錄更新為 record。任一筆寫入失敗就都不寫入漏洞，
   * 紀錄改為 failed（原因 other）。回傳實際存下的紀錄。
   */
  finish(record: ScanRecord, toCreate: readonly NewVulnFromScan[]): Promise<ScanRecord>;
  /** 平台啟動時：把 running 的紀錄改為 failed／interrupted，回傳筆數（AC3.3.4） */
  markInterrupted(now: Date): Promise<number>;
  /** 新到舊；開始時間相同時依 scanId 排序（AC2.1.2） */
  list(): Promise<ScanRecord[]>;
}

export function emptySeverityCounts(): SeverityCounts {
  return { Critical: 0, High: 0, Medium: 0, Low: 0, unrated: 0 };
}

/** 掃描開始時的進行中紀錄。 */
export function runningRecord(params: {
  scanId: string;
  method: ScanMethod;
  targetRepo: string;
  startedAt: Date;
  codeReviewId?: string | null;
}): ScanRecord {
  return {
    scanId: params.scanId,
    method: params.method,
    targetRepo: params.targetRepo,
    commit: null,
    startedAt: params.startedAt,
    finishedAt: null,
    status: "running",
    failureKind: null,
    awsJobId: null,
    codeReviewId: params.codeReviewId ?? null,
    detailsFailed: false,
    severityCounts: emptySeverityCounts(),
    createdCount: 0,
    skippedExistingCount: 0,
    skippedMissingIdCount: 0,
  };
}

function toNewVuln(c: VulnImportCandidate, scanId: string): NewVulnFromScan {
  return {
    source: c.source,
    status: c.status,
    severity: c.severity,
    exposure: c.exposed,
    exploit: c.exploitAvailable,
    title: c.title,
    description: c.description,
    affectedSystem: c.affectedSystem,
    discoveredOn: c.discoveredOn,
    dedupKey: c.dedupKey,
    scanId,
  };
}

/** 成功取得 finding 後要匯入的內容（自動掃描與上傳報告共用）。 */
export interface CompletedImport {
  scanId: string;
  method: ScanMethod;
  /** 紀錄上的目標：owner/repo，或上傳報告時選的系統名稱 */
  targetRepo: string;
  commit: string | null;
  startedAt: Date;
  finishedAt: Date;
  awsJobId: string | null;
  codeReviewId: string | null;
  candidates: readonly VulnImportCandidate[];
  skippedMissingIdCount: number;
  detailsFailed: boolean;
}

/** 依去重鍵略過已存在的 finding，計數後在單一交易中寫入。 */
export async function importCompleted(
  input: CompletedImport,
  store: ScanImportStore,
): Promise<ScanRecord> {
  const { candidates, skippedMissingIdCount, detailsFailed, ...base } = input;
  const existing = await store.findExistingDedupKeys(candidates.map((c) => c.dedupKey));
  const { toCreate, existing: skipped } = splitByExisting(candidates, existing);
  const record: ScanRecord = {
    ...base,
    status: "completed",
    failureKind: null,
    detailsFailed,
    severityCounts: summarizeFindings(candidates),
    createdCount: toCreate.length,
    skippedExistingCount: skipped.length,
    skippedMissingIdCount,
  };
  return store.finish(
    record,
    toCreate.map((c) => toNewVuln(c, input.scanId)),
  );
}

/**
 * 寫入掃描結果。失敗或逾時的掃描只更新紀錄，不寫入任何漏洞；
 * 成功時依去重鍵略過已存在的 finding，計數後在單一交易中寫入。
 */
export async function importScanResult(
  result: ScanSuccess | ScanFailure,
  store: ScanImportStore,
): Promise<ScanRecord> {
  const base = {
    scanId: result.scanId,
    method: result.method,
    targetRepo: repoKey(result.target),
    commit: result.commit,
    startedAt: result.startedAt,
    finishedAt: result.finishedAt,
    awsJobId: result.awsJobId,
    codeReviewId: result.codeReviewId,
  };
  if (result.status !== "completed") {
    const record: ScanRecord = {
      ...base,
      status: result.status,
      failureKind: result.failure,
      detailsFailed: false,
      severityCounts: emptySeverityCounts(),
      createdCount: 0,
      skippedExistingCount: 0,
      skippedMissingIdCount: 0,
    };
    return store.finish(record, []);
  }
  return importCompleted(
    {
      ...base,
      candidates: result.candidates,
      skippedMissingIdCount: result.skippedMissingIdCount,
      detailsFailed: result.detailsFailed,
    },
    store,
  );
}

export interface InMemoryScanImportStoreOptions {
  /** 只供測試：寫入第 n 筆漏洞（從 1 起算）時失敗，用來驗證全有或全無（AC1.2.4） */
  failOnVulnWrite?: number;
}

/** 測試與尚未接資料庫時使用的記憶體實作。 */
export class InMemoryScanImportStore implements ScanImportStore {
  readonly vulns: NewVulnFromScan[] = [];
  private readonly records = new Map<string, ScanRecord>();

  constructor(private readonly opts: InMemoryScanImportStoreOptions = {}) {}

  createRunning(record: ScanRecord): Promise<void> {
    if (this.records.has(record.scanId)) {
      return Promise.reject(new Error("duplicate scan id"));
    }
    this.records.set(record.scanId, { ...record });
    return Promise.resolve();
  }

  findExistingDedupKeys(keys: readonly string[]): Promise<ReadonlySet<string>> {
    const all = new Set(this.vulns.map((v) => v.dedupKey));
    return Promise.resolve(new Set(keys.filter((k) => all.has(k))));
  }

  finish(record: ScanRecord, toCreate: readonly NewVulnFromScan[]): Promise<ScanRecord> {
    // 模擬交易：先寫到暫存，全部成功才提交
    const pending: NewVulnFromScan[] = [];
    let writeFailed = false;
    for (const [i, vuln] of toCreate.entries()) {
      if (this.opts.failOnVulnWrite === i + 1) {
        writeFailed = true;
        break;
      }
      pending.push({ ...vuln });
    }
    const saved: ScanRecord = writeFailed
      ? { ...record, status: "failed", failureKind: "other", createdCount: 0 }
      : { ...record };
    if (!writeFailed) this.vulns.push(...pending);
    this.records.set(saved.scanId, saved);
    return Promise.resolve({ ...saved });
  }

  markInterrupted(now: Date): Promise<number> {
    let count = 0;
    for (const [id, r] of this.records) {
      if (r.status !== "running") continue;
      this.records.set(id, { ...r, status: "failed", failureKind: "interrupted", finishedAt: now });
      count += 1;
    }
    return Promise.resolve(count);
  }

  list(): Promise<ScanRecord[]> {
    const all = [...this.records.values()].map((r) => ({ ...r }));
    all.sort(
      (a, b) =>
        b.startedAt.getTime() - a.startedAt.getTime() ||
        (a.scanId < b.scanId ? -1 : a.scanId > b.scanId ? 1 : 0),
    );
    return Promise.resolve(all);
  }
}
