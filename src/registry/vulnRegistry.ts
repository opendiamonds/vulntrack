/**
 * VulnRegistry（C7）：唯一讀寫漏洞資料表的元件（ADR-002、BR3.5）。
 * 只用 Drizzle 查詢產生器，值一律以參數傳入。
 * getById（U3：FR1.3、AC6.3.1、AC6.3.2、NFR10.4）以主鍵查一筆。
 * update（261217-dev2-vuln-forms，Issue #12：US6.2 AC6.2.1、AC6.2.2、AC6.2.8、AC6.2.9，
 * US2.3 AC2.3.1～AC2.3.3、AC2.3.5；FR6.1、FR6.2、契約 C7 的 8 個步驟）。
 */
import { and, asc, eq, inArray, isNull, sql, type SQL } from "drizzle-orm";
import type { AppDatabase } from "../contracts/app";
import {
  openVulnStatuses,
  type IsoDate,
  type Priority,
  type Vulnerability,
  type VulnStatus,
} from "../contracts/domain";
import type {
  CreateOrigin,
  CreateVulnerabilityReason,
  EditVulnInput,
  ListFilters,
  NewVulnerabilityInput,
  UpdateVulnerabilityReason,
  SystemSummary,
  VulnDetail,
  VulnList,
  VulnRegistry,
} from "../contracts/registry";
import { fail, failAll, ok, type Result } from "../contracts/result";
import type { SourceCatalog } from "../contracts/sources";
import { compareDates, isIsoDate } from "../dates";
import { vulnerabilities } from "../db/schema/index";
import { checkEdit } from "../status/statusWorkflow";
import { computeDueDate, computePriority } from "../triage/triageRules";
import { sortSystemSummaries } from "./systemSummary";

export interface VulnRegistryOptions {
  db: AppDatabase;
  sources: SourceCatalog;
  /** 寫入當下的時間；測試可注入。 */
  now?: () => Date;
}

/** BR3.2：決定新增時的狀態；不允許的初始狀態回 undefined。 */
function initialStatusFor(
  requested: VulnStatus | undefined,
  origin: CreateOrigin,
): VulnStatus | undefined {
  if (requested === undefined || requested === "new") return "new";
  if (requested === "in_progress" && origin === "seed") return "in_progress";
  return undefined;
}

/** C7 步驟 3：欄位原因，依表單由上到下（嚴重度 → 發現日期），不提前回傳。 */
function collectEditFieldReasons(
  current: Vulnerability,
  input: EditVulnInput,
  today: IsoDate,
): { reasons: UpdateVulnerabilityReason[]; fields: Record<string, UpdateVulnerabilityReason> } {
  const reasons: UpdateVulnerabilityReason[] = [];
  const fields: Record<string, UpdateVulnerabilityReason> = {};
  // FS4、FR3.3：原本有嚴重度就不能清空；原本空白可維持空白。
  if (current.severity !== null && input.severity === null) {
    reasons.push("required");
    fields.severity = "required";
  }
  if (compareDates(input.discoveredOn, today) > 0) {
    reasons.push("discovered_after_today");
    fields.discoveredOn = "discovered_after_today";
  }
  return { reasons, fields };
}

/**
 * 條件計數：符合條件的列算 1（261217-systems-summary FR6）。
 * 條件由 Drizzle 運算子產生，值以參數傳入，不拼字串。
 */
function countWhere(condition: SQL | undefined): SQL<number> {
  return sql<number>`coalesce(sum(case when ${condition} then 1 else 0 end), 0)`.mapWith(Number);
}

function countPriority(priority: Priority): SQL<number> {
  return countWhere(eq(vulnerabilities.priority, priority));
}

