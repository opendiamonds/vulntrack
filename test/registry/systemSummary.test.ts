/**
 * 受影響系統彙總：排序純函式（261217-systems-summary FR3，Issue #15 AC3）
 * 與 VulnRegistry.summarizeOpenBySystem()（FR2.1～FR2.5、FR6，AC2、AC4、AC5）。
 * 每個測試使用獨立的記憶體 SQLite。
 */
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AppDatabase } from "../../src/contracts/app";
import type { VulnStatus } from "../../src/contracts/domain";
import type {
  NewVulnerabilityInput,
  SystemSummary,
  VulnRegistry,
} from "../../src/contracts/registry";
import { vulnerabilities } from "../../src/db/schema/index";
import { sortSystemSummaries } from "../../src/registry/systemSummary";
import { createVulnRegistry } from "../../src/registry/vulnRegistry";
import { sourceCatalog } from "../../src/sources/sourceCatalog";
import { createTestDb } from "../helpers/createTestDb";

function summary(
  affectedSystem: string,
  counts: Partial<Omit<SystemSummary, "affectedSystem" | "total">> = {},
): SystemSummary {
  const p1 = counts.p1 ?? 0;
  const p2 = counts.p2 ?? 0;
  const p3 = counts.p3 ?? 0;
  const p4 = counts.p4 ?? 0;
  const untriaged = counts.untriaged ?? 0;
  return { affectedSystem, p1, p2, p3, p4, untriaged, total: p1 + p2 + p3 + p4 + untriaged };
}

function names(summaries: readonly SystemSummary[]): string[] {
  return summaries.map((item) => item.affectedSystem);
}

describe("sortSystemSummaries（FR3）", () => {
  it("AC3：A（P1 2）→ B（P1 1、P2 3）→ C（P1 1、P2 1）", () => {
    const input = [
      summary("C", { p1: 1, p2: 1 }),
      summary("A", { p1: 2 }),
      summary("B", { p1: 1, p2: 3 }),
    ];
    expect(names(sortSystemSummaries(input))).toEqual(["A", "B", "C"]);
    // 不改動輸入。
    expect(names(input)).toEqual(["C", "A", "B"]);
  });

  it("計數全部相同時依名稱的碼位由小到大", () => {
    const input = [
      summary("訂單系統", { p2: 1 }),
      summary("b-api", { p2: 1 }),
      summary("B-api", { p2: 1 }),
      summary("會員系統", { p2: 1 }),
    ];
    // "B"(U+0042) < "b"(U+0062) < "會"(U+6703) < "訂"(U+8A02)
    expect(names(sortSystemSummaries(input))).toEqual(["B-api", "b-api", "會員系統", "訂單系統"]);
  });

  it("P1～P4 都相同時由待分級數決定先後", () => {
    const input = [
      summary("甲", { p3: 1, untriaged: 1 }),
      summary("乙", { p3: 1, untriaged: 2 }),
      summary("丙", { p3: 1, p4: 1 }),
    ];
    // 丙的 P4 較多先排；甲、乙 P4 都是 0，乙的待分級較多。
    expect(names(sortSystemSummaries(input))).toEqual(["丙", "乙", "甲"]);
  });
});

describe("VulnRegistry.summarizeOpenBySystem（FR2、FR6）", () => {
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

  /** 依 TriageRules 的組合造出指定優先級；untriaged 以 severity null 表示。 */
  const triage = {
    P1: { severity: "critical", exposure: "yes", exploitAvailable: "yes" },
    P2: { severity: "critical", exposure: "no", exploitAvailable: "no" },
    P3: { severity: "high", exposure: "no", exploitAvailable: "no" },
    P4: { severity: "low", exposure: "no", exploitAvailable: "no" },
    untriaged: { severity: null, exposure: "unknown", exploitAvailable: "unknown" },
  } as const satisfies Record<
    string,
    Pick<NewVulnerabilityInput, "severity" | "exposure" | "exploitAvailable">
  >;

  function add(
    affectedSystem: string,
    level: keyof typeof triage,
    status: VulnStatus = "new",
  ): number {
    const result = registry.create(
      {
        title: `${affectedSystem} ${level}`,
        affectedSystem,
        ...triage[level],
        discoveredOn: "2026-12-10",
        source: "manual",
      },
      today,
      "user",
    );
    if (!result.ok) throw new Error(`建立失敗：${result.reason}`);
    if (status !== "new") {
      db.update(vulnerabilities)
        .set({ status })
        .where(eq(vulnerabilities.id, result.value.id))
        .run();
    }
    return result.value.id;
  }

  it("空資料庫回空陣列（FR4 的資料面）", () => {
    expect(registry.summarizeOpenBySystem()).toEqual([]);
  });

  it("只計入 new、in_progress、fixed；只有已關閉或接受風險的系統不出現（FR2.1、FR2.2）", () => {
    add("會員系統", "P1");
    add("會員系統", "P2", "in_progress");
    add("會員系統", "P3", "fixed");
    add("會員系統", "P1", "closed");
    add("會員系統", "P4", "risk_accepted");
    add("舊系統", "P1", "closed");
    add("舊系統", "P2", "risk_accepted");

    expect(registry.summarizeOpenBySystem()).toEqual([
      { affectedSystem: "會員系統", p1: 1, p2: 1, p3: 1, p4: 0, untriaged: 0, total: 3 },
    ]);
  });

  it("待分級計入待分級與合計，不計入 P1～P4；以字串完全相同分組並排序（FR2.3～FR2.5、FR3）", () => {
    add("訂單系統", "untriaged");
    add("訂單系統", "untriaged");
    add("訂單系統", "P4");
    add("訂單系統 ", "P4"); // 結尾空白在建立時被 trim，因此與「訂單系統」同組。
    add("Order", "P1");
    add("order", "P2");

    expect(registry.summarizeOpenBySystem()).toEqual([
      { affectedSystem: "Order", p1: 1, p2: 0, p3: 0, p4: 0, untriaged: 0, total: 1 },
      { affectedSystem: "order", p1: 0, p2: 1, p3: 0, p4: 0, untriaged: 0, total: 1 },
      { affectedSystem: "訂單系統", p1: 0, p2: 0, p3: 0, p4: 2, untriaged: 2, total: 4 },
    ]);
  });
});
