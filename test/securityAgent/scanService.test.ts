import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { InMemoryCodeReviewRegistry } from "../../src/securityAgent/codeReviewRegistry.js";
import {
  InMemoryScanImportStore,
  runningRecord,
  type ScanRecord,
} from "../../src/securityAgent/importer.js";
import {
  ScanStepError,
  type RepoCloner,
  type RunnerOutput,
  type ScanRunner,
  type ScanWorkspace,
  type WorkspaceRemoveResult,
} from "../../src/securityAgent/ports.js";
import {
  ScanService,
  failureMessage,
  findMissingSettings,
  startRejectionMessage,
  uploadRejectionMessage,
  type ScanLogEntry,
  type ScanServiceOptions,
} from "../../src/securityAgent/scanService.js";
import { SCAN_FAILURE_KINDS, type ScanFailureKind } from "../../src/securityAgent/types.js";

const fixture = (name: string) =>
  readFileSync(new URL(`../fixtures/security-agent/${name}`, import.meta.url), "utf8");

const URL_OK = "https://github.com/opendiamonds/juice-shop";
const KEY = "opendiamonds/juice-shop";
const SPACE_ID = "as-00000000-0000-4000-8000-0000000000aa";
const CR = "cr-00000000-0000-4000-8000-0000000000bb";
const CJ = "cj-00000000-0000-4000-8000-0000000000dd";
const NOW = new Date(2026, 11, 14, 14, 5, 0);

/** 自動掃描的 plugin 輸出：2 筆 ACTIVE、1 筆非 ACTIVE。 */
const pluginReport = (extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    codeReviewId: CR,
    codeReviewJobId: CJ,
    findingsSummaries: [
      {
        findingId: "f-1",
        name: "SECRET_FINDING_TITLE SQL injection",
        status: "ACTIVE",
        riskLevel: "CRITICAL",
        createdAt: "2026-12-14T06:00:00Z",
        filePath: "routes/search.ts",
        startLine: 10,
        endLine: 14,
        remediation: "改用參數化查詢",
      },
      {
        findingId: "f-2",
        name: "Hardcoded secret",
        status: "ACTIVE",
        riskLevel: "HIGH",
        createdAt: "2026-12-14T06:00:01Z",
      },
      {
        findingId: "f-3",
        name: "Resolved",
        status: "RESOLVED",
        riskLevel: "LOW",
        createdAt: "2026-12-14T06:00:02Z",
      },
    ],
    ...extra,
  });

class FakeWorkspace implements ScanWorkspace {
  created: string[] = [];
  removed: string[] = [];
  removeAllCalls = 0;
  constructor(private readonly removeResult: WorkspaceRemoveResult = { ok: true }) {}
  async create(scanId: string) {
    const dir = `/fake/scans/${scanId}`;
    this.created.push(dir);
    return dir;
  }
  async remove(dir: string) {
    this.removed.push(dir);
    return this.removeResult;
  }
  async removeAll() {
    this.removeAllCalls += 1;
    return { ok: true as const, removed: 2 };
  }
}

class FailingStore extends InMemoryScanImportStore {
  override createRunning(): Promise<void> {
    return Promise.reject(new Error("db locked"));
  }
}

/** 第一次 finish 失敗、之後正常：模擬匯入寫入中途出錯（程式審查 Major 2）。 */
class FirstFinishFailsStore extends InMemoryScanImportStore {
  private failed = false;
  override finish(...args: Parameters<InMemoryScanImportStore["finish"]>) {
    if (!this.failed) {
      this.failed = true;
      return Promise.reject(new Error("disk I/O error"));
    }
    return super.finish(...args);
  }
}

/** 記錄 code review 編號時一律回報格式不符。 */
class RejectingRegistry extends InMemoryCodeReviewRegistry {
  override set(): ReturnType<InMemoryCodeReviewRegistry["set"]> {
    return Promise.resolve({ ok: false, error: "invalid_code_review_id" });
  }
}

const okCloner: RepoCloner = { clone: async () => ({ commit: "abc1234" }) };
const runnerReturning = (reportText: string, extra: Partial<RunnerOutput> = {}): ScanRunner => ({
  run: async () => ({ reportText, ...extra }),
});
const runnerRejecting = (err: unknown): ScanRunner => ({ run: async () => Promise.reject(err) });