export function createVulnRegistry({
  db,
  sources,
  now = () => new Date(),
}: VulnRegistryOptions): VulnRegistry {
  return {
    create(
      input: NewVulnerabilityInput,
      today: IsoDate,
      origin: CreateOrigin = "user",
    ): Result<Vulnerability, CreateVulnerabilityReason> {
      // BR3.1：必要內容。
      const title = input.title.trim();
      const affectedSystem = input.affectedSystem.trim();
      if (title === "" || affectedSystem === "") {
        const fields: Record<string, CreateVulnerabilityReason> = {};
        if (title === "") fields.title = "required";
        if (affectedSystem === "") fields.affectedSystem = "required";
        return fail("required", fields);
      }
      if (!isIsoDate(input.discoveredOn)) {
        return fail("invalid_format", { discoveredOn: "invalid_format" });
      }
      if (compareDates(input.discoveredOn, today) > 0) {
        return fail("discovered_after_today", { discoveredOn: "discovered_after_today" });
      }
      if (sources.getSource(input.source) === undefined) {
        return fail("invalid_source", { source: "invalid_source" });
      }
      // BR3.2：只有種子資料可以一開始就是處理中。
      const status = initialStatusFor(input.initialStatus, origin);
      if (status === undefined) {
        return fail("invalid_format", { initialStatus: "invalid_format" });
      }
      // BR2.2：一律重算優先級與期限，從發現日起算。
      const priority = computePriority({
        severity: input.severity,
        exposure: input.exposure,
        exploitAvailable: input.exploitAvailable,
      });
      // W4：第二道防線；日期已在上方檢查過，失敗時沿用 invalid_format，不寫入。
      const dueDateResult = computeDueDate({ discoveredOn: input.discoveredOn, priority });
      if (!dueDateResult.ok) {
        return fail("invalid_format", { discoveredOn: "invalid_format" });
      }
      const dueDate = dueDateResult.value;

      const [row] = db
        .insert(vulnerabilities)
        .values({
          title,
          affectedSystem,
          severity: input.severity,
          exposure: input.exposure,
          exploitAvailable: input.exploitAvailable,
          discoveredOn: input.discoveredOn,
          assignee: input.assignee ?? null,
          source: input.source,
          sourceUrl: input.sourceUrl ?? null,
          sourceKey: input.sourceKey ?? null,
          status,
          priority,
          dueDate,
          issueNumber: null,
          issueUrl: null,
          createdAt: now().toISOString(),
        })
        .returning()
        .all();
      if (row === undefined) {
        throw new Error("新增漏洞後沒有取回資料");
      }
      return ok(row);
    },

    list(_filters: ListFilters, _page: number, _today: IsoDate): VulnList {
      // BR3.4：P1→P4、待分級最後；再依期限由近到遠；再依 id。U1 不篩選、不分頁。
      const items = db
        .select()
        .from(vulnerabilities)
        .orderBy(
          sql`${vulnerabilities.priority} IS NULL`,
          asc(vulnerabilities.priority),
          asc(vulnerabilities.dueDate),
          asc(vulnerabilities.id),
        )
        .all();
      return { items, total: items.length };
    },

    isEmpty(): boolean {
      const row = db.select({ id: vulnerabilities.id }).from(vulnerabilities).limit(1).get();
      return row === undefined;
    },

    existsBySourceKey(source, sourceKey): boolean {
      const row = db
        .select({ id: vulnerabilities.id })
        .from(vulnerabilities)
        .where(and(eq(vulnerabilities.source, source), eq(vulnerabilities.sourceKey, sourceKey)))
        .limit(1)
        .get();
      return row !== undefined;
    },

    summarizeOpenBySystem(): SystemSummary[] {
      // FR2.1、FR2.2：只計未關閉狀態；FR2.5：以儲存的字串完全相同分組。
      const rows = db
        .select({
          affectedSystem: vulnerabilities.affectedSystem,
          p1: countPriority("P1"),
          p2: countPriority("P2"),
          p3: countPriority("P3"),
          p4: countPriority("P4"),
          // FR2.3：待分級（priority 為 null）。
          untriaged: countWhere(isNull(vulnerabilities.priority)),
        })
        .from(vulnerabilities)
        .where(inArray(vulnerabilities.status, [...openVulnStatuses]))
        .groupBy(vulnerabilities.affectedSystem)
        .all();
      // FR2.4：合計為五欄之和；FR3：排序在純函式中完成。
      return sortSystemSummaries(
        rows.map((row) => ({
          ...row,
          total: row.p1 + row.p2 + row.p3 + row.p4 + row.untriaged,
        })),
      );
    },

    getById(id: number): Result<VulnDetail, "not_found"> {
      // NFR10.4：id 是主鍵，SQLite 直接走主鍵查一筆。
      const vuln = db.select().from(vulnerabilities).where(eq(vulnerabilities.id, id)).get();
      if (vuln === undefined) return fail("not_found");
      // U6 建立 status_changes 表後改成讀表（由新到舊）；U3 一律回空陣列。
      return ok({ vuln, changes: [] });
    },

    update(
      id: number,
      input: EditVulnInput,
      today: IsoDate,
    ): Result<Vulnerability, UpdateVulnerabilityReason> {
      // 步驟 1、2：找不到；已關閉是最後防線（路由已先擋，NFR1.6）。
      const current = db.select().from(vulnerabilities).where(eq(vulnerabilities.id, id)).get();
      if (current === undefined) return fail("not_found");
      if (current.status === "closed") return fail("closed_locked");

      // 步驟 3
      const fieldReasons = collectEditFieldReasons(current, input, today);

      // 步驟 4：優先級不受發現日期影響；沒有欄位原因時才算期限（以發現日起算）。
      const priority = computePriority({
        severity: input.severity,
        exposure: input.exposure,
        exploitAvailable: input.exploitAvailable,
      });

      // 步驟 5：previous 值取自目前的漏洞（ADR-003）。
      const editCheck = checkEdit({
        current: current.status,
        priorityAfterEdit: priority,
        exposure: input.exposure,
        exploitAvailable: input.exploitAvailable,
        previousExposure: current.exposure,
        previousExploitAvailable: current.exploitAvailable,
      });

      // 步驟 6：欄位原因在前、checkEdit 原因在後，全部列出，不寫入（FS8、AC6.2.8）。
      const reasons: UpdateVulnerabilityReason[] = [...fieldReasons.reasons];
      const fields: Record<string, UpdateVulnerabilityReason> = { ...fieldReasons.fields };
      if (!editCheck.ok) {
        reasons.push(...(editCheck.reasons ?? [editCheck.reason]));
        Object.assign(fields, editCheck.fields);
      }
      const [first, ...rest] = reasons;
      if (first !== undefined) {
        return Object.keys(fields).length === 0
          ? failAll([first, ...rest])
          : failAll([first, ...rest], fields);
      }

      // 發現日期已由路由的 zod 驗證；這裡仍失敗是程式錯誤（C7 步驟 4）。
      const dueDateResult = computeDueDate({ discoveredOn: input.discoveredOn, priority });
      if (!dueDateResult.ok) {
        throw new RangeError("編輯漏洞時發現日期不合法");
      }

      // 步驟 7：只更新 7 個可編輯欄位與 priority、dueDate（NFR1.6、AC6.2.9）。
      const [row] = db
        .update(vulnerabilities)
        .set({
          title: input.title.trim(),
          affectedSystem: input.affectedSystem.trim(),
          severity: input.severity,
          exposure: input.exposure,
          exploitAvailable: input.exploitAvailable,
          discoveredOn: input.discoveredOn,
          assignee: normalizeAssignee(input.assignee),
          priority,
          dueDate: dueDateResult.value,
        })
        .where(eq(vulnerabilities.id, id))
        .returning()
        .all();
      // 步驟 8
      if (row === undefined) {
        throw new Error("更新漏洞後沒有取回資料");
      }
      return ok(row);
    },
  };
}

/** 處理人去除前後空白；空白存成 null（FS2）。 */
function normalizeAssignee(assignee: string | null): string | null {
  const trimmed = assignee?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}
