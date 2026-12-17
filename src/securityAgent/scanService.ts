/**
 * 自動掃描（FR1、US3.1～US3.3）與上傳報告（FR4、US1.1）的流程協調（ADR-003）。
 * 自動掃描先建立「進行中」紀錄並立即回應，在背景 clone → 審查 → 解析 → 匯入，結束時一定清理工作目錄。
 * 同一時間只跑一個；固定 60 分鐘逾時（可注入）；失敗只留原因類別，不拋到 HTTP 層。
 * log 只記掃描編號、目標 repo、狀態與原因類別（NFR5）。
 */
import { randomUUID } from "node:crypto";
import type { CodeReviewRegistry } from "./codeReviewRegistry.js";
import {
  importCompleted,
  importScanResult,
  runningRecord,
  type ScanImportStore,
  type ScanRecord,
} from "./importer.js";
import { systemImportTarget, toCandidates, toCandidatesFor } from "./mapping.js";
import {
  ScanStepError,
  type RepoCloner,
  type RunnerOutput,
  type RunnerReport,
  type ScanRunner,
  type ScanWorkspace,
  type WorkspaceError,
  type WorkspaceRemoveResult,
} from "./ports.js";
import {
  CODE_REVIEW_ID_PATTERN,
  CODE_REVIEW_JOB_ID_PATTERN,
  parseReport,
  reportErrorMessage,
  type ReportError,
} from "./report.js";
import {
  parseTargetUrl,
  repoKey,
  targetUrlErrorMessage,
  type TargetRepo,
  type TargetUrlError,
} from "./targetUrl.js";
import type { ScanFailure, ScanFailureKind, ScanStatus, ScanSuccess } from "./types.js";

export const SCAN_TIMEOUT_MS = 60 * 60 * 1000;
/** 逾時中止後，等 runner 回報已知編號的最長時間 */
export const ABORT_GRACE_MS = 10 * 1000;

/** 啟用自動掃描必須有的設定（FR1.2、AC3.1.1）。 */
export type ScanSettingName = "SECURITY_AGENT_SPACE_ID" | "SECURITY_AGENT_PLUGIN_DIR";

const REQUIRED_SETTINGS: readonly ScanSettingName[] = [
  "SECURITY_AGENT_SPACE_ID",
  "SECURITY_AGENT_PLUGIN_DIR",
];

/** 從環境變數找出缺少的設定。 */
export function findMissingSettings(
  env: Readonly<Record<string, string | undefined>>,
): ScanSettingName[] {
  return REQUIRED_SETTINGS.filter((name) => !env[name]?.trim());
}

/** log 只允許這四個欄位（NFR5、AC3.3.5）。 */
export interface ScanLogEntry {
  scanId: string;
  targetRepo: string;
  status: ScanStatus;
  reason: ScanFailureKind | WorkspaceError | "registry_failed" | "store_failed" | null;
}

export type StartRejection =
  | { ok: false; reason: "disabled" | "busy" | "store_failed" | TargetUrlError }
  | { ok: false; reason: "not_configured"; missing: ScanSettingName[] };

export type StartScanResult =
  | StartRejection
  | {
      ok: true;
      scanId: string;
      target: TargetRepo;
      /** 背景掃描結束時（成功、失敗、逾時）存下的紀錄；不會 reject */
      done: Promise<ScanRecord>;
    };

export type UploadRejectionReason = TargetUrlError | ReportError | "store_failed";

export type UploadResult =
  { ok: false; reason: UploadRejectionReason } | { ok: true; record: ScanRecord };

/** 上傳到某個系統時，系統名稱的長度上限（與漏洞的受影響系統一致的合理上限）。 */
export const MAX_SYSTEM_NAME_LENGTH = 200;

export type SystemUploadRejectionReason = "invalid_system" | ReportError | "store_failed";

export type SystemUploadResult =
  { ok: false; reason: SystemUploadRejectionReason } | { ok: true; record: ScanRecord };

export type RecoverResult =
  | { ok: true; interrupted: number; removedDirs: number }
  | { ok: false; error: "busy" | "store_failed" | WorkspaceError };

