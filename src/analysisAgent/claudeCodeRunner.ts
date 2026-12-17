/**
 * 以本機 Claude Code 回答問題的 runner（261217-analysis-agent：FR4.2～FR4.8、NFR1；Issue #20 AC8、AC9）。
 *
 * - 以參數陣列呼叫（execFile，不經 shell），執行檔預設 `claude`、可設定（FR4.2）。
 * - 參數固定為 CLAUDE_ARGS：已用本機 `claude --help` 確認 `--tools ""` 代表不提供任何內建工具，
 *   `-p` 沒有提示詞參數時從 stdin 讀取；`--setting-sources user` 與 `--strict-mcp-config`
 *   讓它不載入 repo 的設定與 MCP（NFR1）。
 * - 提示詞只經 stdin 傳入，不出現在參數中（FR4.3）。
 * - 子程序環境刪除 GITHUB_TOKEN、GH_TOKEN；清除函式在本模組內自行實作（FR4.4、Q3）。
 * - cwd 是每次在 data/agent/ 下新建的空暫存目錄，結束後一律刪除（FR4.5）。
 * - 原始輸出不回傳給呼叫端，也不寫進 log（FR4.8）。
 */
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import { fail, ok, type Result } from "../contracts/result";
import type { AgentRunResult, AnalysisAgentRunner } from "./ports";
import type { AgentFailureKind } from "./types";

export const CLAUDE_ARGS: readonly string[] = [
  "-p",
  "--output-format",
  "json",
  "--tools",
  "",
  "--setting-sources",
  "user",
  "--strict-mcp-config",
];

export interface ExecOptions {
  cwd: string;
  env: NodeJS.ProcessEnv;
  signal: AbortSignal;
  /** 寫進子程序 stdin 的內容。 */
  input: string;
}

/** 成功（結束碼 0）時回傳 stdout；找不到執行檔、非零結束或被中止時 reject。 */
export type ExecFn = (
  file: string,
  args: readonly string[],
  options: ExecOptions,
) => Promise<{ stdout: string }>;

/** 每次問答的暫存工作目錄。 */
export interface AgentWorkspace {
  createTempDir(): Promise<string>;
  remove(dir: string): Promise<Result<true, "cleanup_failed">>;
}

const MAX_OUTPUT_BYTES = 10 * 1024 * 1024;

/** 真正的 exec：node:child_process 的 execFile（不經 shell），input 寫進 stdin。 */
export const nodeExec: ExecFn = (file, args, options) =>
  new Promise((resolve, reject) => {
    const child = execFile(
      file,
      [...args],
      {
        cwd: options.cwd,
        env: options.env,
        signal: options.signal,
        maxBuffer: MAX_OUTPUT_BYTES,
        windowsHide: true,
      },
      (error, stdout) => {
        if (error) reject(error);
        else resolve({ stdout: String(stdout) });
      },
    );
    // 子程序已結束時寫入 stdin 會發出 EPIPE；結果由上面的 callback 決定，這裡刻意忽略。
    child.stdin?.on("error", () => undefined);
    child.stdin?.end(options.input);
  });

/** 子程序的環境變數：拿掉 GitHub token（FR4.4）。 */
export function scrubbedEnv(base: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const env = { ...base };
  delete env.GITHUB_TOKEN;
  delete env.GH_TOKEN;
  return env;
}

/** data/agent/ 下的暫存目錄；只刪得掉根目錄之下的路徑（FR4.5）。 */
export function createFsAgentWorkspace(
  root: string = path.resolve("data", "agent"),
): AgentWorkspace {
  const resolvedRoot = path.resolve(root);
  return {
    async createTempDir() {
      await mkdir(resolvedRoot, { recursive: true });
      return mkdtemp(path.join(resolvedRoot, "q-"));
    },
    async remove(dir) {
      const target = path.resolve(dir);
      if (!target.startsWith(resolvedRoot + path.sep)) return fail("cleanup_failed");
      try {
        await rm(target, { recursive: true, force: true });
        return ok(true);
      } catch {
        return fail("cleanup_failed");
      }
    },
  };
}

/**
 * `claude -p --output-format json` 的輸出：{ result: "<文字>", is_error?: boolean }（FR4.6、AC9）。
 */
export function parseClaudeOutput(stdout: string): Result<string, AgentFailureKind> {
  let outer: unknown;
  try {
    outer = JSON.parse(stdout);
  } catch {
    return fail("invalid_output");
  }
  if (typeof outer !== "object" || outer === null) return fail("invalid_output");
  if ("is_error" in outer && outer.is_error === true) return fail("runner_failed");
  const result = "result" in outer ? outer.result : undefined;
  return typeof result === "string" ? ok(result) : fail("invalid_output");
}

function isNotFound(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}

/** exec 失敗的分類（FR4.7）。 */
export function classifyExecError(error: unknown, signal: AbortSignal): AgentFailureKind {
  if (isNotFound(error)) return "runner_missing";
  if (signal.aborted) return "timeout";
  return "runner_failed";
}

export interface ClaudeCodeAnalysisRunnerOptions {
  exec: ExecFn;
  workspace: AgentWorkspace;
  /** 執行檔，預設 `claude`。 */
  command?: string;
  /** 子程序環境的來源，預設 process.env；一律先經 scrubbedEnv。 */
  env?: NodeJS.ProcessEnv;
}

async function removeQuietly(workspace: AgentWorkspace, dir: string): Promise<boolean> {
  try {
    return (await workspace.remove(dir)).ok;
  } catch {
    return false;
  }
}

export function createClaudeCodeAnalysisRunner({
  exec,
  workspace,
  command = "claude",
  env = process.env,
}: ClaudeCodeAnalysisRunnerOptions): AnalysisAgentRunner {
  return {
    async ask(prompt, signal): Promise<AgentRunResult> {
      if (signal.aborted) return fail("timeout");
      let dir: string;
      try {
        dir = await workspace.createTempDir();
      } catch {
        return fail("runner_failed");
      }
      let result: Result<string, AgentFailureKind>;
      try {
        const { stdout } = await exec(command, CLAUDE_ARGS, {
          cwd: dir,
          env: scrubbedEnv(env),
          signal,
          input: prompt,
        });
        result = parseClaudeOutput(stdout);
      } catch (error) {
        result = fail(classifyExecError(error, signal));
      }
      // 成功、失敗、逾時都刪除暫存目錄；刪除失敗不改變結果，交給呼叫端記錄（FR4.5）。
      const removed = await removeQuietly(workspace, dir);
      return removed ? result : { ...result, cleanupFailed: true };
    },
  };
}
