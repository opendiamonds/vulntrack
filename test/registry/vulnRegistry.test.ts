import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AppDatabase } from "../../src/contracts/app";
import type { NewVulnerabilityInput, VulnRegistry } from "../../src/contracts/registry";
import { createVulnRegistry } from "../../src/registry/vulnRegistry";
import { sourceCatalog } from "../../src/sources/sourceCatalog";
import { createTestDb } from "../helpers/createTestDb";

const today = "2026-12-14";

let db: AppDatabase;
let registry: VulnRegistry;

beforeEach(() => {
  db = createTestDb();
  registry = createVulnRegistry({
    db,
    sources: sourceCatalog,
    now: () => new Date("2026-12-14T01:02:03.000Z"),
  });
});

afterEach(() => {
  db.$client.close();
});

function input(overrides: Partial<NewVulnerabilityInput> = {}): NewVulnerabilityInput {
  return {
    title: "測試漏洞",
    affectedSystem: "測試系統",
    severity: "critical",
    exposure: "yes",
    exploitAvailable: "yes",
    discoveredOn: "2026-12-10",
    source: "manual",
    ...overrides,
  };
}

function createOrThrow(overrides: Partial<NewVulnerabilityInput> = {}): number {
  const result = registry.create(input(overrides), today);
  if (!result.ok) throw new Error(`建立失敗：${result.reason}`);
  return result.value.id;
}

describe("VulnRegistry.create", () => {
  it("算出優先級與期限，狀態為新發現", () => {
    const result = registry.create(input(), today);
    expect(result).toEqual({
      ok: true,
      value: expect.objectContaining({
        priority: "P1",
        dueDate: "2026-12-13",
        status: "new",
        issueNumber: null,
        issueUrl: null,
        createdAt: "2026-12-14T01:02:03.000Z",
      }),
    });
  });

  it("呼叫端給的優先級與期限被忽略（BR2.2）", () => {
    const sneaky = { ...input({ severity: "low" }), priority: "P1", dueDate: "2026-12-11" };
    const result = registry.create(sneaky, today);
    expect(result.ok && result.value.priority).toBe("P4");
    expect(result.ok && result.value.dueDate).toBe("2027-06-08");
  });

  it("發現日晚於今天被拒，不寫入", () => {
    const result = registry.create(input({ discoveredOn: "2026-12-15" }), today);
    expect(result).toMatchObject({ ok: false, reason: "discovered_after_today" });
    expect(registry.isEmpty()).toBe(true);
  });

  it("發現日等於今天可以寫入", () => {
    expect(registry.create(input({ discoveredOn: today }), today).ok).toBe(true);
  });

  it("標題只有空白被拒", () => {
    const result = registry.create(input({ title: "   " }), today);
    expect(result).toMatchObject({ ok: false, reason: "required", fields: { title: "required" } });
    expect(registry.isEmpty()).toBe(true);
  });

  it("受影響系統空白被拒", () => {
    const result = registry.create(input({ affectedSystem: "" }), today);
    expect(result).toMatchObject({ ok: false, reason: "required" });
  });

  it("來源不在 SourceCatalog 被拒", () => {
    const unknownSource = { ...input(), source: "jira" } as unknown as NewVulnerabilityInput;
    expect(registry.create(unknownSource, today)).toMatchObject({
      ok: false,
      reason: "invalid_source",
    });
  });

  it("非種子呼叫端不能指定處理中；種子資料可以", () => {
    expect(registry.create(input({ initialStatus: "in_progress" }), today)).toMatchObject({
      ok: false,
    });
    expect(registry.create(input({ initialStatus: "in_progress" }), today, "sync")).toMatchObject({
      ok: false,
    });
    expect(registry.create(input({ initialStatus: "fixed" }), today, "seed")).toMatchObject({
      ok: false,
    });
    expect(registry.isEmpty()).toBe(true);
    const seeded = registry.create(input({ initialStatus: "in_progress" }), today, "seed");
    expect(seeded.ok && seeded.value.status).toBe("in_progress");
  });
});