export interface ScanServiceOptions {
  enabled: boolean;
  /** 缺少的設定（見 findMissingSettings）；非空時拒絕開始掃描 */
  missingSettings?: readonly ScanSettingName[];
  allowedOwners: readonly string[];
  /** 目前使用中的 Agent Space；只重用這個 Agent Space 下記錄的 code review */
  agentSpaceId: string;
  cloner: RepoCloner;
  runner: ScanRunner;
  workspace: ScanWorkspace;
  store: ScanImportStore;
  codeReviews: CodeReviewRegistry;
  log?: (entry: ScanLogEntry) => void;
  now?: () => Date;
  timeoutMs?: number;
  abortGraceMs?: number;
  newId?: () => string;
}

export function failureMessage(kind: ScanFailureKind): string {
  switch (kind) {
    case "clone_failed":
      return "clone 失敗：請確認 repo 存在且為公開";
    case "runner_missing":
      return "找不到 Claude Code，請確認已安裝並設定 AWS Security Agent plugin";
    case "setup_missing":
      return "AWS Security Agent 尚未設定（Agent Space 不存在或設定錯誤），請先在 Claude Code 中完成 setup";
    case "scan_failed":
      return "AWS Security Agent 掃描工作失敗；AWS 上前一次掃描可能仍在進行，請稍後再試或改用上傳報告";
    case "runner_failed":
      return "Claude Code 執行審查時回報錯誤";
    case "code_review_missing":
      return "記錄的 AWS code review 已不存在，已清除對應；下次掃描會重新建立";
    case "timeout":
      return "掃描超過 60 分鐘，已中止；AWS 上的掃描可能仍在進行，完成後可以用『上傳報告』匯入結果";
    case "invalid_output":
      return "審查結果的格式不符，無法匯入";
    case "interrupted":
      return "平台重新啟動，掃描已中斷";
    case "other":
      return "發生未預期的錯誤";
  }
}

/** 開始掃描被拒絕時的畫面訊息（AC3.1.1、AC3.1.2、AC3.1.5）。 */
export function startRejectionMessage(
  rejection: StartRejection,
  allowedOwners: readonly string[],
): string {
  switch (rejection.reason) {
    case "disabled":
      return "自動掃描未啟用";
    case "not_configured":
      return `自動掃描缺少設定：${rejection.missing.join("、")}`;
    case "busy":
      return "AWS Security Agent 掃描進行中";
    case "store_failed":
      return "無法建立掃描紀錄，請稍後再試";
    default:
      return targetUrlErrorMessage(rejection.reason, allowedOwners);
  }
}

/** 上傳報告被拒絕時的畫面訊息（AC1.1.4）。 */
export function uploadRejectionMessage(
  reason: UploadRejectionReason,
  allowedOwners: readonly string[],
): string {
  switch (reason) {
    case "invalid_format":
    case "invalid_name":
    case "owner_not_allowed":
      return targetUrlErrorMessage(reason, allowedOwners);
    case "store_failed":
      return "無法寫入掃描結果，請稍後再試";
    default:
      return reportErrorMessage(reason);
  }
}

/** 把 runner／報告帶回的編號併入 into；只接受格式正確、尚未知道的值（不受信任的資料）。 */
function mergeReport(into: RunnerReport, from: RunnerReport): void {
  if (into.codeReviewId === undefined && from.codeReviewId !== undefined) {
    if (CODE_REVIEW_ID_PATTERN.test(from.codeReviewId)) into.codeReviewId = from.codeReviewId;
  }
  if (into.awsJobId === undefined && from.awsJobId !== undefined) {
    if (CODE_REVIEW_JOB_ID_PATTERN.test(from.awsJobId)) into.awsJobId = from.awsJobId;
  }
}

export class ScanService {
  private running = false;
  private readonly now: () => Date;
  private readonly timeoutMs: number;
  private readonly abortGraceMs: number;
  private readonly newId: () => string;
  private readonly log: (entry: ScanLogEntry) => void;

  constructor(private readonly opts: ScanServiceOptions) {
    this.now = opts.now ?? (() => new Date());
    this.timeoutMs = opts.timeoutMs ?? SCAN_TIMEOUT_MS;
    this.abortGraceMs = opts.abortGraceMs ?? ABORT_GRACE_MS;
    this.newId = opts.newId ?? (() => randomUUID());
    this.log = opts.log ?? ((entry) => console.info(JSON.stringify(entry)));
  }

  /** 是否有自動掃描進行中（AC2.1.5）。 */
  isRunning(): boolean {
    return this.running;
  }

