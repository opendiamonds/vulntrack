/**
 * 啟動時建立或補齊資料表（BR4.1、C3、reliability-design.md 第 1 節）。啟動與每個測試共用。
 *
 * - 唯一來源是 Drizzle schema（src/db/schema/index.ts 的註冊清單），不另寫 SQL 清單。
 * - 表不存在 → CREATE TABLE；表存在但缺欄位 → ALTER TABLE … ADD COLUMN；
 *   索引一律 CREATE [UNIQUE] INDEX IF NOT EXISTS。
 * - 不刪除、不改名、不改型別；既有欄位多出或型別不同時不動。
 * - SQLite 的 ADD COLUMN 補不了的新欄位不執行，直接丟出寫明「表名.欄位名」與原因的錯誤。
 * - 全部在一個 transaction 裡，任何一步失敗就回復。
 *
 * DDL 無法以參數傳入識別字：表名、欄位名、索引名與預設值只來自程式內的 schema 定義
 * （不來自外部輸入），識別字一律以雙引號包起（NFR4.2）；查詢現況的語句則以參數傳值。
 */
import { getTableName, is, SQL } from "drizzle-orm";
import {
  getTableConfig,
  SQLiteBaseInteger,
  SQLiteColumn,
  SQLiteSyncDialect,
  type SQLiteTable,
} from "drizzle-orm/sqlite-core";
import type { AppDatabase } from "../contracts/app";
import { registeredTables } from "./schema/index";

type TableConfig = ReturnType<typeof getTableConfig>;
type ColumnConfig = TableConfig["columns"][number];

/** 資料表無法自動更新時丟出；訊息寫明表名.欄位名與原因（繁體中文）。 */
export class SchemaUpgradeError extends Error {
  override readonly name = "SchemaUpgradeError";
  readonly table: string;
  readonly column: string | undefined;

  constructor(table: string, column: string | undefined, reason: string) {
    const target = column === undefined ? table : `${table}.${column}`;
    super(`資料表更新失敗：${target}（${reason}；請見 PR 說明，可能需要刪除 data/app.db）`);
    this.table = table;
    this.column = column;
  }
}

const dialect = new SQLiteSyncDialect();

function quoteIdentifier(name: string): string {
  return `"${name.replaceAll('"', '""')}"`;
}

/** schema 中的常數預設值轉成 SQL 字面值。值來自程式內的 schema 定義，不來自外部輸入。 */
function constantLiteral(value: unknown): string | undefined {
  if (value === null) return "NULL";
  if (typeof value === "string") return `'${value.replaceAll("'", "''")}'`;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "boolean") return value ? "1" : "0";
  return undefined;
}

type DefaultKind =
  | { kind: "none" }
  | { kind: "constant"; sql: string }
  | { kind: "expression"; sql: string | undefined }
  | { kind: "function" };

function describeDefault(column: ColumnConfig): DefaultKind {
  const value = column.default;
  if (value === undefined) {
    return column.defaultFn === undefined ? { kind: "none" } : { kind: "function" };
  }
  if (is(value, SQL)) {
    const query = dialect.sqlToQuery(value);
    return { kind: "expression", sql: query.params.length === 0 ? query.sql : undefined };
  }
  const literal = constantLiteral(column.mapToDriverValue(value));
  return literal === undefined
    ? { kind: "expression", sql: undefined }
    : { kind: "constant", sql: literal };
}

interface ColumnForeignKey {
  foreignTable: string;
  foreignColumn: string;
  onDelete: string | undefined;
  onUpdate: string | undefined;
}

function singleColumnForeignKey(
  config: TableConfig,
  column: ColumnConfig,
): ColumnForeignKey | undefined {
  for (const foreignKey of config.foreignKeys) {
    const reference = foreignKey.reference();
    const [onlyColumn] = reference.columns;
    const [foreignColumn] = reference.foreignColumns;
    if (reference.columns.length === 1 && onlyColumn === column && foreignColumn !== undefined) {
      return {
        foreignTable: getTableName(reference.foreignTable),
        foreignColumn: foreignColumn.name,
        onDelete: foreignKey.onDelete,
        onUpdate: foreignKey.onUpdate,
      };
    }
  }
  return undefined;
}

function referencesClause(foreignKey: ColumnForeignKey): string {
  let clause = `REFERENCES ${quoteIdentifier(foreignKey.foreignTable)}(${quoteIdentifier(foreignKey.foreignColumn)})`;
  if (foreignKey.onDelete !== undefined)
    clause += ` ON DELETE ${foreignKey.onDelete.toUpperCase()}`;
  if (foreignKey.onUpdate !== undefined)
    clause += ` ON UPDATE ${foreignKey.onUpdate.toUpperCase()}`;
  return clause;
}

function columnDefinition(tableName: string, config: TableConfig, column: ColumnConfig): string {
  if (column.generated !== undefined) {
    throw new SchemaUpgradeError(tableName, column.name, "不支援 generated 欄位");
  }
  const parts = [quoteIdentifier(column.name), column.getSQLType()];
  if (column.primary) {
    parts.push("PRIMARY KEY");
    if (is(column, SQLiteBaseInteger) && column.autoIncrement) parts.push("AUTOINCREMENT");
  }
  if (column.notNull && !column.primary) parts.push("NOT NULL");
  if (column.isUnique) parts.push("UNIQUE");
  const defaultValue = describeDefault(column);
  if (defaultValue.kind === "constant") {
    parts.push(`DEFAULT ${defaultValue.sql}`);
  } else if (defaultValue.kind === "expression") {
    if (defaultValue.sql === undefined) {
      throw new SchemaUpgradeError(tableName, column.name, "無法轉成 SQL 的預設值");
    }
    parts.push(`DEFAULT (${defaultValue.sql})`);
  }
  const foreignKey = singleColumnForeignKey(config, column);
  if (foreignKey !== undefined) parts.push(referencesClause(foreignKey));
  return parts.join(" ");
}

