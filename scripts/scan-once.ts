/**
 * 開發用：以真實的 git clone 與 Claude Code + AWS Security Agent plugin 跑一次完整掃描。
 * 用法：npx tsx scripts/scan-once.ts https://github.com/<owner>/<repo>
 * 需要環境變數 SECURITY_AGENT_SPACE_ID、SECURITY_AGENT_PLUGIN_DIR（可選 SECURITY_AGENT_REGION、
 * SECURITY_AGENT_ALLOWED_OWNERS）。結果寫到 data/scans/last-run.json（已列入 .gitignore）。
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { ClaudeCodeRunner, FsScanWorkspace, GitCloner } from "../src/securityAgent/adapters.js";
import { failureMessage, ScanService } from "../src/securityAgent/scanService.js";
import { parseAllowedOwners } from "../src/securityAgent/targetUrl.js";

const url = process.argv[2];
const agentSpaceId = process.env.SECURITY_AGENT_SPACE_ID;
const pluginDir = process.env.SECURITY_AGENT_PLUGIN_DIR;
if (!url || !agentSpaceId || !pluginDir) {
  console.error("需要目標 URL，以及 SECURITY_AGENT_SPACE_ID、SECURITY_AGENT_PLUGIN_DIR");
  process.exit(2);
}

const service = new ScanService({
  enabled: true,
  allowedOwners: parseAllowedOwners(process.env.SECURITY_AGENT_ALLOWED_OWNERS ?? "opendiamonds"),
  cloner: new GitCloner(),
  runner: new ClaudeCodeRunner({
    pluginDir,
    agentSpaceId,
    region: process.env.SECURITY_AGENT_REGION ?? "us-east-1",
  }),
  workspace: new FsScanWorkspace(),
});

const started = service.start(url);
if (!started.accepted) {
  console.error(`掃描未啟動：${JSON.stringify(started.reason)}`);
  process.exit(1);
}
console.log(`掃描開始：${started.scanId}（${started.target.owner}/${started.target.repo}）`);

const result = await started.done;
const outDir = path.resolve("data", "scans");
await mkdir(outDir, { recursive: true });
await writeFile(path.join(outDir, "last-run.json"), JSON.stringify(result, null, 2) + "\n");

if (result.status === "failed") {
  console.error(`掃描失敗：${failureMessage(result.failure)}（${result.failure}）`);
  process.exit(1);
}
const minutes = ((result.finishedAt.getTime() - result.startedAt.getTime()) / 60000).toFixed(1);
console.log(
  `掃描完成：commit ${result.commit ?? "-"}，${minutes} 分鐘，${result.candidates.length} 筆`,
);
for (const c of result.candidates) console.log(`- [${c.severity ?? "未定"}] ${c.title}`);
