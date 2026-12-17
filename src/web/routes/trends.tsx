/**
 * 漏洞趨勢頁 GET /trends（Issue #19：FR1.2、FR2.2、FR4.1～FR4.3、FR5.1～FR5.4、NFR2、NFR3）。
 * 計算由純函式 computeVulnTrends 負責；這裡只讀查詢參數、今天與漏洞清單，再渲染。
 * 只輸出數字、日期與固定文字，一律由 JSX 跳脫，不用 raw()；不用 inline style 或 JavaScript（CSP）。
 * 來源欄名只從 SourceCatalog 取（FR3.3）。
 */
import type { Hono } from "hono";
import {
  computeVulnTrends,
  trendWeekOptions,
  type TrendComparison,
  type TrendSegment,
  type TrendSeverityKey,
  type TrendWeeks,
} from "../../analytics/trends";
import type { AppDeps } from "../../contracts/app";
import { severityLabels, sourceCodes, type SourceCode } from "../../contracts/domain";
import type { SourceCatalog } from "../../contracts/sources";
import { Layout, renderDocument } from "../layout";
import { parseTrendsQuery } from "../trendsQuery";

const severityColumns: readonly { key: TrendSeverityKey; label: string }[] = [
  { key: "critical", label: severityLabels.critical },
  { key: "high", label: severityLabels.high },
  { key: "medium", label: severityLabels.medium },
  { key: "low", label: severityLabels.low },
  { key: "unknown", label: "未定" },
];

/** 摘要句（FR4.1、FR4.2）。 */
export function summaryText(comparison: TrendComparison): string {
  const recent = `最近 4 週新發現 ${comparison.recentTotal} 筆`;
  if (comparison.difference === null) return recent;
  if (comparison.difference > 0) return `${recent}，比前 4 週增加 ${comparison.difference} 筆`;
  if (comparison.difference < 0) return `${recent}，比前 4 週減少 ${-comparison.difference} 筆`;
  return `${recent}，與前 4 週持平`;
}

function sourceLabel(sources: SourceCatalog, code: SourceCode): string {
  return sources.getSource(code)?.label ?? code;
}

function WeekSwitcher({ current }: { current: TrendWeeks }) {
  return (
    <nav class="trends-weeks" aria-label="段數">
      <ul>
        {trendWeekOptions.map((weeks) => (
          <li>
            <a
              href={`?weeks=${weeks}`}
              aria-current={weeks === current ? "page" : undefined}
            >{`${weeks} 週`}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function SegmentRow({ segment }: { segment: TrendSegment }) {
  return (
    <tr data-testid="trend-row">
      <td>{`${segment.startOn}～${segment.endOn}`}</td>
      <td>{String(segment.total)}</td>
      {severityColumns.map((column) => (
        <td>{String(segment.bySeverity[column.key])}</td>
      ))}
      {sourceCodes.map((code) => (
        <td>{String(segment.bySource[code])}</td>
      ))}
      <td>{String(segment.stillOpen)}</td>
    </tr>
  );
}

export function register(app: Hono, deps: AppDeps): void {
  app.get("/trends", (c) => {
    const { weeks } = parseTrendsQuery(c.req.query());
    const today = deps.clock.today();
    const { items } = deps.registry.list({ untriaged: false }, 1, today);
    const trends = computeVulnTrends(items, today, weeks);
    const oldest = trends.segments.at(-1);
    return c.html(
      renderDocument(
        <Layout title="漏洞趨勢" requestPath={c.req.path} current="trends">
          <h1>漏洞趨勢</h1>
          <p>{`範圍 ${oldest?.startOn ?? today}～${today}，依發現日、每 7 天一段，最新的在最上面。`}</p>
          <WeekSwitcher current={weeks} />
          {trends.totalInRange === 0 ? (
            <div class="card">
              <p class="empty-state">這段期間沒有新發現的漏洞</p>
            </div>
          ) : (
            <>
              <p class="trends-summary" data-testid="trends-summary">
                {summaryText(trends.comparison)}
              </p>
              <div class="card table-scroll">
                <table class="trends-table">
                  <thead>
                    <tr>
                      <th scope="col">期間</th>
                      <th scope="col">新發現</th>
                      {severityColumns.map((column) => (
                        <th scope="col">{column.label}</th>
                      ))}
                      {sourceCodes.map((code) => (
                        <th scope="col">{sourceLabel(deps.sources, code)}</th>
                      ))}
                      <th scope="col">至今仍未關閉</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trends.segments.map((segment) => (
                      <SegmentRow segment={segment} />
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Layout>,
      ),
    );
  });
}