/** 一直執行到被中止的 runner；中止時以 onAbort 的結果結束。 */
function hangingRunner(onAbort?: () => unknown) {
  const seen: { signal: AbortSignal | null; codeReviewId: string | null } = {
    signal: null,
    codeReviewId: null,
  };
  const runner: ScanRunner = {
    run: (_dir, codeReviewId, signal) =>
      new Promise<RunnerOutput>((_resolve, reject) => {
        seen.signal = signal;
        seen.codeReviewId = codeReviewId;
        if (onAbort) signal.addEventListener("abort", () => reject(onAbort()), { once: true });
      }),
  };
  return { runner, seen };
}

function setup(overrides: Partial<ScanServiceOptions> = {}) {
  const workspace = overrides.workspace ?? new FakeWorkspace();
  const store =
    (overrides.store as InMemoryScanImportStore | undefined) ?? new InMemoryScanImportStore();
  const codeReviews =
    (overrides.codeReviews as InMemoryCodeReviewRegistry | undefined) ??
    new InMemoryCodeReviewRegistry({ agentSpaceId: SPACE_ID, now: () => NOW });
  const logs: ScanLogEntry[] = [];
  let n = 0;
  const svc = new ScanService({
    enabled: true,
    allowedOwners: ["opendiamonds"],
    agentSpaceId: SPACE_ID,
    cloner: okCloner,
    runner: runnerReturning(pluginReport()),
    now: () => NOW,
    newId: () => `scan-${++n}`,
    timeoutMs: 10_000,
    abortGraceMs: 0,
    log: (e) => logs.push(e),
    ...overrides,
    workspace,
    store,
    codeReviews,
  });
  return { svc, workspace: workspace as FakeWorkspace, store, codeReviews, logs };
}

async function startOk(svc: ScanService, url = URL_OK) {
  const started = await svc.start(url);
  if (!started.ok) throw new Error(`should be accepted: ${started.reason}`);
  return started;
}

describe("failureMessage（FR1.8、NFR6）", () => {
  it.each(SCAN_FAILURE_KINDS)("失敗類別 %s 有固定的繁中訊息", (kind) => {
    const message = failureMessage(kind);
    expect(message.length).toBeGreaterThan(0);
    expect(message).toMatch(/[一-鿿]/);
  });

  it("各失敗類別的訊息互不相同", () => {
    const messages = SCAN_FAILURE_KINDS.map(failureMessage);
    expect(new Set(messages).size).toBe(SCAN_FAILURE_KINDS.length);
  });

  it("新增的類別：code review 不存在與平台重新啟動（AC3.2.6、AC3.3.4）", () => {
    expect(failureMessage("code_review_missing")).toContain("code review");
    expect(failureMessage("interrupted")).toBe("平台重新啟動，掃描已中斷");
  });

  it("逾時訊息提示改用上傳報告（AC3.3.2）", () => {
    expect(failureMessage("timeout")).toContain("可以用『上傳報告』匯入");
  });
});