function columnNames(columns: readonly SQLiteColumn[]): string {
  return columns.map((column) => quoteIdentifier(column.name)).join(", ");
}

function createTableStatement(config: TableConfig): string {
  const definitions = config.columns.map((column) => columnDefinition(config.name, config, column));
  for (const primaryKey of config.primaryKeys) {
    definitions.push(`PRIMARY KEY (${columnNames(primaryKey.columns)})`);
  }
  for (const unique of config.uniqueConstraints) {
    definitions.push(`UNIQUE (${columnNames(unique.columns)})`);
  }
  for (const foreignKey of config.foreignKeys) {
    const reference = foreignKey.reference();
    if (reference.columns.length === 1) continue; // 單欄外鍵已寫在欄位定義中。
    let clause = `FOREIGN KEY (${columnNames(reference.columns)}) REFERENCES ${quoteIdentifier(
      getTableName(reference.foreignTable),
    )}(${columnNames(reference.foreignColumns)})`;
    if (foreignKey.onDelete !== undefined)
      clause += ` ON DELETE ${foreignKey.onDelete.toUpperCase()}`;
    if (foreignKey.onUpdate !== undefined)
      clause += ` ON UPDATE ${foreignKey.onUpdate.toUpperCase()}`;
    definitions.push(clause);
  }
  if (config.checks.length > 0) {
    throw new SchemaUpgradeError(config.name, undefined, "不支援 CHECK 限制");
  }
  return `CREATE TABLE ${quoteIdentifier(config.name)} (${definitions.join(", ")})`;
}

/** 檢查新欄位能否以 ADD COLUMN 補上；不行就丟出寫明原因的錯誤（SQLite 的 ADD COLUMN 限制）。 */
function addColumnStatement(config: TableConfig, column: ColumnConfig): string {
  const reject = (reason: string): never => {
    throw new SchemaUpgradeError(config.name, column.name, reason);
  };
  if (column.primary || config.primaryKeys.some((key) => key.columns.includes(column))) {
    reject("新欄位是主鍵，無法以 ADD COLUMN 補上");
  }
  if (
    column.isUnique ||
    config.uniqueConstraints.some((unique) => unique.columns.includes(column))
  ) {
    reject("新欄位有 UNIQUE 限制，無法以 ADD COLUMN 補上");
  }
  const defaultValue = describeDefault(column);
  if (defaultValue.kind === "expression") {
    reject("新欄位的預設值不是常數（例如 CURRENT_TIMESTAMP），無法以 ADD COLUMN 補上");
  }
  if (defaultValue.kind === "function") {
    reject("新欄位只有程式端的預設值（$defaultFn），既有資料無法補值");
  }
  if (column.notNull && defaultValue.kind !== "constant") {
    reject("新欄位不可為空又沒有常數預設值");
  }
  if (
    config.foreignKeys.some((foreignKey) => {
      const reference = foreignKey.reference();
      return reference.columns.length > 1 && reference.columns.includes(column);
    })
  ) {
    reject("新欄位屬於多欄外鍵，無法以 ADD COLUMN 補上");
  }
  const foreignKey = singleColumnForeignKey(config, column);
  if (foreignKey !== undefined && defaultValue.kind === "constant" && defaultValue.sql !== "NULL") {
    reject("新欄位有外鍵且預設值不是 NULL，無法以 ADD COLUMN 補上");
  }
  return `ALTER TABLE ${quoteIdentifier(config.name)} ADD COLUMN ${columnDefinition(config.name, config, column)}`;
}

function createIndexStatements(config: TableConfig): string[] {
  return config.indexes.map((index) => {
    const { name, unique, where } = index.config;
    if (where !== undefined) {
      throw new SchemaUpgradeError(config.name, undefined, `索引 ${name} 不支援 WHERE 條件`);
    }
    const columns = index.config.columns.map((column) => {
      if (!is(column, SQLiteColumn)) {
        throw new SchemaUpgradeError(
          config.name,
          undefined,
          `索引 ${name} 只支援欄位，不支援運算式`,
        );
      }
      return column;
    });
    return `CREATE ${unique ? "UNIQUE " : ""}INDEX IF NOT EXISTS ${quoteIdentifier(name)} ON ${quoteIdentifier(
      config.name,
    )} (${columnNames(columns)})`;
  });
}

function tableExists(db: AppDatabase, tableName: string): boolean {
  const row = db.$client
    .prepare("SELECT 1 AS found FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(tableName);
  return row !== undefined;
}

function existingColumnNames(db: AppDatabase, tableName: string): Set<string> {
  const rows = db.$client.prepare("SELECT name FROM pragma_table_info(?)").all(tableName) as {
    name: string;
  }[];
  return new Set(rows.map((row) => row.name));
}

/** 依註冊清單建立或補齊資料表。tables 參數只給測試用（例如舊版表的情境）。 */
export function ensureSchema(
  db: AppDatabase,
  tables: readonly SQLiteTable[] = registeredTables,
): void {
  const sqlite = db.$client;
  const upgrade = sqlite.transaction(() => {
    for (const table of tables) {
      const config = getTableConfig(table);
      if (!tableExists(db, config.name)) {
        sqlite.exec(createTableStatement(config));
      } else {
        const existing = existingColumnNames(db, config.name);
        for (const column of config.columns) {
          if (!existing.has(column.name)) {
            sqlite.exec(addColumnStatement(config, column));
          }
        }
      }
      for (const statement of createIndexStatements(config)) {
        sqlite.exec(statement);
      }
    }
  });
  upgrade();
}