describe("VulnRegistry.list", () => {
  it("依 P1、P3、待分級排序；同優先級依期限，再依 id", () => {
    const untriaged = createOrThrow({ title: "待分級", exposure: "unknown" });
    const p3Later = createOrThrow({
      title: "P3 晚",
      severity: "high",
      exposure: "no",
      exploitAvailable: "no",
      discoveredOn: "2026-12-10",
    });
    const p3Earlier = createOrThrow({
      title: "P3 早",
      severity: "high",
      exposure: "no",
      exploitAvailable: "no",
      discoveredOn: "2026-12-01",
    });
    const p3SameDateFirst = createOrThrow({
      title: "P3 同日 1",
      severity: "medium",
      exposure: "yes",
      exploitAvailable: "no",
      discoveredOn: "2026-12-05",
    });
    const p3SameDateSecond = createOrThrow({
      title: "P3 同日 2",
      severity: "medium",
      exposure: "yes",
      exploitAvailable: "no",
      discoveredOn: "2026-12-05",
    });
    const p1 = createOrThrow({ title: "P1" });

    const { items, total } = registry.list({ untriaged: false }, 1, today);
    expect(items.map((item) => item.id)).toEqual([
      p1,
      p3Earlier,
      p3SameDateFirst,
      p3SameDateSecond,
      p3Later,
      untriaged,
    ]);
    expect(total).toBe(6);
  });

  it("沒有資料時回空清單", () => {
    expect(registry.list({ untriaged: false }, 1, today)).toEqual({ items: [], total: 0 });
  });
});

describe("VulnRegistry.isEmpty 與 existsBySourceKey", () => {
  it("有資料後 isEmpty 為 false", () => {
    expect(registry.isEmpty()).toBe(true);
    createOrThrow();
    expect(registry.isEmpty()).toBe(false);
  });

  it("existsBySourceKey 依 (source, sourceKey) 判斷", () => {
    const key = "https://github.com/your-account/juice-shop/security/dependabot/1";
    expect(registry.existsBySourceKey("dependabot", key)).toBe(false);
    createOrThrow({ source: "dependabot", sourceKey: key, sourceUrl: key });
    expect(registry.existsBySourceKey("dependabot", key)).toBe(true);
    expect(registry.existsBySourceKey("aws_security_agent", key)).toBe(false);
  });

  it("同一 (source, sourceKey) 第二次寫入被唯一限制擋下", () => {
    const key = "https://github.com/your-account/juice-shop/security/dependabot/2";
    createOrThrow({ source: "dependabot", sourceKey: key });
    expect(() => registry.create(input({ source: "dependabot", sourceKey: key }), today)).toThrow(
      /UNIQUE/,
    );
  });

  it("sourceKey 為空的手動漏洞不受唯一限制", () => {
    createOrThrow();
    createOrThrow();
    expect(registry.list({ untriaged: false }, 1, today).total).toBe(2);
  });
});

describe("VulnRegistry.getById（U3：C7、NFR10.4）", () => {
  it("存在的 id 回該筆漏洞，changes 為空陣列", () => {
    createOrThrow({ title: "另一筆" });
    const id = createOrThrow({ title: "要找的這筆", assignee: "陳開發" });
    const result = registry.getById(id);
    expect(result).toEqual({
      ok: true,
      value: {
        vuln: expect.objectContaining({
          id,
          title: "要找的這筆",
          assignee: "陳開發",
          priority: "P1",
          dueDate: "2026-12-13",
        }),
        changes: [],
      },
    });
  });

  it("不存在的 id 回 not_found", () => {
    const id = createOrThrow();
    expect(registry.getById(id + 1)).toEqual({ ok: false, reason: "not_found" });
    expect(registry.getById(0)).toEqual({ ok: false, reason: "not_found" });
  });
});
