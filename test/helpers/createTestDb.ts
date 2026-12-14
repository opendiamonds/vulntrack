import type { AppDatabase } from "../../src/contracts/app";
import { ensureSchema } from "../../src/db/ensureSchema";
import { memoryDatabasePath, openDatabase } from "../../src/db/open";

/** 每個測試一個獨立的記憶體 SQLite，經與啟動相同的 ensureSchema（NFR1.2）。 */
export function createTestDb(): AppDatabase {
  const db = openDatabase(memoryDatabasePath);
  ensureSchema(db);
  return db;
}
