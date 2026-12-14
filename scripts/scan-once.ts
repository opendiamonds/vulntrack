/**
 * 開發用（NFR3）：以真實的 git clone 與 Claude Code + AWS Security Agent plugin 跑一次完整掃描。
 * 不放進 `npm test`；只供手動檢查。
 * 用法：npx tsx scripts/scan-once.ts https://github.com/<owner>/<repo>
 * 需要環境變數 SECURITY_AGENT_SPACE_ID、SECURITY_AGENT_PLUGIN_DIR（可選 SECURITY_AGENT_REGION、
 * SECURITY_AGENT_ALLOWED_OWNERS）。
 * 掃描紀錄、要寫入的漏洞與 code review 對應寫到 data/scans/last-run.json（已列入 .gitignore）。
 * 這裡用記憶體 store 與 registry，不寫入 data/app.db。
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { ClaudeCodeRunner, FsScanWorkspace, GitCloner } from "../src/securityAgent/adapters.js";
import { InMemoryCodeReviewRegistry } from "../src/securityAgent/codeReviewRegistry.js";
import { InMemoryScanImportStore } from "../src/securityAgent/importer.js";
import {
  ScanService,
  failureMessage,
  findMissingSettings,
  startRejectionMessage,
} from "../src/securityAgent/scanService.js";
import { parseAllowedOwners, repoKey } from "../src/securityAgent/targetUrl.js";

const url = process.argv[2];
const agentSpaceId = process.env.SECURITY_AGENT_SPACE_ID ?? "";
const pluginDir = process.env.SECURITY_AGENT_PLUGIN_DIR ?? "";
const missing = findMissingSettings(process.env);
if (!url || missing.length > 0) {
  console.error(`需要目標 URL，以及設定：${missing.join("、") || "（已齊全）"}`);
  process.exit(2);
}

const allowedOwners = parseAllowedOwners(
  process.env.SECURITY_AGENT_ALLOWED_OWNERS ?? "opendiamonds",
);
const store = new InMemoryScanImportStore();
const codeReviews = new InMemoryCodeReviewRegistry({ agentSpaceId });

const service = new ScanService({
  enabled: true,
  allowedOwners,
  agentSpaceId,
  cloner: new GitCloner(),
  runner: new ClaudeCodeRunner({
    pluginDir,
    agentSpaceId,
    region: process.env.SECURITY_AGENT_REGION ?? "us-east-1",
  }),
  workspace: new FsScanWorkspace(),
  store,
  codeReviews,
});

const started = await service.start(url);
if (!started.ok) {
  console.error(`掃描未啟動：${startRejectionMessage(started, allowedOwners)}`);
  process.exit(1);
}
console.log(`掃描開始：${started.scanId}（${repoKey(started.target)}）`);

const record = await started.done;
const outDir = path.resolve("data", "scans");
await mkdir(outDir, { recursive: true });
await writeFile(
  path.join(outDir, "last-run.json"),
  JSON.stringify(
    {
      record,
      vulns: store.vulns,
      codeReview: await codeReviews.get(record.targetRepo),
    },
    null,
    2,
  ) + "\n",
);

if (record.status !== "completed") {
  const reason = record.failureKind ? failureMessage(record.failureKind) : "未知";
  console.error(`掃描${record.status === "timed_out" ? "逾時" : "失敗"}：${reason}`);
  if (record.awsJobId) console.error(`AWS 掃描工作編號：${record.awsJobId}`);
  process.exit(1);
}
const minutes = (
  ((record.finishedAt ?? record.startedAt).getTime() - record.startedAt.getTime()) /
  60000
).toFixed(1);
console.log(
  `掃描完成：commit ${record.commit ?? "-"}，${minutes} 分鐘，新建立 ${record.createdCount} 筆` +
    `${record.detailsFailed ? "（細節取得失敗）" : ""}`,
);
for (const v of store.vulns) console.log(`- [${v.severity ?? "未定"}] ${v.title}`);
