/**
 * VulnRegistry.update 測試（Issue #12：US6.2 AC6.2.1、AC6.2.2、AC6.2.8、AC6.2.9，
 * US2.3 AC2.3.1～AC2.3.3、AC2.3.5；FR6.1、FR6.2、契約 C7 的 8 個步驟、functional-spec FS4、FS8、FS9）。
 * 每個測試一個獨立的記憶體 SQLite；「今天」固定。
 */
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AppDatabase } from "../../src/contracts/app";
import type { Vulnerability, VulnStatus } from "../../src/contracts/domain";
import type {
  EditVulnInput,
  NewVulnerabilityInput,
  VulnRegistry,
} from "../../src/contracts/registry";
import { failAll } from "../../src/contracts/result";
import { vulnerabilities } from "../../src/db/schema/index";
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

/** 預設：High、曝露否、攻擊程式否 → P3，發現日 2026-12-10。 */
function newInput(overrides: Partial<NewVulnerabilityInput> = {}): NewVulnerabilityInput {
  return {
    title: "測試漏洞",
    affectedSystem: "測試系統",
    severity: "high",
    exposure: "no",
    exploitAvailable: "no",
    discoveredOn: "2026-12-10",
    source: "manual",
    ...overrides,
  };
}

function createVuln(overrides: Partial<NewVulnerabilityInput> = {}): Vulnerability {
  const result = registry.create(newInput(overrides), today, "sync");
  if (!result.ok) throw new Error(`建立失敗：${result.reason}`);
  return result.value;
}

/** 只在測試中直接改狀態（狀態流程不在本 Unit）。 */
function setStatus(id: number, status: VulnStatus): void {
  db.update(vulnerabilities).set({ status }).where(eq(vulnerabilities.id, id)).run();
}

function readRow(id: number): Vulnerability {
  const row = db.select().from(vulnerabilities).where(eq(vulnerabilities.id, id)).get();
  if (row === undefined) throw new Error("找不到測試資料");
  return row;
}

/** 由目前資料組出編輯輸入，再覆蓋要改的欄位。 */
function editOf(vuln: Vulnerability, overrides: Partial<EditVulnInput> = {}): EditVulnInput {
  return {
    title: vuln.title,
    affectedSystem: vuln.affectedSystem,
    severity: vuln.severity,
    exposure: vuln.exposure,
    exploitAvailable: vuln.exploitAvailable,
    discoveredOn: vuln.discoveredOn,
    assignee: vuln.assignee,
    ...overrides,
  };
}

