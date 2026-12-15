import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AppDatabase } from "../../src/contracts/app";
import type { VulnRegistry } from "../../src/contracts/registry";
import { compareDates } from "../../src/dates";
import { createVulnRegistry } from "../../src/registry/vulnRegistry";
import { seedData } from "../../src/seed/seedData";
import { sourceCatalog } from "../../src/sources/sourceCatalog";
import { createTestDb } from "../helpers/createTestDb";

const today = "2026-12-14";

let db: AppDatabase;
let registry: VulnRegistry;

beforeEach(() => {
  db = createTestDb();
  registry = createVulnRegistry({ db, sources: sourceCatalog });
});

afterEach(() => {
  db.$client.close();
});

function countBy<T extends string>(values: readonly (T | null)[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const value of values) {
    const key = value ?? "null";
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

describe("seedData", () => {
  it("空資料庫載入 10 筆：P1 2／P2 3／P3 2／P4 3、處理中 3 筆、全部手動", () => {
    expect(seedData(registry, today)).toBe(10);
    const { items } = registry.list({ untriaged: false }, 1, today);
    expect(items).toHaveLength(10);
    expect(countBy(items.map((item) => item.priority))).toEqual({ P1: 2, P2: 3, P3: 2, P4: 3 });
    expect(countBy(items.map((item) => item.status))).toEqual({ new: 7, in_progress: 3 });
    expect(items.every((item) => item.source === "manual")).toBe(true);
  });

  it("注入 2026-12-14 時第 1 筆的期限為 2026-12-10，3 筆期限早於今天", () => {
    seedData(registry, today);
    const { items } = registry.list({ untriaged: false }, 1, today);
    const first = items.find((item) => item.title === "會員登入 API 存在 SQL 注入");
    expect(first).toMatchObject({
      discoveredOn: "2026-12-07",
      dueDate: "2026-12-10",
      status: "in_progress",
      assignee: "陳開發",
    });
    const pastDue = items.filter(
      (item) => item.dueDate !== null && compareDates(item.dueDate, today) < 0,
    );
    expect(pastDue.map((item) => item.title).sort()).toEqual(
      [
        "會員登入 API 存在 SQL 注入",
        "內部排程主機的套件有遠端執行漏洞",
        "錯誤頁面顯示伺服器版本",
      ].sort(),
    );
  });

  it("處理中的 3 筆有處理人，其他沒有", () => {
    seedData(registry, today);
    const { items } = registry.list({ untriaged: false }, 1, today);
    for (const item of items) {
      expect(item.assignee !== null).toBe(item.status === "in_progress");
    }
  });

  it("已有資料時再執行，數量不變", () => {
    seedData(registry, today);
    expect(seedData(registry, today)).toBe(0);
    expect(registry.list({ untriaged: false }, 1, today).total).toBe(10);
  });
});
