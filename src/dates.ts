/**
 * YYYY-MM-DD 日曆日的計算（BR2.3）。只做純日曆日運算，以 UTC 換算避免時區與夏令時間的影響。
 */
import type { IsoDate } from "./contracts/domain";

const isoDatePattern = /^(\d{4})-(\d{2})-(\d{2})$/;
const millisecondsPerDay = 86_400_000;

function pad(value: number, length: number): string {
  return String(value).padStart(length, "0");
}

/** 是否為合法的 YYYY-MM-DD（含月份天數檢查，例如 2026-02-30 不合法）。 */
export function isIsoDate(value: string): boolean {
  const match = isoDatePattern.exec(value);
  if (match === null) return false;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return (
    date.getUTCFullYear() === Number(year) &&
    date.getUTCMonth() === Number(month) - 1 &&
    date.getUTCDate() === Number(day)
  );
}

function toUtcMilliseconds(value: IsoDate): number {
  const match = isoDatePattern.exec(value);
  if (match === null || !isIsoDate(value)) {
    throw new RangeError("日期格式必須是 YYYY-MM-DD");
  }
  const [, year, month, day] = match;
  return Date.UTC(Number(year), Number(month) - 1, Number(day));
}

function fromUtcMilliseconds(milliseconds: number): IsoDate {
  const date = new Date(milliseconds);
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1, 2)}-${pad(date.getUTCDate(), 2)}`;
}

/** 日期加上（或減去，days 為負）指定的日曆日數。 */
export function addDays(date: IsoDate, days: number): IsoDate {
  if (!Number.isInteger(days)) {
    throw new RangeError("天數必須是整數");
  }
  return fromUtcMilliseconds(toUtcMilliseconds(date) + days * millisecondsPerDay);
}

/** a 早於 b 回負數、相同回 0、晚於回正數。 */
export function compareDates(a: IsoDate, b: IsoDate): number {
  return Math.sign(toUtcMilliseconds(a) - toUtcMilliseconds(b));
}

/** 時間點在本機時區的日曆日（Clock 與匯入的建立時間用）。 */
export function localDateOf(instant: Date): IsoDate {
  return `${pad(instant.getFullYear(), 4)}-${pad(instant.getMonth() + 1, 2)}-${pad(instant.getDate(), 2)}`;
}
