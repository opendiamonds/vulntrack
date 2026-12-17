/**
 * ScanImportStore 的 Drizzle 實作（U2 u2-scan-web：AC1.2.4、AC3.3.4、FR2.7、FR3.1、FR3.2）。
 * 漏洞一律透過 VulnRegistry 寫入與查詢（ADR-002：它是唯一讀寫漏洞表的元件）；
 * 這裡只直接讀寫 scans 與 scan_vulnerabilities。
 * better-sqlite3 是同步的：finish() 在同一個交易裡寫入全部漏洞、對應列與紀錄，任一步失敗就全部回復。
 */
import { asc, desc, eq } from "drizzle-orm";
import type { AppDatabase } from "../../contracts/app";
import type { Clock } from "../../contracts/settings";
import type { Severity as VulnSeverity, Vulnerability } from "../../contracts/domain";
import type { VulnRegistry } from "../../contracts/registry";
import { compareDates } from "../../dates";
import type { NewVulnFromScan, ScanImportStore, ScanRecord } from "../importer";
import type { Severity as ReportSeverity } from "../mapping";
import { scans, scanVulnerabilities, type ScanRow } from "./schema";

/** 掃描建立的一筆漏洞，加上報告帶來的說明。 */
export interface ScanCreatedVuln {
  vuln: Vulnerability;
  description: string | null;
}

/** 「掃描」頁需要的查詢。 */
export interface ScanQueries {
  /** 新到舊；開始時間相同時依 scanId 排序（AC2.1.2） */
  list(): Promise<ScanRecord[]>;
  get(scanId: string): ScanRecord | undefined;
  /** 這次掃描建立的漏洞，依漏洞 id 排序 */
  createdVulnerabilities(scanId: string): ScanCreatedVuln[];
}

const severityMap: Readonly<Record<ReportSeverity, VulnSeverity>> = {
  Critical: "critical",
  High: "high",
  Medium: "medium",
  Low: "low",
};

/** 寫入漏洞失敗時丟出，讓交易回復；訊息只有原因代碼，不含報告內容。 */
class VulnWriteError extends Error {
  override readonly name = "VulnWriteError";
}

function toRow(record: ScanRecord): typeof scans.$inferInsert {
  return {
    scanId: record.scanId,
    method: record.method,
    targetRepo: record.targetRepo,
    commitSha: record.commit,
    startedAt: record.startedAt.toISOString(),
    finishedAt: record.finishedAt?.toISOString() ?? null,
    status: record.status,
    failureKind: record.failureKind,
    awsJobId: record.awsJobId,
    codeReviewId: record.codeReviewId,
    detailsFailed: record.detailsFailed,
    criticalCount: record.severityCounts.Critical,
    highCount: record.severityCounts.High,
    mediumCount: record.severityCounts.Medium,
    lowCount: record.severityCounts.Low,
    unratedCount: record.severityCounts.unrated,
    createdCount: record.createdCount,
    skippedExistingCount: record.skippedExistingCount,
    skippedMissingIdCount: record.skippedMissingIdCount,
  };
}

function fromRow(row: ScanRow): ScanRecord {
  return {
    scanId: row.scanId,
    method: row.method,
    targetRepo: row.targetRepo,
    commit: row.commitSha,
    startedAt: new Date(row.startedAt),
    finishedAt: row.finishedAt === null ? null : new Date(row.finishedAt),
    status: row.status,
    failureKind: row.failureKind,
    awsJobId: row.awsJobId,
    codeReviewId: row.codeReviewId,
    detailsFailed: row.detailsFailed,
    severityCounts: {
      Critical: row.criticalCount,
      High: row.highCount,
      Medium: row.mediumCount,
      Low: row.lowCount,
      unrated: row.unratedCount,
    },
    createdCount: row.createdCount,
    skippedExistingCount: row.skippedExistingCount,
    skippedMissingIdCount: row.skippedMissingIdCount,
  };
}

export interface DrizzleScanStoreOptions {
  db: AppDatabase;
  registry: VulnRegistry;
  clock: Clock;
}

