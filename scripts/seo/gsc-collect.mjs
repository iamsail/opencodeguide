/**
 * 采集：把 Search Console 拆成报表需要的几组维度，并算好两个对比窗口。
 * ---------------------------------------------------------------------------
 * 为什么不用一次 query×page 查询全解决：GSC 的单次响应有行数上限，query×page
 * 的笛卡尔积会先撞上限；分开拉 query / page 两个维度后，页级 CTR 和词级
 * 排名各自完整，环比也能直接按 URL 对齐。
 *
 * 请求数：9 次（总量×2、每日、query、page、country、device、上窗口 query/page）。
 * 配额远低于 Search Analytics 的每日上限，周频执行没问题。
 */

import { normalizeSiteUrl } from "./gsc-client.mjs";

/** GSC 数据有 2–3 天延迟，默认窗口结束日往前挪 3 天，避免最后几天是 0 造成假跌 */
export const DEFAULT_LAG_DAYS = 3;
export const DEFAULT_DAYS = 28;

export function toDateString(date) {
  return date.toISOString().slice(0, 10);
}

export function addDays(dateString, delta) {
  const date = new Date(`${dateString}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) throw new Error(`非法日期：${dateString}`);
  date.setUTCDate(date.getUTCDate() + delta);
  return toDateString(date);
}

export function isValidDateString(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/u.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

/**
 * 当前窗口 + 同长度的上一窗口（用于环比）。
 * @returns {{days:number,startDate:string,endDate:string,prevStartDate:string,prevEndDate:string}}
 */
export function resolveWindow({ days = DEFAULT_DAYS, endDate, lagDays = DEFAULT_LAG_DAYS, now = new Date() } = {}) {
  const span = Number(days);
  if (!Number.isInteger(span) || span <= 0 || span > 480) {
    throw new Error(`--days 必须是 1–480 的整数，收到：${days}`);
  }

  let end = endDate;
  if (!end) {
    const shifted = new Date(now.getTime());
    shifted.setUTCDate(shifted.getUTCDate() - lagDays);
    end = toDateString(shifted);
  }
  if (!isValidDateString(end)) throw new Error(`--end 需要 YYYY-MM-DD，收到：${endDate}`);

  const startDate = addDays(end, -(span - 1));
  const prevEndDate = addDays(startDate, -1);
  const prevStartDate = addDays(prevEndDate, -(span - 1));

  return { days: span, startDate, endDate: end, prevStartDate, prevEndDate };
}

/** 行数组 → 汇总；position 按曝光加权，跟 GSC 自己报的「平均排名」口径一致 */
export function summarizeRows(rows = []) {
  let clicks = 0;
  let impressions = 0;
  let weightedPosition = 0;

  for (const row of rows) {
    clicks += row.clicks ?? 0;
    impressions += row.impressions ?? 0;
    weightedPosition += (row.position ?? 0) * (row.impressions ?? 0);
  }

  return {
    clicks,
    impressions,
    ctr: impressions > 0 ? clicks / impressions : 0,
    position: impressions > 0 ? weightedPosition / impressions : 0,
  };
}

/**
 * 采集一个窗口的报表数据。
 * @param {{query: Function}} client
 */
export async function collectGscData(
  client,
  { siteUrl, days = DEFAULT_DAYS, endDate, now = new Date(), log = () => {} } = {},
) {
  const site = normalizeSiteUrl(siteUrl);
  const window = resolveWindow({ days, endDate, now });

  const current = (dimensions) =>
    client.query({ siteUrl: site, dimensions, startDate: window.startDate, endDate: window.endDate });
  const previous = (dimensions) =>
    client.query({ siteUrl: site, dimensions, startDate: window.prevStartDate, endDate: window.prevEndDate });

  log(`窗口 ${window.startDate} → ${window.endDate}（上一窗口 ${window.prevStartDate} → ${window.prevEndDate}）`);

  const totals = (await current([])).rows[0] ?? null;
  log("✓ 站点总量");
  const prevTotals = (await previous([])).rows[0] ?? null;
  log("✓ 上一窗口总量");

  const daily = await current(["date"]);
  log(`✓ 每日趋势 ${daily.rows.length} 天`);

  const queries = await current(["query"]);
  log(`✓ 查询 ${queries.rows.length} 行`);

  const pages = await current(["page"]);
  log(`✓ 页面 ${pages.rows.length} 行`);

  const countries = await current(["country"]);
  log(`✓ 国家 ${countries.rows.length} 行`);

  const devices = await current(["device"]);
  log(`✓ 设备 ${devices.rows.length} 行`);

  const prevQueries = await previous(["query"]);
  const prevPages = await previous(["page"]);
  log(`✓ 上一窗口 查询 ${prevQueries.rows.length} / 页面 ${prevPages.rows.length} 行`);

  // 90 天基线：环比窗口遇到「上一窗口刚好是异常高点」时，只看环比会误判成崩盘
  const baselineDays = 90;
  const baselineStartDate = addDays(window.endDate, -(baselineDays - 1));
  const baseline = await client.query({
    siteUrl: site,
    dimensions: ["date"],
    startDate: baselineStartDate,
    endDate: window.endDate,
  });
  log(`✓ 90 天基线 ${baseline.rows.length} 天`);

  return {
    siteUrl: site,
    generatedAt: new Date(now.getTime()).toISOString(),
    ...window,
    totals: totals ?? { clicks: 0, impressions: 0, ctr: 0, position: 0 },
    prevTotals: prevTotals ?? { clicks: 0, impressions: 0, ctr: 0, position: 0 },
    daily: [...daily.rows].sort((a, b) => String(a.keys[0]).localeCompare(String(b.keys[0]))),
    queries: queries.rows,
    pages: pages.rows,
    countries: countries.rows,
    devices: devices.rows,
    prevQueries: prevQueries.rows,
    prevPages: prevPages.rows,
    baseline: {
      days: baselineDays,
      startDate: baselineStartDate,
      endDate: window.endDate,
      daily: [...baseline.rows].sort((a, b) => String(a.keys[0]).localeCompare(String(b.keys[0]))),
    },
    truncated: [daily, queries, pages, countries, devices, prevQueries, prevPages].some((r) => r.truncated),
  };
}