  /**
   * 開始自動掃描：檢查啟用與設定 → 驗證 URL → 進行中則拒絕 → 建立進行中紀錄 → 背景執行，立即回傳
   * （AC3.1.1、AC3.1.2、AC3.1.5）。
   */
  async start(targetUrl: string): Promise<StartScanResult> {
    if (!this.opts.enabled) return { ok: false, reason: "disabled" };
    const missing = [...(this.opts.missingSettings ?? [])];
    if (missing.length > 0) return { ok: false, reason: "not_configured", missing };
    const parsed = parseTargetUrl(targetUrl, this.opts.allowedOwners);
    if (!parsed.ok) return { ok: false, reason: parsed.error };
    if (this.running) return { ok: false, reason: "busy" };

    // 在第一個 await 之前上鎖，避免兩個請求同時通過檢查
    this.running = true;
    const target = parsed.target;
    const record = runningRecord({
      scanId: this.newId(),
      method: "auto",
      targetRepo: repoKey(target),
      startedAt: this.now(),
    });
    try {
      await this.opts.store.createRunning(record);
    } catch {
      this.running = false;
      this.log({
        scanId: record.scanId,
        targetRepo: record.targetRepo,
        status: "failed",
        reason: "store_failed",
      });
      return { ok: false, reason: "store_failed" };
    }
    this.log({
      scanId: record.scanId,
      targetRepo: record.targetRepo,
      status: "running",
      reason: null,
    });

    const done = this.execute(record, target)
      .catch((): ScanRecord => {
        // execute 已處理所有預期的錯誤；這裡只防止未預期的錯誤讓 done reject
        const fallback = this.fallbackRecord(record);
        this.log({
          scanId: record.scanId,
          targetRepo: record.targetRepo,
          status: fallback.status,
          reason: "other",
        });
        return fallback;
      })
      .finally(() => {
        this.running = false;
      });
    return { ok: true, scanId: record.scanId, target, done };
  }

  /** 上傳報告：不受啟用開關影響，直接匯入並回傳紀錄（FR4.1、AC1.1.6）。 */
  async upload(targetUrl: string, reportText: string): Promise<UploadResult> {
    const parsed = parseTargetUrl(targetUrl, this.opts.allowedOwners);
    if (!parsed.ok) return { ok: false, reason: parsed.error };
    const report = parseReport(reportText);
    if (!report.ok) return { ok: false, reason: report.error };

    const target = parsed.target;
    const at = this.now();
    const scanId = this.newId();
    const targetRepo = repoKey(target);
    const result: ScanSuccess = {
      status: "completed",
      scanId,
      method: "upload",
      target,
      commit: null,
      startedAt: at,
      finishedAt: at,
      ...toCandidates(report.findings, target, at),
      awsJobId: report.codeReviewJobId ?? null,
      codeReviewId: report.codeReviewId ?? null,
      detailsFailed: report.detailsFailed ?? false,
    };
    const running = runningRecord({ scanId, method: "upload", targetRepo, startedAt: at });
    try {
      await this.opts.store.createRunning(running);
    } catch {
      this.log({ scanId, targetRepo, status: "failed", reason: "store_failed" });
      return { ok: false, reason: "store_failed" };
    }
    try {
      const record = await importScanResult(result, this.opts.store);
      this.log({ scanId, targetRepo, status: record.status, reason: record.failureKind });
      return { ok: true, record };
    } catch {
      // 進行中紀錄已建立：盡力改為失敗，避免卡在「進行中」直到重啟（程式審查 Major 2）
      await this.persistFailure(running);
      this.log({ scanId, targetRepo, status: "failed", reason: "store_failed" });
      return { ok: false, reason: "store_failed" };
    }
  }

