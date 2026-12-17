/**
 * 終端機 logger（observability-design.md 第 2 節、NFR9.1）。
 * 事件轉成一行繁體中文；error 印到 stderr。不印每個請求，也不印個資、token 或匯入內容（NFR9.2）。
 */
import type { LogEvent, Logger } from "./contracts/logger";

export function formatLogEvent(event: LogEvent): string {
  switch (event.event) {
    case "started":
      return `VulnTrack 已啟動：${event.url}`;
    case "seeded":
      return `種子資料已載入：${event.count} 筆`;
    case "synced":
      return `同步完成：新增 ${event.added} 筆，自動改成已修復 ${event.fixed} 筆`;
    case "sync_failed":
      return `同步失敗：${event.reason}`;
    case "app_error":
      return `程式錯誤：${event.errorName}（${event.path}）`;
    case "soc_uploaded":
      return `SOC 通報已上傳：內部編號 ${event.reportInternalId}，項目 ${event.advisories} 則`;
    case "soc_duplicate":
      return `SOC 通報重複上傳：沿用內部編號 ${event.reportInternalId}`;
    case "soc_rejected":
      return `SOC 通報上傳被拒：${event.reason}`;
    case "scan_finished":
      return `掃描 ${event.scanId}（${event.targetRepo}）：${event.status}${
        event.reason === null ? "" : `，原因 ${event.reason}`
      }`;
    case "scans_interrupted":
      return `上次未結束的掃描已標為中斷：${event.count} 筆`;
    case "agent_question_finished":
      return `漏洞分析代理問題 ${event.questionId}：${event.status}${
        event.failure === null ? "" : `，原因 ${event.failure}`
      }（${event.durationMs} ms）`;
    case "agent_workspace_cleanup_failed":
      return `漏洞分析代理問題 ${event.questionId}：暫存目錄刪除失敗`;
  }
}

export interface ConsoleLike {
  log(line: string): void;
  error(line: string): void;
}

export function createConsoleLogger(output: ConsoleLike = console): Logger {
  return {
    info: (event) => output.log(formatLogEvent(event)),
    error: (event) => output.error(formatLogEvent(event)),
  };
}
