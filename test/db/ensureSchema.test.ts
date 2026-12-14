import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { afterEach, describe, expect, it } from "vitest";
import type { AppDatabase } from "../../src/contracts/app";
import { ensureSchema, SchemaUpgradeError } from "../../src/db/ensureSchema";
import { memoryDatabasePath, openDatabase } from "../../src/db/open";
import { createTestDb } from "../helpers/createTestDb";

let db: AppDatabase | undefined;

afterEach(() => {
  db?.$client.close();
  db = undefined;
});

function indexList(database: AppDatabase): { name: string; unique: number }[] {
  return database.$client
    .prepare('SELECT name, "unique" AS "unique" FROM pragma_index_list(?)')
    .all("vulnerabilities") as { name: string; unique: number }[];
}

function columnsOf(database: AppDatabase, table: string): string[] {
  const rows = database.$client.prepare("SELECT name FROM pragma_table_info(?)").all(table) as {
    name: string;
  }[];
  return rows.map((row) => row.name);
}

function snapshot(database: AppDatabase): unknown {
  return {
    schema: database.$client
      .prepare("SELECT type, name, sql FROM sqlite_master ORDER BY type, name")
      .all(),
    rows: database.$client.prepare("SELECT * FROM vulnerabilities ORDER BY id").all(),
  };
}

describe("ensureSchema", () => {
  it("建表後四個索引與 (source, source_key) 唯一索引都存在", () => {
    db = createTestDb();
    const indexes = indexList(db);
    const names = indexes.map((index) => index.name);
    expect(names).toEqual(
      expect.arrayContaining([
        "vulnerabilities_priority_idx",
        "vulnerabilities_due_date_idx",
        "vulnerabilities_status_idx",
        "vulnerabilities_source_idx",
      ]),
    );
    const unique = indexes.find(
      (index) => index.name === "vulnerabilities_source_source_key_unique",
    );
    expect(unique?.unique).toBe(1);
    expect(columnsOf(db, "vulnerabilities")).toHaveLength(17);
  });

  it("舊表缺欄位時補上欄位，既有資料不變", () => {
    db = openDatabase(memoryDatabasePath);
    // 模擬舊版：沒有 issue_number、issue_url 兩個欄位。
    db.$client.exec(`CREATE TABLE "vulnerabilities" (
      "id" integer PRIMARY KEY AUTOINCREMENT, "title" text NOT NULL, "affected_system" text NOT NULL,
      "severity" text, "exposure" text NOT NULL DEFAULT 'unknown',
      "exploit_available" text NOT NULL DEFAULT 'unknown', "discovered_on" text NOT NULL,
      "assignee" text, "source" text NOT NULL, "source_url" text, "source_key" text,
      "status" text NOT NULL DEFAULT 'new', "priority" text, "due_date" text,
      "created_at" text NOT NULL)`);
    db.$client
      .prepare(
        `INSERT INTO "vulnerabilities" ("title", "affected_system", "severity", "exposure",
          "exploit_available", "discovered_on", "source", "status", "priority", "due_date", "created_at")
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        "舊資料",
        "舊系統",
        "high",
        "yes",
        "no",
        "2026-12-01",
        "manual",
        "new",
        "P2",
        "2026-12-15",
        "2026-12-01T00:00:00.000Z",
      );

    ensureSchema(db);

    expect(columnsOf(db, "vulnerabilities")).toEqual(
      expect.arrayContaining(["issue_number", "issue_url"]),
    );
    const rows = db.$client.prepare("SELECT * FROM vulnerabilities").all();
    expect(rows).toEqual([
      {
        id: 1,
        title: "舊資料",
        affected_system: "舊系統",
        severity: "high",
        exposure: "yes",
        exploit_available: "no",
        discovered_on: "2026-12-01",
        assignee: null,
        source: "manual",
        source_url: null,
        source_key: null,
        status: "new",
        priority: "P2",
        due_date: "2026-12-15",
        created_at: "2026-12-01T00:00:00.000Z",
        issue_number: null,
        issue_url: null,
      },
    ]);
    expect(indexList(db)).toHaveLength(5);
  });

  it("跑兩次結果相同", () => {
    db = createTestDb();
    const first = snapshot(db);
    ensureSchema(db);
    expect(snapshot(db)).toEqual(first);
  });

  it("不可為空又沒有預設值的新欄位丟出寫明表名.欄位名的錯誤，且不留下改了一半的表", () => {
    db = openDatabase(memoryDatabasePath);
    const legacyV1 = sqliteTable("legacy_items", {
      id: integer("id").primaryKey({ autoIncrement: true }),
      name: text("name").notNull(),
    });
    const legacyV2 = sqliteTable("legacy_items", {
      id: integer("id").primaryKey({ autoIncrement: true }),
      name: text("name").notNull(),
      note: text("note"),
      code: text("code").notNull(),
    });
    ensureSchema(db, [legacyV1]);

    const upgrade = (): void => ensureSchema(db as AppDatabase, [legacyV2]);
    expect(upgrade).toThrow(SchemaUpgradeError);
    expect(upgrade).toThrow("legacy_items.code");
    // 同一個 transaction 中先補的 note 欄位也被回復。
    expect(columnsOf(db, "legacy_items")).toEqual(["id", "name"]);
  });

  it("只有 $defaultFn 預設值的新欄位拒絕補上", () => {
    db = openDatabase(memoryDatabasePath);
    const v1 = sqliteTable("timed_items", { id: integer("id").primaryKey() });
    const v2 = sqliteTable("timed_items", {
      id: integer("id").primaryKey(),
      stampedAt: text("stamped_at").$defaultFn(() => new Date().toISOString()),
    });
    ensureSchema(db, [v1]);
    expect(() => ensureSchema(db as AppDatabase, [v2])).toThrow("timed_items.stamped_at");
  });
});