describe("VulnRegistry.update：重算與寫入（AC6.2.1、FS9）", () => {
  it("High P3 改成曝露、攻擊程式皆是 → P1，期限 = 發現日 + 3 天，狀態不變", () => {
    const vuln = createVuln();
    expect(vuln.priority).toBe("P3");
    setStatus(vuln.id, "in_progress");
    const result = registry.update(
      vuln.id,
      editOf(vuln, { exposure: "yes", exploitAvailable: "yes" }),
      today,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({
      priority: "P1",
      dueDate: "2026-12-13",
      status: "in_progress",
    });
    expect(readRow(vuln.id)).toEqual(result.value);
  });

  it("標題、受影響系統去除前後空白；處理人空白存 null，有值時去除空白", () => {
    const vuln = createVuln({ assignee: "原處理人" });
    const cleared = registry.update(
      vuln.id,
      editOf(vuln, { title: "  新標題 ", affectedSystem: " 新系統  ", assignee: "   " }),
      today,
    );
    expect(cleared.ok && cleared.value).toMatchObject({
      title: "新標題",
      affectedSystem: "新系統",
      assignee: null,
    });
    const assigned = registry.update(vuln.id, editOf(vuln, { assignee: " 王小明 " }), today);
    expect(assigned.ok && assigned.value.assignee).toBe("王小明");
  });

  it("不改 source、sourceUrl、sourceKey、Issue 欄位與 createdAt（AC6.2.9）", () => {
    const vuln = createVuln({
      source: "dependabot",
      sourceUrl: "https://github.com/example/repo/security/dependabot/1",
      sourceKey: "dependabot:1",
    });
    db.update(vulnerabilities)
      .set({ issueNumber: 12, issueUrl: "https://github.com/example/repo/issues/12" })
      .where(eq(vulnerabilities.id, vuln.id))
      .run();
    const before = readRow(vuln.id);
    const result = registry.update(vuln.id, editOf(before, { title: "改過的標題" }), today);
    expect(result.ok).toBe(true);
    const after = readRow(vuln.id);
    expect(after).toEqual({ ...before, title: "改過的標題" });
  });

  it("發現日期改早，期限以新的發現日起算", () => {
    const vuln = createVuln();
    const result = registry.update(vuln.id, editOf(vuln, { discoveredOn: "2026-11-01" }), today);
    expect(result.ok && result.value.dueDate).toBe("2026-12-31");
  });

  it("發現日期等於今天可以存", () => {
    const vuln = createVuln();
    expect(registry.update(vuln.id, editOf(vuln, { discoveredOn: today }), today).ok).toBe(true);
  });
});

describe("VulnRegistry.update：找不到與已關閉（C7 步驟 1、2）", () => {
  it("找不到 → not_found", () => {
    const vuln = createVuln();
    expect(registry.update(9999, editOf(vuln), today)).toEqual({
      ok: false,
      reason: "not_found",
    });
  });

  it("已關閉 → 只回 closed_locked，即使同時有欄位原因，資料不變", () => {
    const vuln = createVuln();
    setStatus(vuln.id, "closed");
    const before = readRow(vuln.id);
    const result = registry.update(
      vuln.id,
      editOf(vuln, { severity: null, discoveredOn: "2026-12-31", title: "不該寫入" }),
      today,
    );
    expect(result).toEqual({ ok: false, reason: "closed_locked" });
    expect(readRow(vuln.id)).toEqual(before);
  });
});

describe("VulnRegistry.update：嚴重度（FS4、AC6.2.2、AC2.3.2）", () => {
  it("原本有值而改成 null（含表單省略）→ required，fields.severity，資料不變", () => {
    const vuln = createVuln();
    const before = readRow(vuln.id);
    const result = registry.update(vuln.id, editOf(vuln, { severity: null }), today);
    expect(result).toEqual(failAll(["required"], { severity: "required" }));
    expect(readRow(vuln.id)).toEqual(before);
  });

  it("原本空白維持空白 → 可以存，仍待分級", () => {
    const vuln = createVuln({
      source: "aws_security_agent",
      severity: null,
      exposure: "unknown",
      exploitAvailable: "unknown",
    });
    const result = registry.update(
      vuln.id,
      editOf(vuln, { exposure: "yes", exploitAvailable: "no" }),
      today,
    );
    expect(result.ok && result.value).toMatchObject({
      severity: null,
      exposure: "yes",
      exploitAvailable: "no",
      priority: null,
      dueDate: null,
    });
  });

  it("原本空白、補上嚴重度與兩欄 → 算出優先級與期限（AC2.3.2）", () => {
    const vuln = createVuln({
      source: "aws_security_agent",
      severity: null,
      exposure: "unknown",
      exploitAvailable: "unknown",
    });
    const result = registry.update(
      vuln.id,
      editOf(vuln, { severity: "critical", exposure: "no", exploitAvailable: "no" }),
      today,
    );
    expect(result.ok && result.value).toMatchObject({ priority: "P2", dueDate: "2026-12-24" });
  });
});

describe("VulnRegistry.update：補齊與改回分級（AC2.3.1、AC2.3.3、AC2.3.5）", () => {
  it("Dependabot 待分級補齊兩欄 → 算出優先級與期限（以發現日起算）", () => {
    const vuln = createVuln({
      source: "dependabot",
      exposure: "unknown",
      exploitAvailable: "unknown",
    });
    expect(vuln.priority).toBeNull();
    const result = registry.update(
      vuln.id,
      editOf(vuln, { exposure: "yes", exploitAvailable: "no" }),
      today,
    );
    expect(result.ok && result.value).toMatchObject({ priority: "P2", dueDate: "2026-12-24" });
  });

  it("只補一欄 → 可以存但仍待分級", () => {
    const vuln = createVuln({
      source: "dependabot",
      exposure: "unknown",
      exploitAvailable: "unknown",
    });
    const result = registry.update(vuln.id, editOf(vuln, { exposure: "no" }), today);
    expect(result.ok && result.value).toMatchObject({
      exposure: "no",
      exploitAvailable: "unknown",
      priority: null,
      dueDate: null,
    });
  });

  it.each<VulnStatus>(["new", "in_progress"])("%s 改回未判斷 → 變回待分級，狀態不變", (status) => {
    const vuln = createVuln();
    setStatus(vuln.id, status);
    const result = registry.update(vuln.id, editOf(vuln, { exposure: "unknown" }), today);
    expect(result.ok && result.value).toMatchObject({ priority: null, dueDate: null, status });
  });

  it.each<VulnStatus>(["fixed", "risk_accepted"])(
    "%s 改回未判斷 → cannot_revert_to_unknown，資料不變",
    (status) => {
      const vuln = createVuln();
      setStatus(vuln.id, status);
      const before = readRow(vuln.id);
      const result = registry.update(
        vuln.id,
        editOf(vuln, { exploitAvailable: "unknown", title: "不該寫入" }),
        today,
      );
      expect(result).toEqual(
        failAll(["cannot_revert_to_unknown"], { exploitAvailable: "cannot_revert_to_unknown" }),
      );
      expect(readRow(vuln.id)).toEqual(before);
    },
  );
});

describe("VulnRegistry.update：接受風險（AC6.2.4）", () => {
  it("接受風險編輯後變 P1 → accepted_risk_edit_would_be_p1，資料不變", () => {
    const vuln = createVuln();
    setStatus(vuln.id, "risk_accepted");
    const before = readRow(vuln.id);
    const result = registry.update(
      vuln.id,
      editOf(vuln, { exposure: "yes", exploitAvailable: "yes" }),
      today,
    );
    expect(result).toEqual(failAll(["accepted_risk_edit_would_be_p1"]));
    expect(readRow(vuln.id)).toEqual(before);
  });

  it("接受風險編輯後仍是 P2 → 可以存，狀態仍為接受風險", () => {
    const vuln = createVuln();
    setStatus(vuln.id, "risk_accepted");
    const result = registry.update(vuln.id, editOf(vuln, { exposure: "yes" }), today);
    expect(result.ok && result.value).toMatchObject({
      priority: "P2",
      status: "risk_accepted",
    });
  });
});

describe("VulnRegistry.update：多個原因（FS8、C7 步驟 6）", () => {
  it("欄位原因（嚴重度 → 發現日期）在前，checkEdit 原因在後，fields 合併，資料不變", () => {
    const vuln = createVuln();
    setStatus(vuln.id, "fixed");
    const before = readRow(vuln.id);
    const result = registry.update(
      vuln.id,
      editOf(vuln, { severity: null, discoveredOn: "2026-12-15", exposure: "unknown" }),
      today,
    );
    expect(result).toEqual(
      failAll(["required", "discovered_after_today", "cannot_revert_to_unknown"], {
        severity: "required",
        discoveredOn: "discovered_after_today",
        exposure: "cannot_revert_to_unknown",
      }),
    );
    expect(readRow(vuln.id)).toEqual(before);
  });

  it("發現日期晚於今天 → discovered_after_today", () => {
    const vuln = createVuln();
    expect(registry.update(vuln.id, editOf(vuln, { discoveredOn: "2026-12-15" }), today)).toEqual(
      failAll(["discovered_after_today"], { discoveredOn: "discovered_after_today" }),
    );
  });
});
