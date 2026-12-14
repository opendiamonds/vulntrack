/**
 * 開啟 SQLite 連線（reliability-design.md 第 2 節）。
 * 一個程序只開一個連線；測試傳 ':memory:'，每個測試各自一個獨立的記憶體資料庫。
 */
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import type { AppDatabase } from "../contracts/app";

export const memoryDatabasePath = ":memory:";

export function openDatabase(path: string): AppDatabase {
  const isMemory = path === memoryDatabasePath;
  if (!isMemory) {
    // data 目錄不存在就建立（BR4.1）。
    mkdirSync(dirname(path), { recursive: true });
  }
  const sqlite = new Database(path);
  try {
    // U6 的 status_changes 外鍵需要。
    sqlite.pragma("foreign_keys = ON");
    if (!isMemory) {
      // 寫入中途中斷時較不易損壞檔案；回復時刪除 data/app.db* 即可。
      sqlite.pragma("journal_mode = WAL");
    }
  } catch (error) {
    sqlite.close();
    throw error;
  }
  return drizzle(sqlite);
}