describe("ScanService.start：啟用、設定與目標檢查（US3.1）", () => {
  it("未啟用時不接受，說明「自動掃描未啟用」", async () => {
    const { svc, store } = setup({ enabled: false });
    const r = await svc.start(URL_OK);
    expect(r).toEqual({ ok: false, reason: "disabled" });
    if (!r.ok) expect(startRejectionMessage(r, ["opendiamonds"])).toBe("自動掃描未啟用");
    expect(await store.list()).toEqual([]);
  });

  it("缺設定時不接受，並指出缺哪一個", async () => {
    const missing = findMissingSettings({ SECURITY_AGENT_SPACE_ID: SPACE_ID });
    expect(missing).toEqual(["SECURITY_AGENT_PLUGIN_DIR"]);
    const { svc } = setup({ missingSettings: missing });
    const r = await svc.start(URL_OK);
    expect(r).toEqual({
      ok: false,
      reason: "not_configured",
      missing: ["SECURITY_AGENT_PLUGIN_DIR"],
    });
    if (!r.ok) {
      expect(startRejectionMessage(r, [])).toBe("自動掃描缺少設定：SECURITY_AGENT_PLUGIN_DIR");
    }
  });

  it("findMissingSettings：空白值也算缺少", () => {
    expect(
      findMissingSettings({ SECURITY_AGENT_SPACE_ID: " ", SECURITY_AGENT_PLUGIN_DIR: undefined }),
    ).toEqual(["SECURITY_AGENT_SPACE_ID", "SECURITY_AGENT_PLUGIN_DIR"]);
  });

  it.each([
    ["https://github.com/someone/else", "owner_not_allowed"],
    ["https://github.com/opendiamonds/-evil", "invalid_name"],
    ["not a url", "invalid_format"],
  ] as const)(
    "URL %s 被拒絕（%s），不 clone、不啟動 Claude Code（AC3.1.2）",
    async (url, reason) => {
      let cloned = false;
      let ran = false;
      const { svc, workspace, store } = setup({
        cloner: {
          clone: async () => {
            cloned = true;
            return { commit: "x" };
          },
        },
        runner: {
          run: async () => {
            ran = true;
            return { reportText: "" };
          },
        },
      });
      expect(await svc.start(url)).toEqual({ ok: false, reason });
      expect(cloned).toBe(false);
      expect(ran).toBe(false);
      expect(workspace.created).toHaveLength(0);
      expect(await store.list()).toEqual([]);
    },
  );

  it("無法建立進行中紀錄時回報 store_failed，並釋放執行鎖", async () => {
    const { svc } = setup({ store: new FailingStore() });
    expect(await svc.start(URL_OK)).toEqual({ ok: false, reason: "store_failed" });
    expect(svc.isRunning()).toBe(false);
  });
});

describe("ScanService.start：背景執行與匯入（AC3.1.1、AC3.1.3、AC3.1.5、AC2.1.5）", () => {
  it("立即回傳掃描編號，背景執行期間紀錄為進行中", async () => {
    let release: (o: RunnerOutput) => void = () => undefined;
    let markRunning: () => void = () => undefined;
    const runnerStarted = new Promise<void>((r) => (markRunning = r));
    const { svc, store } = setup({
      runner: {
        run: () =>
          new Promise<RunnerOutput>((r) => {
            release = r;
            markRunning();
          }),
      },
    });
    const started = await startOk(svc);
    expect(started.scanId).toBe("scan-1");
    expect(svc.isRunning()).toBe(true);
    await runnerStarted;
    expect(await store.list()).toMatchObject([
      { scanId: "scan-1", status: "running", method: "auto", startedAt: NOW, finishedAt: null },
    ]);
    release({ reportText: pluginReport() });
    await started.done;
    expect(svc.isRunning()).toBe(false);
  });

  it("假 runner 回傳 2 筆 ACTIVE：紀錄完成、方式自動、有 commit，建立 2 筆並連回掃描，工作目錄已刪除", async () => {
    const { svc, store, workspace } = setup();
    const started = await startOk(svc);
    const record = await started.done;
    expect(record).toMatchObject({
      scanId: "scan-1",
      method: "auto",
      targetRepo: KEY,
      commit: "abc1234",
      status: "completed",
      failureKind: null,
      awsJobId: CJ,
      codeReviewId: CR,
      createdCount: 2,
      skippedExistingCount: 0,
      severityCounts: { Critical: 1, High: 1, Medium: 0, Low: 0, unrated: 0 },
      finishedAt: NOW,
    });
    expect(store.vulns.map((v) => v.scanId)).toEqual(["scan-1", "scan-1"]);
    expect(store.vulns[0]?.description).toBe(
      "檔案：routes/search.ts（第 10～14 行）\n修補建議：改用參數化查詢",
    );
    expect(workspace.removed).toEqual(workspace.created);
    expect(workspace.created).toEqual(["/fake/scans/scan-1"]);
  });

  it("細節取得失敗時仍為完成並註明（AC3.2.2）", async () => {
    const { svc } = setup({ runner: runnerReturning(pluginReport({ detailsFailed: true })) });
    const record = await (await startOk(svc)).done;
    expect(record).toMatchObject({ status: "completed", detailsFailed: true, createdCount: 2 });
  });

  it("掃描進行中時不啟動第二個，說明「AWS Security Agent 掃描進行中」", async () => {
    let release: (o: RunnerOutput) => void = () => undefined;
    let markRunning: () => void = () => undefined;
    const runnerStarted = new Promise<void>((r) => (markRunning = r));
    const { svc } = setup({
      runner: {
        run: () =>
          new Promise<RunnerOutput>((r) => {
            release = r;
            markRunning();
          }),
      },
    });
    const first = await startOk(svc);
    const second = await svc.start(URL_OK);
    expect(second).toEqual({ ok: false, reason: "busy" });
    if (!second.ok) {
      expect(startRejectionMessage(second, [])).toBe("AWS Security Agent 掃描進行中");
    }
    await runnerStarted;
    release({ reportText: pluginReport() });
    await first.done;
    expect((await svc.start(URL_OK)).ok).toBe(true);
  });

  it("同時送出兩個請求，只有一個被接受", async () => {
    const { svc } = setup({ runner: hangingRunner().runner, timeoutMs: 5 });
    const [a, b] = await Promise.all([svc.start(URL_OK), svc.start(URL_OK)]);
    expect([a.ok, b.ok].sort()).toEqual([false, true]);
    if (a.ok) await a.done;
    if (b.ok) await b.done;
  });
});

