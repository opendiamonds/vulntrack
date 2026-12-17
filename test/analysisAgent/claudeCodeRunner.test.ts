/**
 * ClaudeCodeAnalysisRunner（261217-analysis-agent：FR4.2～FR4.8；Issue #20 AC8、AC9）。
 * 一律用假 exec 與假 workspace，不執行真正的 claude，也不呼叫 AWS 或 GitHub。
 * 真實 workspace 只在測試建立的暫存父目錄下操作。
 */
import { existsSync } from "node:fs";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CLAUDE_ARGS,
  createClaudeCodeAnalysisRunner,
  createFsAgentWorkspace,
  parseClaudeOutput,
  type AgentWorkspace,
  type ExecFn,
  type ExecOptions,
} from "../../src/analysisAgent/claudeCodeRunner";
import { fail, ok } from "../../src/contracts/result";

interface ExecCall {
  file: string;
  args: readonly string[];
  options: ExecOptions;
}

type ExecBehavior =
  | { stdout: string }
  | { error: Error & { code?: string } }
  /** 等到 signal 中止才 reject（模擬 execFile 被中止）。 */
  | "wait_for_abort";

function createFakeExec(behavior: ExecBehavior) {
  const calls: ExecCall[] = [];
  const exec: ExecFn = (file, args, options) => {
    calls.push({ file, args, options });
    if (behavior === "wait_for_abort") {
      return new Promise((_, reject) => {
        const abort = () => reject(Object.assign(new Error("aborted"), { code: "ABORT_ERR" }));
        if (options.signal.aborted) abort();
        else options.signal.addEventListener("abort", abort);
      });
    }
    if ("error" in behavior) return Promise.reject(behavior.error);
    return Promise.resolve({ stdout: behavior.stdout });
  };
  return { exec, calls };
}

function createFakeWorkspace(options: { removeFails?: boolean } = {}) {
  const created: string[] = [];
  const removed: string[] = [];
  const workspace: AgentWorkspace = {
    createTempDir: () => {
      const dir = `/fake/agent/q-${created.length + 1}`;
      created.push(dir);
      return Promise.resolve(dir);
    },
    remove: (dir) => {
      removed.push(dir);
      return Promise.resolve(options.removeFails ? fail("cleanup_failed") : ok(true));
    },
  };
  return { workspace, created, removed };
}

const prompt = "# 系統指示\n請以繁體中文回答\n# 使用者問題\n哪個系統的 P1 最多？";
const okStdout = JSON.stringify({ type: "result", result: "排程主機最多。", is_error: false });

function signal(): AbortSignal {
  return new AbortController().signal;
}

describe("ClaudeCodeAnalysisRunner 的呼叫方式（AC8）", () => {
  it("執行檔預設 claude，參數完全等於常數且不含提示詞，提示詞只經 stdin", async () => {
    const { exec, calls } = createFakeExec({ stdout: okStdout });
    const { workspace } = createFakeWorkspace();
    const runner = createClaudeCodeAnalysisRunner({ exec, workspace, env: {} });

    await runner.ask(prompt, signal());

    expect(calls).toHaveLength(1);
    const [call] = calls;
    expect(call?.file).toBe("claude");
    expect(call?.args).toEqual([
      "-p",
      "--output-format",
      "json",
      "--tools",
      "",
      "--setting-sources",
      "user",
      "--strict-mcp-config",
    ]);
    expect(call?.args).toEqual(CLAUDE_ARGS);
    expect(call?.args.join(" ")).not.toContain("哪個系統");
    expect(call?.options.input).toBe(prompt);
  });

  it("執行檔可以設定", async () => {
    const { exec, calls } = createFakeExec({ stdout: okStdout });
    const { workspace } = createFakeWorkspace();
    const runner = createClaudeCodeAnalysisRunner({
      exec,
      workspace,
      command: "/opt/claude/bin/claude",
      env: {},
    });
    await runner.ask(prompt, signal());
    expect(calls[0]?.file).toBe("/opt/claude/bin/claude");
  });

  it("子程序環境沒有 GITHUB_TOKEN、GH_TOKEN，其他變數保留（FR4.4）", async () => {
    const { exec, calls } = createFakeExec({ stdout: okStdout });
    const { workspace } = createFakeWorkspace();
    const runner = createClaudeCodeAnalysisRunner({
      exec,
      workspace,
      env: { GITHUB_TOKEN: "secret-1", GH_TOKEN: "secret-2", PATH: "/usr/bin", HOME: "/home/x" },
    });
    await runner.ask(prompt, signal());
    const env = calls[0]?.options.env ?? {};
    expect(env).not.toHaveProperty("GITHUB_TOKEN");
    expect(env).not.toHaveProperty("GH_TOKEN");
    expect(env.PATH).toBe("/usr/bin");
    expect(JSON.stringify(env)).not.toContain("secret");
  });

  it("cwd 是新建的暫存目錄，成功後刪除並回傳回答", async () => {
    const { exec, calls } = createFakeExec({ stdout: okStdout });
    const { workspace, created, removed } = createFakeWorkspace();
    const runner = createClaudeCodeAnalysisRunner({ exec, workspace, env: {} });

    const result = await runner.ask(prompt, signal());

    expect(result).toEqual({ ok: true, value: "排程主機最多。" });
    expect(created).toEqual(["/fake/agent/q-1"]);
    expect(calls[0]?.options.cwd).toBe("/fake/agent/q-1");
    expect(removed).toEqual(["/fake/agent/q-1"]);
  });

  it("執行失敗後也刪除暫存目錄", async () => {
    const { exec } = createFakeExec({ error: Object.assign(new Error("exit 1"), { code: "1" }) });
    const { workspace, removed } = createFakeWorkspace();
    const runner = createClaudeCodeAnalysisRunner({ exec, workspace, env: {} });
    const result = await runner.ask(prompt, signal());
    expect(result).toEqual({ ok: false, reason: "runner_failed" });
    expect(removed).toEqual(["/fake/agent/q-1"]);
  });

  it("逾時（signal 中止）回 timeout，並刪除暫存目錄", async () => {
    const { exec, calls } = createFakeExec("wait_for_abort");
    const { workspace, removed } = createFakeWorkspace();
    const runner = createClaudeCodeAnalysisRunner({ exec, workspace, env: {} });
    const controller = new AbortController();
    const pending = runner.ask(prompt, controller.signal);
    // 子程序執行中才中止。
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    controller.abort();
    expect(await pending).toEqual({ ok: false, reason: "timeout" });
    expect(removed).toEqual(["/fake/agent/q-1"]);
  });

  it("刪除失敗不改變結果，帶 cleanupFailed 旗標", async () => {
    const { exec } = createFakeExec({ stdout: okStdout });
    const { workspace } = createFakeWorkspace({ removeFails: true });
    const runner = createClaudeCodeAnalysisRunner({ exec, workspace, env: {} });
    const result = await runner.ask(prompt, signal());
    expect(result).toEqual({ ok: true, value: "排程主機最多。", cleanupFailed: true });
  });
});

