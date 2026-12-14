/**
 * 把掃描結果寫進 VulnTrack（FR4.9、FR4.11）：建立待分級漏洞並留下掃描紀錄。
 * 資料庫實作（Drizzle）在骨架完成後接上；這裡只定義介面與流程，測試用記憶體實作。
 */
import { splitByExisting, type VulnImportCandidate } from "./mapping.js";
import type { ScanFailure, ScanFailureKind, ScanSuccess } from "./scanService.js";

/** 掃描紀錄：掃描頁（S7）的歷史列表使用。 */
export interface ScanRecord {
  scanId: string;
  method: "auto" | "upload";
  /** owner/repo */
  target: string;
  commit: string | null;
  startedAt: Date;
  finishedAt: Date;
  status: "completed" | "failed";
  failure: ScanFailureKind | null;
  /** 這次報告中有效的 finding 數 */
  findingCount: number;
  /** 新建立的漏洞數 */
  createdCount: number;
  /** 已存在而略過的數量 */
  skippedCount: number;
}

export interface ScanImportStore {
  /** 回傳 keys 中已經存在的去重鍵 */
  findExistingDedupKeys(keys: readonly string[]): Promise<ReadonlySet<string>>;
  /** 在同一個交易中建立漏洞並寫入掃描紀錄；任一失敗就全部不寫入 */
  saveScan(record: ScanRecord, toCreate: readonly VulnImportCandidate[]): Promise<void>;
}

/** 寫入掃描結果。失敗的掃描只留紀錄，不寫入任何漏洞（AC1.6.4）。 */
export async function importScanResult(
  result: ScanSuccess | ScanFailure,
  store: ScanImportStore,
): Promise<ScanRecord> {
  const base = {
    scanId: result.scanId,
    method: result.method,
    target: `${result.target.owner}/${result.target.repo}`,
    startedAt: result.startedAt,
    finishedAt: result.finishedAt,
  };
  if (result.status === "failed") {
    const record: ScanRecord = {
      ...base,
      commit: null,
      status: "failed",
      failure: result.failure,
      findingCount: 0,
      createdCount: 0,
      skippedCount: 0,
    };
    await store.saveScan(record, []);
    return record;
  }
  const existing = await store.findExistingDedupKeys(result.candidates.map((c) => c.dedupKey));
  const { toCreate, existing: skipped } = splitByExisting(result.candidates, existing);
  const record: ScanRecord = {
    ...base,
    commit: result.commit,
    status: "completed",
    failure: null,
    findingCount: result.candidates.length,
    createdCount: toCreate.length,
    skippedCount: skipped.length,
  };
  await store.saveScan(record, toCreate);
  return record;
}

/** 測試與尚未接資料庫時使用的記憶體實作。 */
export class InMemoryScanImportStore implements ScanImportStore {
  readonly records: ScanRecord[] = [];
  readonly vulns: VulnImportCandidate[] = [];

  findExistingDedupKeys(keys: readonly string[]): Promise<ReadonlySet<string>> {
    const all = new Set(this.vulns.map((v) => v.dedupKey));
    return Promise.resolve(new Set(keys.filter((k) => all.has(k))));
  }

  saveScan(record: ScanRecord, toCreate: readonly VulnImportCandidate[]): Promise<void> {
    this.records.push(record);
    this.vulns.push(...toCreate);
    return Promise.resolve();
  }
}