describe("ScanService：code review 重用（US3.2）", () => {
  it("已記錄編號時交給 runner，掃描後不新增對應（AC3.2.4）", async () => {
    const codeReviews = new InMemoryCodeReviewRegistry({ agentSpaceId: SPACE_ID });
    await codeReviews.set(KEY, CR);
    let received: string | null = "unset";
    const { svc } = setup({
      codeReviews,
      runner: {
        run: async (_dir, codeReviewId) => {
          received = codeReviewId;
          return { reportText: pluginReport() };
        },
      },
    });
    const record = await (await startOk(svc)).done;
    expect(received).toBe(CR);
    expect(record.codeReviewId).toBe(CR);
    expect((await codeReviews.get(KEY))?.codeReviewId).toBe(CR);
  });

  it("其他 Agent Space 記錄的編號不重用", async () => {
    const other = new InMemoryCodeReviewRegistry({ agentSpaceId: "as-other", now: () => NOW });
    await other.set(KEY, CR);
    const { runner, seen } = hangingRunner(() => new ScanStepError("runner_failed", "x"));
    const { svc } = setup({ codeReviews: other, runner, timeoutMs: 5 });
    await (
      await startOk(svc)
    ).done;
    expect(seen.codeReviewId).toBeNull();
  });

  it("第一次掃描：plugin 回報的編號在成功後記下", async () => {
    const { svc, codeReviews } = setup();
    await (
      await startOk(svc)
    ).done;
    expect(await codeReviews.get(KEY)).toMatchObject({ codeReviewId: CR, agentSpaceId: SPACE_ID });
  });

  it("第一次掃描回報編號後失敗：仍記下編號（AC3.2.5）", async () => {
    const { svc, codeReviews } = setup({
      runner: runnerRejecting(
        new ScanStepError("scan_failed", "job failed", { codeReviewId: CR, awsJobId: CJ }),
      ),
    });
    const record = await (await startOk(svc)).done;
    expect(record).toMatchObject({
      status: "failed",
      failureKind: "scan_failed",
      codeReviewId: CR,
      awsJobId: CJ,
    });
    expect((await codeReviews.get(KEY))?.codeReviewId).toBe(CR);
  });

  it("第一次掃描回報編號後逾時：仍記下編號，並保留 AWS 掃描工作編號（AC3.2.5、AC3.3.2）", async () => {
    const { runner, seen } = hangingRunner(
      () => new ScanStepError("runner_failed", "aborted", { codeReviewId: CR, awsJobId: CJ }),
    );
    const { svc, codeReviews, store } = setup({ runner, timeoutMs: 5 });
    const record = await (await startOk(svc)).done;
    expect(seen.signal?.aborted).toBe(true);
    expect(record).toMatchObject({
      status: "timed_out",
      failureKind: "timeout",
      awsJobId: CJ,
      codeReviewId: CR,
      createdCount: 0,
    });
    expect(store.vulns).toEqual([]);
    expect((await codeReviews.get(KEY))?.codeReviewId).toBe(CR);
  });

  it("runner 回報格式不符的編號時不記下", async () => {
    const { svc, codeReviews } = setup({
      runner: runnerRejecting(
        new ScanStepError("scan_failed", "x", { codeReviewId: "cr-../../x", awsJobId: "evil" }),
      ),
    });
    const record = await (await startOk(svc)).done;
    expect(record).toMatchObject({ codeReviewId: null, awsJobId: null });
    expect(await codeReviews.get(KEY)).toBeNull();
  });

  it("記下的編號已不存在：該次失敗並清除對應（AC3.2.6）", async () => {
    const codeReviews = new InMemoryCodeReviewRegistry({ agentSpaceId: SPACE_ID });
    await codeReviews.set(KEY, CR);
    const { svc } = setup({
      codeReviews,
      runner: runnerRejecting(new ScanStepError("code_review_missing", "not found")),
    });
    const record = await (await startOk(svc)).done;
    expect(record).toMatchObject({ status: "failed", failureKind: "code_review_missing" });
    expect(await codeReviews.get(KEY)).toBeNull();
  });
});

