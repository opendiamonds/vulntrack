/**
 * 啟動程式（W1、BR4.2、NFR1.8）：`npm run dev`。
 * 依序：讀 .env → 設定與 GitHub client → 開資料庫 → 建表補欄位 → 空資料庫時載入種子 →
 * 組裝依賴 → createApp → 只在 127.0.0.1:3000 監聽。任何一步失敗都印中文原因並以結束碼 1 結束。
 * 終端機訊息不含 token、個資或匯入內容（NFR9.2）。
 */
import { serve } from "@hono/node-server";
import {
  createClaudeCodeAnalysisRunner,
  createFsAgentWorkspace,
  nodeExec,
} from "./analysisAgent/claudeCodeRunner";
import { createAnalysisAgentWeb } from "./analysisAgent/web/createAnalysisAgentWeb";
import { createApp } from "./app";
import type { AppDatabase, AppDeps } from "./contracts/app";
import { ensureSchema, SchemaUpgradeError } from "./db/ensureSchema";
import { openDatabase } from "./db/open";
import { createDemoGitHubClient } from "./github/demoGitHubClient";
import { createConsoleLogger } from "./logger";
import { createVulnRegistry } from "./registry/vulnRegistry";
import { createScanWeb } from "./securityAgent/web/createScanWebDeps";
import { seedData } from "./seed/seedData";
import { createSettings, systemClock } from "./settings";
import { createSocReportStore } from "./soc/socReportStore";
import { sourceCatalog } from "./sources/sourceCatalog";
import { createSkeletonSync } from "./sync/skeletonSync";

// 固定值，不從環境變數讀取，避免被設成 0.0.0.0（NFR6.1）。
const hostname = "127.0.0.1";
const port = 3000;
const databasePath = "data/app.db";
const envFilePath = ".env";

/** 只取錯誤代碼或類別，不印錯誤訊息全文（可能含資料內容）。 */
function errorCode(error: unknown): string {
  if (error instanceof Error) {
    const code: unknown = (error as Error & { code?: unknown }).code;
    return typeof code === "string" ? code : error.name;
  }
  return "未知錯誤";
}

function fail(message: string, db?: AppDatabase): void {
  console.error(message);
  if (db?.$client.open) db.$client.close();
  process.exitCode = 1;
}

function loadEnv(): boolean {
  try {
    process.loadEnvFile(envFilePath);
  } catch (error) {
    // .env 不存在時視為全部未設定，其他功能照常（BR6.2）。
    if (errorCode(error) !== "ENOENT") {
      fail(`無法讀取 ${envFilePath}：${errorCode(error)}`);
      return false;
    }
  }
  return true;
}

function main(): void {
  if (!loadEnv()) return;

  // 同一份 { token, repo } 分別交給 createSettings 與 GitHubClient 的建立函式（NFR3.2）。
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPO;
  // 漏洞分析代理只有值為 "true" 時啟用（261217-analysis-agent FR1.1）。
  const settings = createSettings({
    token,
    repo,
    analysisAgentEnabled: process.env.ANALYSIS_AGENT_ENABLED === "true",
  });
  // U9 合併後改成 Octokit client（只改這一行）。
  const githubClient = createDemoGitHubClient({ token, repo });
  const logger = createConsoleLogger();
  const clock = systemClock;

  let db: AppDatabase;
  try {
    db = openDatabase(databasePath);
  } catch (error) {
    fail(`無法開啟資料庫 ${databasePath}：${errorCode(error)}`);
    return;
  }

  try {
    ensureSchema(db);
  } catch (error) {
    fail(
      error instanceof SchemaUpgradeError
        ? error.message
        : `資料表更新失敗：${errorCode(error)}（請見 PR 說明，可能需要刪除 ${databasePath}）`,
      db,
    );
    return;
  }

  const registry = createVulnRegistry({ db, sources: sourceCatalog });
  try {
    const count = seedData(registry, clock.today());
    if (count > 0) logger.info({ event: "seeded", count });
  } catch (error) {
    fail(`種子資料載入失敗：${errorCode(error)}`, db);
    return;
  }

  const scanWeb = createScanWeb({
    db,
    registry,
    clock,
    logger,
    allowedOwners: process.env.SECURITY_AGENT_ALLOWED_OWNERS,
  });
  // 上次執行時沒有結束的掃描紀錄改為「平台重新啟動，掃描已中斷」（AC3.3.4）。
  void scanWeb.store.markInterrupted(new Date()).then((count) => {
    if (count > 0) logger.info({ event: "scans_interrupted", count });
  });

  // 關閉時 runner 不會被呼叫；開啟時以本機 claude 回答（261217-analysis-agent FR4）。
  const analysisAgent = createAnalysisAgentWeb({
    settings,
    runner: createClaudeCodeAnalysisRunner({
      exec: nodeExec,
      workspace: createFsAgentWorkspace(),
    }),
    registry,
    clock,
    logger,
  });

  const deps: AppDeps = {
    db,
    clock,
    settings,
    githubClient,
    sync: createSkeletonSync({ settings, githubClient, registry, logger }),
    registry,
    sources: sourceCatalog,
    logger,
    socReports: createSocReportStore({ db, now: () => new Date() }),
    scans: scanWeb.deps,
    analysisAgent,
  };
  const app = createApp(deps);

  const server = serve({ fetch: app.fetch, hostname, port }, () => {
    logger.info({ event: "started", url: `http://${hostname}:${port}` });
  });

  // 監聽失敗是非同步事件，前面的 try／catch 接不到（BR4.2：不改用其他 port）。
  server.on("error", (error) => {
    fail(
      errorCode(error) === "EADDRINUSE"
        ? `${hostname}:${port} 已被其他程式使用，請先關閉它`
        : `伺服器無法啟動：${errorCode(error)}`,
      db,
    );
    server.close();
  });

  // Ctrl+C 時關閉監聽與資料庫連線後結束。
  const shutdown = (): void => {
    server.close();
    if (db.$client.open) db.$client.close();
    process.exit(process.exitCode ?? 0);
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

main();
