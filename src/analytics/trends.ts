/**
 * 漏洞趨勢的純函式計算（Issue #19：FR2.1、FR2.3、FR3.1～FR3.4、FR4.1、FR4.2、FR6.1、FR6.2）。
 * 從注入的「今天」往回每 7 天切一段（第 0 段最新），統計各段新發現數、嚴重度與來源組成、至今仍未關閉數。
 * 不讀資料庫、不讀系統時間；回傳型別匯出供之後的分析代理（#20）重用。
 */
import type { IsoDate, Severity, SourceCode, Vulnerability, VulnStatus } from "../contracts/domain";
import { addDays, compareDates } from "../dates";

/** 可選的段數（FR2.2）。 */
export const trendWeekOptions = [4, 12, 26] as const;
export type TrendWeeks = (typeof trendWeekOptions)[number];
export const defaultTrendWeeks: TrendWeeks = 12;

/** 摘要比較的段數：最近 4 段對再往前 4 段（FR4.1）。 */
const comparisonSegments = 4;
const daysPerSegment = 7;

/** 「至今仍未關閉」包含的狀態（FR3.4）；closed、risk_accepted 不算。 */
export const openStatuses: readonly VulnStatus[] = ["new", "in_progress", "fixed"];

/** 計算只需要的欄位。 */
export type TrendVuln = Pick<Vulnerability, "discoveredOn" | "severity" | "source" | "status">;

export type TrendSeverityKey = Severity | "unknown";

export interface TrendSegment {
  /** 0 為最新一段（含今天）。 */
  index: number;
  startOn: IsoDate;
  endOn: IsoDate;
  total: number;
  bySeverity: Record<TrendSeverityKey, number>;
  bySource: Record<SourceCode, number>;
  stillOpen: number;
}

export interface TrendComparison {
  /** 第 0～3 段合計。 */
  recentTotal: number;
  /** 第 4～7 段合計；weeks=4 時為 null。 */
  previousTotal: number | null;
  /** recentTotal - previousTotal；weeks=4 時為 null。 */
  difference: number | null;
  direction: "up" | "down" | "flat" | null;
}

export interface VulnTrends {
  today: IsoDate;
  weeks: TrendWeeks;
  /** 第 0 段（最新）排在最前面。 */
  segments: TrendSegment[];
  totalInRange: number;
  comparison: TrendComparison;
}

/** 新增 Severity 或 SourceCode 值時，這兩個物件會出現型別錯誤，提醒一併補上欄位。 */
function emptySeverityCounts(): Record<TrendSeverityKey, number> {
  return { critical: 0, high: 0, medium: 0, low: 0, unknown: 0 };
}

function emptySourceCounts(): Record<SourceCode, number> {
  return { manual: 0, dependabot: 0, aws_security_agent: 0 };
}

function sumTotals(segments: readonly TrendSegment[]): number {
  return segments.reduce((sum, segment) => sum + segment.total, 0);
}

/** 落在哪一段（FR2.1）；晚於今天或早於最舊一段起日時回 -1，不計入（FR2.3）。 */
function segmentIndexOf(discoveredOn: IsoDate, segments: readonly TrendSegment[]): number {
  return segments.findIndex(
    (segment) =>
      compareDates(discoveredOn, segment.startOn) >= 0 &&
      compareDates(discoveredOn, segment.endOn) <= 0,
  );
}

export function computeVulnTrends(
  vulns: readonly TrendVuln[],
  today: IsoDate,
  weeks: TrendWeeks,
): VulnTrends {
  const segments: TrendSegment[] = [];
  for (let index = 0; index < weeks; index += 1) {
    segments.push({
      index,
      startOn: addDays(today, -(daysPerSegment * index + daysPerSegment - 1)),
      endOn: addDays(today, -(daysPerSegment * index)),
      total: 0,
      bySeverity: emptySeverityCounts(),
      bySource: emptySourceCounts(),
      stillOpen: 0,
    });
  }

  for (const vuln of vulns) {
    const segment = segments[segmentIndexOf(vuln.discoveredOn, segments)];
    if (segment === undefined) continue;
    segment.total += 1;
    segment.bySeverity[vuln.severity ?? "unknown"] += 1;
    segment.bySource[vuln.source] += 1;
    if (openStatuses.includes(vuln.status)) segment.stillOpen += 1;
  }

  const recentTotal = sumTotals(segments.slice(0, comparisonSegments));
  let comparison: TrendComparison;
  if (weeks > comparisonSegments) {
    const previousTotal = sumTotals(segments.slice(comparisonSegments, comparisonSegments * 2));
    const difference = recentTotal - previousTotal;
    comparison = {
      recentTotal,
      previousTotal,
      difference,
      direction: difference > 0 ? "up" : difference < 0 ? "down" : "flat",
    };
  } else {
    comparison = { recentTotal, previousTotal: null, difference: null, direction: null };
  }

  return { today, weeks, segments, totalInRange: sumTotals(segments), comparison };
}