describe("ScanService：失敗、逾時與清理（US3.3）", () => {
  it.each<[ScanFailureKind, Partial<ScanServiceOptions>]>([
    [
      "clone_failed",
      { cloner: { clone: async () => Promise.reject(new ScanStepError("clone_failed", "x")) } },
    ],
    ["runner_missing", { runner: runnerRejecting(new ScanStepError("runner_missing", "x")) }],
    ["setup_missing", { runner: runnerRejecting(new ScanStepError("setup_missing", "x")) }],
    ["scan_failed", { runner: runnerRejecting(new ScanStepError("scan_failed", "x")) }],
    ["runner_failed", { runner: runnerRejecting(new ScanStepError("runner_failed", "x")) }],
    ["invalid_output", { runner: runnerReturning("審查完成，但這不是 JSON") }],
    ["other", { runner: runnerRejecting(new Error("boom")) }],
  ])("失敗類別 %s：紀錄為失敗、不建立漏洞、工作目錄被刪除（AC3.3.1）", async (kind, overrides) => {
    const { svc, workspace, store } = setup(overrides);
    const record = await (await startOk(svc)).done;
    expect(record).toMatchObject({ status: "failed", failureKind: kind, createdCount: 0 });
    expect(failureMessage(kind)).not.toBe("");
    expect(store.vulns).toEqual([]);
    expect(await store.list()).toEqual([record]);
    expect(workspace.removed).toEqual(workspace.created);
    expect(workspace.created).toHaveLength(1);
    expect(svc.isRunning()).toBe(false);
  });

  it("逾時：中止 runner、紀錄為逾時、0 筆漏洞、工作目錄已刪除（AC3.3.2、AC3.3.3）", async () => {
    const { runner, seen } = hangingRunner();
    const { svc, store, workspace } = setup({ runner, timeoutMs: 5 });
    const record = await (await startOk(svc)).done;
    expect(seen.signal?.aborted).toBe(true);
    expect(record).toMatchObject({
      status: "timed_out",
      failureKind: "timeout",
      awsJobId: null,
      createdCount: 0,
    });
    expect(store.vulns).toEqual([]);
    expect(workspace.removed).toEqual(workspace.created);
  });

  it("clone 期間逾時也會結束，不執行 runner", async () => {
    let ran = false;
    const { svc } = setup({
      cloner: { clone: () => new Promise(() => undefined) },
      runner: {
        run: async () => {
          ran = true;
          return { reportText: "" };
        },
      },
      timeoutMs: 5,
    });
    const record = await (await startOk(svc)).done;
    expect(record.status).toBe("timed_out");
    expect(ran).toBe(false);
  });

  it("工作目錄拒絕刪除時記錄原因類別，掃描結果不變（AC3.3.3）", async () => {
    const workspace = new FakeWorkspace({ ok: false, error: "cleanup_refused" });
    const { svc, logs } = setup({ workspace });
    const record = await (await startOk(svc)).done;
    expect(record.status).toBe("completed");
    expect(logs).toContainEqual({
      scanId: "scan-1",
      targetRepo: KEY,
      status: "completed",
      reason: "cleanup_refused",
    });
  });

  it("log 只含掃描編號、目標 repo、狀態與原因類別，不含 token 或 finding 內容（AC3.3.5）", async () => {
    const { svc, logs } = setup();
    await (
      await startOk(svc)
    ).done;
    const { svc: failing, logs: failLogs } = setup({
      runner: runnerRejecting(new Error("ghp_SECRETTOKEN leaked in stderr")),
    });
    await (
      await startOk(failing)
    ).done;
    const all = [...logs, ...failLogs];
    expect(all.length).toBeGreaterThanOrEqual(4);
    for (const entry of all) {
      expect(Object.keys(entry).sort()).toEqual(["reason", "scanId", "status", "targetRepo"]);
    }
    expect(logs).toEqual([
      { scanId: "scan-1", targetRepo: KEY, status: "running", reason: null },
      { scanId: "scan-1", targetRepo: KEY, status: "completed", reason: null },
    ]);
    const text = JSON.stringify(all);
    expect(text).not.toContain("SECRET_FINDING_TITLE");
    expect(text).not.toContain("ghp_");
    expect(text).not.toContain("參數化");
  });
});