  /**
   * 針對使用者選的系統上傳報告：漏洞的受影響系統就是這個名稱，去重鍵以「系統 + findingId」組成。
   * 系統是否在清單中由呼叫端（畫面）檢查；這裡只擋空白與過長的名稱。
   */
  async uploadForSystem(system: string, reportText: string): Promise<SystemUploadResult> {
    const name = system.trim();
    if (name === "" || Array.from(name).length > MAX_SYSTEM_NAME_LENGTH) {
      return { ok: false, reason: "invalid_system" };
    }
    const report = parseReport(reportText);
    if (!report.ok) return { ok: false, reason: report.error };

    const at = this.now();
    const scanId = this.newId();
    const running = runningRecord({ scanId, method: "upload", targetRepo: name, startedAt: at });
    try {
      await this.opts.store.createRunning(running);
    } catch {
      this.log({ scanId, targetRepo: name, status: "failed", reason: "store_failed" });
      return { ok: false, reason: "store_failed" };
    }
    try {
      const record = await importCompleted(
        {
          scanId,
          method: "upload",
          targetRepo: name,
          commit: null,
          startedAt: at,
          finishedAt: at,
          awsJobId: report.codeReviewJobId ?? null,
          codeReviewId: report.codeReviewId ?? null,
          ...toCandidatesFor(report.findings, systemImportTarget(name), at),
          detailsFailed: report.detailsFailed ?? false,
        },
        this.opts.store,
      );
      this.log({ scanId, targetRepo: name, status: record.status, reason: record.failureKind });
      return { ok: true, record };
    } catch {
      await this.persistFailure(running);
      this.log({ scanId, targetRepo: name, status: "failed", reason: "store_failed" });
      return { ok: false, reason: "store_failed" };
    }
  }

  /**
   * 平台啟動時呼叫：把殘留的進行中紀錄改為失敗（平台重新啟動），並清除 data/scans/ 下的殘留目錄
   * （AC3.3.4、A3）。
   */
  async recover(): Promise<RecoverResult> {
    if (this.running) return { ok: false, error: "busy" };
    let interrupted: number;
    try {
      interrupted = await this.opts.store.markInterrupted(this.now());
    } catch {
      return { ok: false, error: "store_failed" };
    }
    const cleaned = await this.opts.workspace
      .removeAll()
      .catch(() => ({ ok: false, error: "cleanup_failed" }) as const);
    if (!cleaned.ok) return { ok: false, error: cleaned.error };
    return { ok: true, interrupted, removedDirs: cleaned.removed };
  }

  private async execute(record: ScanRecord, target: TargetRepo): Promise<ScanRecord> {
    const { scanId, startedAt, targetRepo } = record;
    const controller = new AbortController();
    const { signal } = controller;
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);

    let dir: string | null = null;
    let commit: string | null = null;
    let knownCodeReviewId: string | null = null;
    let runP: Promise<RunnerOutput> | null = null;
    const reported: RunnerReport = {};

    const fail = (failure: ScanFailureKind): ScanFailure => ({
      status: failure === "timeout" ? "timed_out" : "failed",
      scanId,
      method: "auto",
      target,
      commit,
      startedAt,
      finishedAt: this.now(),
      failure,
      awsJobId: reported.awsJobId ?? null,
      codeReviewId: reported.codeReviewId ?? knownCodeReviewId,
    });

    let result: ScanSuccess | ScanFailure;
    try {
      knownCodeReviewId = await this.lookupCodeReview(record);
      dir = await this.opts.workspace.create(scanId);
      ({ commit } = await withAbort(this.opts.cloner.clone(target, dir, signal), signal));
      runP = this.opts.runner.run(dir, knownCodeReviewId, signal);
      const output = await withAbort(runP, signal);
      mergeReport(reported, output);
      const report = parseReport(output.reportText);
      if (!report.ok) {
        result = fail("invalid_output");
      } else {
        mergeReport(reported, {
          codeReviewId: report.codeReviewId,
          awsJobId: report.codeReviewJobId,
        });
        result = {
          status: "completed",
          scanId,
          method: "auto",
          target,
          commit,
          startedAt,
          finishedAt: this.now(),
          ...toCandidates(report.findings, target, startedAt),
          awsJobId: reported.awsJobId ?? null,
          codeReviewId: reported.codeReviewId ?? knownCodeReviewId,
          detailsFailed: report.detailsFailed ?? false,
        };
      }
    } catch (err) {
      if (timedOut) {
        // 本機 Claude Code 已中止；等 runner 回報已知的編號（AC3.2.5、AC3.3.2）
        if (runP) mergeReport(reported, await settleReport(runP, this.abortGraceMs));
        result = fail("timeout");
      } else if (err instanceof ScanStepError) {
        mergeReport(reported, err.reported);
        result = fail(err.kind);
      } else {
        result = fail("other");
      }
    } finally {
      clearTimeout(timer);
    }

    await this.updateCodeReview(record, result, reported);