export class DrizzleScanStore implements ScanImportStore, ScanQueries {
  private readonly db: AppDatabase;
  private readonly registry: VulnRegistry;
  private readonly clock: Clock;

  constructor({ db, registry, clock }: DrizzleScanStoreOptions) {
    this.db = db;
    this.registry = registry;
    this.clock = clock;
  }

  createRunning(record: ScanRecord): Promise<void> {
    this.db.insert(scans).values(toRow(record)).run();
    return Promise.resolve();
  }

  findExistingDedupKeys(keys: readonly string[]): Promise<ReadonlySet<string>> {
    const existing = keys.filter((key) =>
      this.registry.existsBySourceKey("aws_security_agent", key),
    );
    return Promise.resolve(new Set(existing));
  }

  finish(record: ScanRecord, toCreate: readonly NewVulnFromScan[]): Promise<ScanRecord> {
    const today = this.clock.today();
    try {
      this.db.transaction((tx) => {
        for (const vuln of toCreate) {
          // 報告的日期可能比本機今天晚（時區）；發現日不能晚於今天（BR3.1）。
          const discoveredOn =
            compareDates(vuln.discoveredOn, today) > 0 ? today : vuln.discoveredOn;
          const created = this.registry.create(
            {
              title: vuln.title,
              affectedSystem: vuln.affectedSystem,
              severity: vuln.severity === null ? null : severityMap[vuln.severity],
              exposure: vuln.exposure,
              exploitAvailable: vuln.exploit,
              discoveredOn,
              source: "aws_security_agent",
              sourceKey: vuln.dedupKey,
            },
            today,
            "sync",
          );
          if (!created.ok) throw new VulnWriteError(created.reason);
          tx.insert(scanVulnerabilities)
            .values({
              scanId: vuln.scanId,
              vulnerabilityId: created.value.id,
              description: vuln.description,
            })
            .run();
        }
        tx.update(scans).set(toRow(record)).where(eq(scans.scanId, record.scanId)).run();
      });
      return Promise.resolve({ ...record });
    } catch {
      // 漏洞全部不寫入；紀錄改為失敗（原因 other），不留在「進行中」（AC1.2.4）。
      const failed: ScanRecord = {
        ...record,
        status: "failed",
        failureKind: "other",
        createdCount: 0,
      };
      this.db.update(scans).set(toRow(failed)).where(eq(scans.scanId, record.scanId)).run();
      return Promise.resolve(failed);
    }
  }

  markInterrupted(now: Date): Promise<number> {
    const result = this.db
      .update(scans)
      .set({ status: "failed", failureKind: "interrupted", finishedAt: now.toISOString() })
      .where(eq(scans.status, "running"))
      .run();
    return Promise.resolve(result.changes);
  }

  list(): Promise<ScanRecord[]> {
    const rows = this.db
      .select()
      .from(scans)
      .orderBy(desc(scans.startedAt), asc(scans.scanId))
      .all();
    return Promise.resolve(rows.map(fromRow));
  }

  get(scanId: string): ScanRecord | undefined {
    const row = this.db.select().from(scans).where(eq(scans.scanId, scanId)).get();
    return row === undefined ? undefined : fromRow(row);
  }

  createdVulnerabilities(scanId: string): ScanCreatedVuln[] {
    const links = this.db
      .select({
        vulnerabilityId: scanVulnerabilities.vulnerabilityId,
        description: scanVulnerabilities.description,
      })
      .from(scanVulnerabilities)
      .where(eq(scanVulnerabilities.scanId, scanId))
      .orderBy(asc(scanVulnerabilities.vulnerabilityId))
      .all();
    if (links.length === 0) return [];
    // 漏洞內容只經由 VulnRegistry 讀取（ADR-002）；本機資料量小，取全部再依 id 對應。
    const byId = new Map(
      this.registry
        .list({ untriaged: false }, 1, this.clock.today())
        .items.map((vuln) => [vuln.id, vuln]),
    );
    return links.flatMap((link) => {
      const vuln = byId.get(link.vulnerabilityId);
      return vuln === undefined ? [] : [{ vuln, description: link.description }];
    });
  }
}
