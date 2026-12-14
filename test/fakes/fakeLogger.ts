import type { LogEvent, Logger } from "../../src/contracts/logger";

export interface FakeLogger extends Logger {
  entries: { level: "info" | "error"; event: LogEvent }[];
  events(): LogEvent[];
}

/** 把事件收進陣列，供測試檢查（例如 token 不出現在紀錄中）。 */
export function createFakeLogger(): FakeLogger {
  const entries: FakeLogger["entries"] = [];
  return {
    entries,
    info: (event) => {
      entries.push({ level: "info", event });
    },
    error: (event) => {
      entries.push({ level: "error", event });
    },
    events: () => entries.map((entry) => entry.event),
  };
}