describe("ScanService.recover（AC3.3.4）", () => {
  it("進行中的紀錄改為失敗（平台重新啟動），清除殘留目錄，之後可以再開始掃描", async () => {
    const store = new InMemoryScanImportStore();
    await store.createRunning(
      runningRecord({ scanId: "old-1", method: "auto", targetRepo: KEY, startedAt: NOW }),
    );
    const { svc, workspace } = setup({ store });
    expect(await svc.recover()).toEqual({ ok: true, interrupted: 1, removedDirs: 2 });
    expect(workspace.removeAllCalls).toBe(1);
    const [old] = await store.list();
    expect(old).toMatchObject({ scanId: "old-1", status: "failed", failureKind: "interrupted" });
    expect(failureMessage("interrupted")).toBe("平台重新啟動，掃描已中斷");
    const record = await (await startOk(svc)).done;
    expect(record.status).toBe("completed");
  });

  it("掃描進行中時不執行復原", async () => {
    const { svc } = setup({ runner: hangingRunner().runner, timeoutMs: 5 });
    const started = await startOk(svc);
    expect(await svc.recover()).toEqual({ ok: false, error: "busy" });
    await started.done;
  });
});

describe("ScanService.upload（US1.1）", () => {
  it("自動掃描未啟用時照常匯入：1 筆上傳紀錄與 3 筆漏洞（AC1.1.6）", async () => {
    const { svc, store } = setup({ enabled: false });
    const r = await svc.upload(URL_OK, fixture("list-findings-three.json"));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.record).toMatchObject({
      method: "upload",
      commit: null,
      status: "completed",
      createdCount: 3,
      targetRepo: KEY,
    });
    expect(store.vulns).toHaveLength(3);
    expect(await store.list()).toEqual([r.record]);
  });

  it("URL 或報告不合格時拒絕，不建立任何資料（AC1.1.4）", async () => {
    const { svc, store } = setup();
    expect(await svc.upload("https://github.com/x/y", fixture("list-findings-three.json"))).toEqual(
      { ok: false, reason: "owner_not_allowed" },
    );
    expect(await svc.upload(URL_OK, "not json")).toEqual({ ok: false, reason: "not_json" });
    expect(await svc.upload(URL_OK, '{"x":1}')).toEqual({ ok: false, reason: "invalid_format" });
    expect(await store.list()).toEqual([]);
    expect(uploadRejectionMessage("not_json", [])).toBe(
      "檔案不是有效的 AWS Security Agent 報告（JSON）",
    );
    expect(uploadRejectionMessage("too_large", [])).toBe("檔案超過 1 MB");
    expect(uploadRejectionMessage("owner_not_allowed", ["opendiamonds"])).toBe(
      "只能掃描白名單帳號（opendiamonds）下的 GitHub repo",
    );
  });

  it("寫入失敗時回報 store_failed，不拋出", async () => {
    const { svc } = setup({ store: new FailingStore() });
    expect(await svc.upload(URL_OK, fixture("list-findings-three.json"))).toEqual({
      ok: false,
      reason: "store_failed",
    });
  });

  it("匯入寫入失敗時，上傳紀錄改為失敗，不會卡在進行中", async () => {
    const store = new FirstFinishFailsStore();
    const { svc } = setup({ store });
    expect(await svc.upload(URL_OK, pluginReport())).toEqual({ ok: false, reason: "store_failed" });
    const records = await store.list();
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ method: "upload", status: "failed", failureKind: "other" });
    expect(store.vulns).toHaveLength(0);
  });

  it("上傳後自動掃描同一批 finding 不重複建立（AC1.2.5）", async () => {
    const { svc, store } = setup();
    const up = await svc.upload(URL_OK, pluginReport());
    expect(up.ok && up.record.createdCount).toBe(2);
    const record: ScanRecord = await (await startOk(svc)).done;
    expect(record).toMatchObject({ createdCount: 0, skippedExistingCount: 2 });
    expect(store.vulns).toHaveLength(2);
  });
});