    let saved: ScanRecord;
    try {
      saved = await importScanResult(result, this.opts.store);
    } catch {
      saved = await this.persistFailure(record);
      this.log({ scanId, targetRepo, status: saved.status, reason: "store_failed" });
    } finally {
      if (dir !== null) await this.cleanup(record, dir, result.status);
    }
    this.log({ scanId, targetRepo, status: saved.status, reason: saved.failureKind });
    return saved;
  }

  /** 查詢目前 Agent Space 下記錄的 code review 編號；查詢失敗時當成沒有，照常掃描。 */
  private async lookupCodeReview(record: ScanRecord): Promise<string | null> {
    try {
      const mapping = await this.opts.codeReviews.get(record.targetRepo);
      if (mapping && mapping.agentSpaceId === this.opts.agentSpaceId) return mapping.codeReviewId;
      return null;
    } catch {
      this.log({
        scanId: record.scanId,
        targetRepo: record.targetRepo,
        status: "running",
        reason: "registry_failed",
      });
      return null;
    }
  }

  /**
   * code review 不存在時清除對應（AC3.2.6）；否則只要回報了編號就記下，成功、失敗、逾時都算（AC3.2.5）。
   * 對應表寫入失敗不影響這次掃描的結果，只記 log。
   */
  private async updateCodeReview(
    record: ScanRecord,
    result: ScanSuccess | ScanFailure,
    reported: RunnerReport,
  ): Promise<void> {
    try {
      if (result.status !== "completed" && result.failure === "code_review_missing") {
        await this.opts.codeReviews.remove(record.targetRepo);
      } else if (reported.codeReviewId !== undefined) {
        const set = await this.opts.codeReviews.set(record.targetRepo, reported.codeReviewId);
        if (!set.ok) {
          this.log({
            scanId: record.scanId,
            targetRepo: record.targetRepo,
            status: result.status,
            reason: "registry_failed",
          });
        }
      }
    } catch {
      this.log({
        scanId: record.scanId,
        targetRepo: record.targetRepo,
        status: result.status,
        reason: "registry_failed",
      });
    }
  }

  /** 清理工作目錄；拒絕刪除或刪除失敗時只記原因類別（AC3.3.3）。 */
  private async cleanup(record: ScanRecord, dir: string, status: ScanStatus): Promise<void> {
    const removed = await this.opts.workspace
      .remove(dir)
      .catch((): WorkspaceRemoveResult => ({ ok: false, error: "cleanup_failed" }));
    if (!removed.ok) {
      this.log({
        scanId: record.scanId,
        targetRepo: record.targetRepo,
        status,
        reason: removed.error,
      });
    }
  }

  /**
   * 匯入寫入失敗後，盡力把進行中紀錄改為失敗（不寫入任何漏洞）；再失敗時只記 log，
   * 殘留的進行中紀錄由下次啟動的 recover() 收尾（AC3.3.4）。回傳給呼叫端的失敗紀錄。
   */
  private async persistFailure(record: ScanRecord): Promise<ScanRecord> {
    const failed = this.fallbackRecord(record);
    try {
      return await this.opts.store.finish(failed, []);
    } catch {
      this.log({
        scanId: record.scanId,
        targetRepo: record.targetRepo,
        status: "running",
        reason: "store_failed",
      });
      return failed;
    }
  }

  /** 紀錄無法寫入時回傳給呼叫端的失敗紀錄（不含原始錯誤內容）。 */
  private fallbackRecord(record: ScanRecord): ScanRecord {
    return { ...record, status: "failed", failureKind: "other", finishedAt: this.now() };
  }
}

/** 依賴沒有自行處理 abort 時，逾時也要能結束等待。 */
function withAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new Error("aborted"));
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new Error("aborted"));
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (v) => {
        signal.removeEventListener("abort", onAbort);
        resolve(v);
      },
      (e: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(e);
      },
    );
  });
}

/** 等 runner 在 graceMs 內結束，取出它回報的編號；逾時或沒有回報時為空。 */
function settleReport(runP: Promise<RunnerOutput>, graceMs: number): Promise<RunnerReport> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve({}), graceMs);
    runP.then(
      (output) => {
        clearTimeout(timer);
        resolve(output);
      },
      (err: unknown) => {
        clearTimeout(timer);
        resolve(err instanceof ScanStepError ? err.reported : {});
      },
    );
  });
}