describe("失敗分類（FR4.7、AC9）", () => {
  it("找不到執行檔（ENOENT）→ runner_missing", async () => {
    const { exec } = createFakeExec({
      error: Object.assign(new Error("spawn claude ENOENT"), { code: "ENOENT" }),
    });
    const { workspace, removed } = createFakeWorkspace();
    const runner = createClaudeCodeAnalysisRunner({ exec, workspace, env: {} });
    expect(await runner.ask(prompt, signal())).toEqual({ ok: false, reason: "runner_missing" });
    expect(removed).toHaveLength(1);
  });

  it("is_error: true 的輸出 → runner_failed，原始輸出不回傳", async () => {
    const { exec } = createFakeExec({
      stdout: JSON.stringify({ result: "內部錯誤細節 ABC", is_error: true }),
    });
    const { workspace } = createFakeWorkspace();
    const runner = createClaudeCodeAnalysisRunner({ exec, workspace, env: {} });
    const result = await runner.ask(prompt, signal());
    expect(result).toEqual({ ok: false, reason: "runner_failed" });
    expect(JSON.stringify(result)).not.toContain("ABC");
  });

  it("不是 JSON 的輸出 → invalid_output", async () => {
    const { exec } = createFakeExec({ stdout: "Error: something" });
    const { workspace } = createFakeWorkspace();
    const runner = createClaudeCodeAnalysisRunner({ exec, workspace, env: {} });
    expect(await runner.ask(prompt, signal())).toEqual({ ok: false, reason: "invalid_output" });
  });

  it("暫存目錄建立失敗 → runner_failed，不呼叫 exec", async () => {
    const { exec, calls } = createFakeExec({ stdout: okStdout });
    const workspace: AgentWorkspace = {
      createTempDir: () => Promise.reject(new Error("EACCES")),
      remove: () => Promise.resolve(ok(true)),
    };
    const runner = createClaudeCodeAnalysisRunner({ exec, workspace, env: {} });
    expect(await runner.ask(prompt, signal())).toEqual({ ok: false, reason: "runner_failed" });
    expect(calls).toHaveLength(0);
  });
});

describe("parseClaudeOutput（FR4.6、AC9）", () => {
  it.each([
    ["result 為字串", JSON.stringify({ result: "回答" }), { ok: true, value: "回答" }],
    [
      "is_error: false 仍回傳 result",
      JSON.stringify({ result: "回答", is_error: false }),
      { ok: true, value: "回答" },
    ],
    [
      "is_error: true",
      JSON.stringify({ result: "x", is_error: true }),
      { ok: false, reason: "runner_failed" },
    ],
    ["不是 JSON", "not json", { ok: false, reason: "invalid_output" }],
    ["result 不是字串", JSON.stringify({ result: 42 }), { ok: false, reason: "invalid_output" }],
    ["沒有 result", JSON.stringify({ type: "result" }), { ok: false, reason: "invalid_output" }],
    ["JSON 不是物件", JSON.stringify("回答"), { ok: false, reason: "invalid_output" }],
    ["JSON 為 null", "null", { ok: false, reason: "invalid_output" }],
  ])("%s", (_name, stdout, expected) => {
    expect(parseClaudeOutput(stdout)).toEqual(expected);
  });
});

describe("真實 workspace（FR4.5）", () => {
  let parent: string | undefined;

  afterEach(async () => {
    if (parent !== undefined) await rm(parent, { recursive: true, force: true });
    parent = undefined;
  });

  it("在根目錄下建立空的暫存目錄，刪除後不存在", async () => {
    parent = await mkdtemp(path.join(process.cwd(), "data-test-"));
    const root = path.join(parent, "agent");
    const workspace = createFsAgentWorkspace(root);

    const dir = await workspace.createTempDir();
    expect(path.dirname(dir)).toBe(root);
    expect(await readdir(dir)).toEqual([]);

    expect(await workspace.remove(dir)).toEqual({ ok: true, value: true });
    expect(existsSync(dir)).toBe(false);
  });

  it("不刪根目錄以外的路徑", async () => {
    parent = await mkdtemp(path.join(process.cwd(), "data-test-"));
    const workspace = createFsAgentWorkspace(path.join(parent, "agent"));
    expect(await workspace.remove(parent)).toEqual({ ok: false, reason: "cleanup_failed" });
    expect(existsSync(parent)).toBe(true);
  });
});