describe("ScanService.uploadForSystem（選擇系統後上傳報告）", () => {
  it("自動掃描未啟用也照常匯入；受影響系統與紀錄目標都是系統名稱", async () => {
    const { svc, store } = setup({ enabled: false });
    const r = await svc.uploadForSystem(" 會員系統 ", fixture("list-findings-three.json"));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.record).toMatchObject({
      method: "upload",
      commit: null,
      status: "completed",
      createdCount: 3,
      targetRepo: "會員系統",
    });
    expect(store.vulns.map((v) => v.affectedSystem)).toEqual(["會員系統", "會員系統", "會員系統"]);
    expect(store.vulns[0]?.dedupKey).toBe(
      "aws-security-agent:system:會員系統:f-00000000-0000-4000-8000-000000000101",
    );
  });

  it("同一系統重傳不重複建立；不同系統各自建立", async () => {
    const { svc, store } = setup();
    await svc.uploadForSystem("會員系統", fixture("list-findings-three.json"));
    const again = await svc.uploadForSystem("會員系統", fixture("list-findings-three.json"));
    expect(again.ok && again.record).toMatchObject({ createdCount: 0, skippedExistingCount: 3 });
    const other = await svc.uploadForSystem("官網", fixture("list-findings-three.json"));
    expect(other.ok && other.record.createdCount).toBe(3);
    expect(store.vulns).toHaveLength(6);
  });

  it("系統名稱空白或過長、報告不合格時拒絕，不建立任何資料", async () => {
    const { svc, store } = setup();
    const report = fixture("list-findings-three.json");
    expect(await svc.uploadForSystem("  ", report)).toEqual({
      ok: false,
      reason: "invalid_system",
    });
    expect(await svc.uploadForSystem("系".repeat(201), report)).toEqual({
      ok: false,
      reason: "invalid_system",
    });
    expect(await svc.uploadForSystem("會員系統", "not json")).toEqual({
      ok: false,
      reason: "not_json",
    });
    expect(await svc.uploadForSystem("會員系統", '{"x":1}')).toEqual({
      ok: false,
      reason: "invalid_format",
    });
    expect(await store.list()).toEqual([]);
  });

  it("寫入失敗時回報 store_failed；匯入失敗時紀錄改為失敗", async () => {
    const report = fixture("list-findings-three.json");
    expect(await setup({ store: new FailingStore() }).svc.uploadForSystem("官網", report)).toEqual({
      ok: false,
      reason: "store_failed",
    });
    const store = new FirstFinishFailsStore();
    const { svc } = setup({ store });
    expect(await svc.uploadForSystem("官網", report)).toEqual({
      ok: false,
      reason: "store_failed",
    });
    const records = await store.list();
    expect(records[0]).toMatchObject({ method: "upload", status: "failed", targetRepo: "官網" });
  });
});

describe("ScanService 寫入失敗的收尾（程式審查 Major 2、Minor）", () => {
  it("自動掃描匯入寫入失敗時，紀錄改為失敗並寫回 store", async () => {
    const store = new FirstFinishFailsStore();
    const { svc, logs } = setup({ store });
    const record: ScanRecord = await (await startOk(svc)).done;
    expect(record).toMatchObject({ status: "failed", failureKind: "other" });
    const [saved] = await store.list();
    expect(saved).toMatchObject({ status: "failed", failureKind: "other" });
    expect(store.vulns).toHaveLength(0);
    expect(logs).toContainEqual(expect.objectContaining({ reason: "store_failed" }));
  });

  it("code review 編號記錄被拒時記 registry_failed，掃描結果不受影響", async () => {
    const codeReviews = new RejectingRegistry({ agentSpaceId: SPACE_ID, now: () => NOW });
    const { svc, logs } = setup({ codeReviews });
    const record: ScanRecord = await (await startOk(svc)).done;
    expect(record.status).toBe("completed");
    expect(logs).toContainEqual(expect.objectContaining({ reason: "registry_failed" }));
  });
});
