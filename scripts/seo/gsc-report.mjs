#!/usr/bin/env node
/**
 * GSC 周报：拉 Search Console 数据，生成「能直接判断下一步做什么」的 Markdown。
 * ---------------------------------------------------------------------------
 * 用法：
 *   npm run seo:gsc                      # 最近 28 天（数据滞后 3 天）
 *   npm run seo:gsc -- --days 7          # 最近 7 天
 *   npm run seo:gsc -- --check           # 只验证凭据 + 列出可见属性
 *   npm run seo:gsc -- --fixture x.json  # 离线渲染（不联网，测试/演示用）
 *
 * 凭据：GSC_SERVICE_ACCOUNT_JSON（JSON 字符串）或 GOOGLE_APPLICATION_CREDENTIALS（文件路径）
 * 属性：GSC_SITE，默认 sc-domain:opencodeguide.com
 * 详细接入步骤见 docs/seo/gsc-weekly-report.md
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { GscError, createClient, credentialsFromEnv, normalizeSiteUrl } from "./gsc-client.mjs";
import { DEFAULT_DAYS, collectGscData, summarizeRows } from "./gsc-collect.mjs";

const DEFAULTS = {
  site: process.env.GSC_SITE || "sc-domain:opencodeguide.com",
  baseUrl: (process.env.GSC_BASE_URL || "https://opencodeguide.com").replace(/\/+$/u, ""),
  outDir: "reports/gsc",
  brandTerms: (process.env.GSC_BRAND_TERMS || "opencodeguide,open code guide,opencode guide")
    .split(",")
    .map((term) => term.trim().toLowerCase())
    .filter(Boolean),
};

export const THRESHOLDS = {
  // 有曝光没点击：至少 100 次曝光才有统计意义
  opportunityMinImpressions: 100,
  opportunityMaxCtr: 0.02,
  opportunityMaxPosition: 20,
  // 差一点进首页：都拿得到曝光，位次还在第二页
  pushableMinPosition: 8,
  pushableMaxPosition: 20,
  pushableMinImpressions: 50,
  // 查询级机会：曝光够多但几乎没人点，通常意味着标题/描述没对上意图
  queryOpportunityMinImpressions: 50,
  queryOpportunityMaxCtr: 0.02,
  topN: 10,
};

/* ------------------------------------------------------------------------- */
/* 小工具                                                                      */
/* ------------------------------------------------------------------------- */

export function pctChange(current, previous) {
  if (!previous) return null;
  return (current - previous) / previous;
}

export function ctrChange(current, previous) {
  if (!previous) return null;
  return current - previous;
}

const intFormat = new Intl.NumberFormat("en-US");
const num = (value) => intFormat.format(Math.round(value ?? 0));
const pct = (value) => `${((value ?? 0) * 100).toFixed(2)}%`;
const pos = (value) => (value ? value.toFixed(1) : "—");
const signedPct = (value) =>
  value === null || value === undefined ? "—" : `${value >= 0 ? "+" : ""}${(value * 100).toFixed(1)}%`;
const signedPp = (value) =>
  value === null || value === undefined ? "—" : `${value >= 0 ? "+" : ""}${(value * 100).toFixed(2)}pp`;
const signedNum = (value) =>
  value === null || value === undefined ? "—" : `${value >= 0 ? "+" : ""}${value.toFixed(1)}`;

export function median(values) {
  const sorted = [...values].filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  if (sorted.length === 0) return 0;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

/** 表格单元格里的文本：转义竖线、去掉反引号，避免把表格撑坏 */
function cell(value) {
  return String(value ?? "")
    .replace(/\|/gu, "\\|")
    .replace(/`/gu, "'")
    .replace(/\s+/gu, " ")
    .trim();
}

/** 用于集合比较的归一化 URL：大小写主机、去 hash、去 index.html、去尾斜杠，保留查询串 */
export function canonicalUrl(rawUrl) {
  try {
    const url = new URL(String(rawUrl));
    url.hash = "";
    let pathname = url.pathname.replace(/\/index\.html$/u, "/");
    if (pathname.length > 1) pathname = pathname.replace(/\/+$/u, "");
    return `${url.protocol}//${url.host.toLowerCase()}${pathname}${url.search}`;
  } catch {
    return String(rawUrl ?? "");
  }
}

/** 展示用：站内页只显示路径，外链/参数页保留完整地址 */
export function displayUrl(rawUrl, baseUrl = DEFAULTS.baseUrl) {
  const value = String(rawUrl ?? "");
  const base = baseUrl.replace(/\/+$/u, "");
  const shown = value.startsWith(`${base}/`) ? value.slice(base.length) : value;
  return shown.length > 64 ? `${shown.slice(0, 61)}…` : shown;
}

function topBy(rows, key, limit) {
  return [...rows].sort((a, b) => (b[key] ?? 0) - (a[key] ?? 0)).slice(0, limit);
}

/* ------------------------------------------------------------------------- */
/* 计算                                                                        */
/* ------------------------------------------------------------------------- */

function pageRows(rawPages = []) {
  return rawPages.map((row) => ({
    url: row.keys?.[0] ?? "",
    clicks: row.clicks ?? 0,
    impressions: row.impressions ?? 0,
    ctr: row.ctr ?? 0,
    position: row.position ?? 0,
  }));
}

/**
 * GSC 会把 /path 和 /path/ 当成两行返回。直接按 URL 字符串对齐会漏掉真实涨跌
 * （实测：更新指南页带斜杠 652 次点击、不带斜杠上一窗口 1343 次，被当成「新增 +652」）。
 * 所以先按归一化 URL 合并：点击数相加、CTR 重算、均位按曝光加权。
 */
export function mergePageRows(rows = []) {
  const merged = new Map();

  for (const row of rows) {
    const key = canonicalUrl(row.url);
    const existing = merged.get(key);

    if (!existing) {
      merged.set(key, { ...row });
      continue;
    }

    const clicks = existing.clicks + row.clicks;
    const impressions = existing.impressions + row.impressions;
    merged.set(key, {
      url: existing.url,
      clicks,
      impressions,
      ctr: impressions > 0 ? clicks / impressions : 0,
      position:
        impressions > 0
          ? (existing.position * existing.impressions + row.position * row.impressions) / impressions
          : 0,
    });
  }

  return [...merged.values()];
}

function queryRows(rawQueries = []) {
  return rawQueries.map((row) => ({
    query: row.keys?.[0] ?? "",
    clicks: row.clicks ?? 0,
    impressions: row.impressions ?? 0,
    ctr: row.ctr ?? 0,
    position: row.position ?? 0,
  }));
}

function isBrand(query, brandTerms) {
  const value = String(query ?? "").toLowerCase();
  return brandTerms.some((term) => value.includes(term));
}

/**
 * 把采集结果算成报表结构。
 * @param {object} raw collectGscData 的返回值（或同结构的 fixture）
 */
export function buildReport(raw, { brandTerms = DEFAULTS.brandTerms, sitemapUrls = null, baseUrl = DEFAULTS.baseUrl } = {}) {
  const pages = mergePageRows(pageRows(raw.pages));
  const queries = queryRows(raw.queries);
  const prevPages = mergePageRows(pageRows(raw.prevPages));
  const prevQueries = queryRows(raw.prevQueries);

  const totals = raw.totals ?? summarizeRows(raw.daily ?? []);
  const prevTotals = raw.prevTotals ?? summarizeRows(raw.prevQueries ?? []);

  const prevPageMap = new Map(prevPages.map((page) => [canonicalUrl(page.url), page]));
  const currentPageMap = new Map(pages.map((page) => [canonicalUrl(page.url), page]));

  const opportunities = pages
    .filter(
      (page) =>
        page.impressions >= THRESHOLDS.opportunityMinImpressions &&
        page.ctr <= THRESHOLDS.opportunityMaxCtr &&
        page.position > 0 &&
        page.position <= THRESHOLDS.opportunityMaxPosition,
    )
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, THRESHOLDS.topN)
    .map((page) => ({
      ...page,
      prevClicks: prevPageMap.get(canonicalUrl(page.url))?.clicks ?? null,
    }));

  const opportunityUrls = new Set(opportunities.map((page) => canonicalUrl(page.url)));

  const pushable = pages
    .filter(
      (page) =>
        !opportunityUrls.has(canonicalUrl(page.url)) &&
        page.position >= THRESHOLDS.pushableMinPosition &&
        page.position <= THRESHOLDS.pushableMaxPosition &&
        page.impressions >= THRESHOLDS.pushableMinImpressions,
    )
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, THRESHOLDS.topN)
    .map((page) => ({
      ...page,
      prevClicks: prevPageMap.get(canonicalUrl(page.url))?.clicks ?? null,
    }));

  // 涨跌：当前与上一窗口按 URL 对齐，掉到零的页也会出现在 losses 里
  const deltas = [];
  for (const [key, page] of currentPageMap) {
    const prev = prevPageMap.get(key);
    deltas.push({
      url: page.url,
      clicks: page.clicks,
      prevClicks: prev?.clicks ?? 0,
      delta: page.clicks - (prev?.clicks ?? 0),
      impressions: page.impressions,
      ctr: page.ctr,
      position: page.position,
    });
  }
  for (const [key, prev] of prevPageMap) {
    if (currentPageMap.has(key)) continue;
    deltas.push({
      url: prev.url,
      clicks: 0,
      prevClicks: prev.clicks,
      delta: -prev.clicks,
      impressions: 0,
      ctr: 0,
      position: 0,
    });
  }

  const gains = deltas
    .filter((row) => row.delta > 0)
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 5);
  const losses = deltas
    .filter((row) => row.delta < 0)
    .sort((a, b) => a.delta - b.delta)
    .slice(0, 5);

  const brandRows = queries.filter((row) => isBrand(row.query, brandTerms));
  const nonBrandRows = queries.filter((row) => !isBrand(row.query, brandTerms));
  const brandSummary = summarizeRows(brandRows);
  const nonBrandSummary = summarizeRows(nonBrandRows);

  // GSC 不返回匿名化的长尾查询，所以「查询可见的总量」小于站点总量。
  // 品牌/非品牌的占比必须以可见查询为分母，否则会得出「非品牌只占 52%」这种假结论。
  const visible = {
    clicks: brandSummary.clicks + nonBrandSummary.clicks,
    impressions: brandSummary.impressions + nonBrandSummary.impressions,
  };

  const queryCoverage = {
    ...visible,
    clickShare: totals.clicks > 0 ? visible.clicks / totals.clicks : 0,
    impressionShare: totals.impressions > 0 ? visible.impressions / totals.impressions : 0,
    queryCount: queries.length,
  };

  const brand = {
    terms: brandTerms,
    ...brandSummary,
    clickShare: visible.clicks > 0 ? brandSummary.clicks / visible.clicks : 0,
    impressionShare: visible.impressions > 0 ? brandSummary.impressions / visible.impressions : 0,
    queryCount: brandRows.length,
  };

  const nonBrand = {
    ...nonBrandSummary,
    clickShare: visible.clicks > 0 ? nonBrandSummary.clicks / visible.clicks : 0,
    impressionShare: visible.impressions > 0 ? nonBrandSummary.impressions / visible.impressions : 0,
    queryCount: nonBrandRows.length,
  };

  const topQueries = topBy(nonBrandRows, "clicks", THRESHOLDS.topN);

  const queryOpportunities = nonBrandRows
    .filter(
      (row) => row.impressions >= THRESHOLDS.queryOpportunityMinImpressions && row.ctr <= THRESHOLDS.queryOpportunityMaxCtr,
    )
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, 8);

  // 零曝光对账：sitemap 里有、窗口内页面维度没返回
  let zeroExposure = null;
  let orphanPages = null;
  if (Array.isArray(sitemapUrls)) {
    const sitemapSet = new Set(sitemapUrls.map(canonicalUrl));
    const exposedSet = new Set(pages.map((page) => canonicalUrl(page.url)));

    const missing = sitemapUrls.filter((url) => !exposedSet.has(canonicalUrl(url)));
    zeroExposure = {
      sitemapCount: sitemapUrls.length,
      exposedCount: [...exposedSet].filter((url) => sitemapSet.has(url)).length,
      total: missing.length,
      sample: missing.slice(0, 20),
    };

    orphanPages = pages
      .filter((page) => !sitemapSet.has(canonicalUrl(page.url)))
      .sort((a, b) => b.impressions - a.impressions)
      .slice(0, THRESHOLDS.topN);
  }

  const report = {
    meta: {
      siteUrl: raw.siteUrl,
      startDate: raw.startDate,
      endDate: raw.endDate,
      prevStartDate: raw.prevStartDate,
      prevEndDate: raw.prevEndDate,
      generatedAt: raw.generatedAt ?? new Date().toISOString(),
      days:
        (Date.parse(`${raw.endDate}T00:00:00Z`) - Date.parse(`${raw.startDate}T00:00:00Z`)) / 86_400_000 + 1,
      baseUrl,
      truncated: Boolean(raw.truncated),
    },
    totals,
    prevTotals,
    baseline: null,
    changes: {
      clicks: pctChange(totals.clicks, prevTotals.clicks),
      impressions: pctChange(totals.impressions, prevTotals.impressions),
      ctr: ctrChange(totals.ctr, prevTotals.ctr),
      position: prevTotals.position && totals.position ? totals.position - prevTotals.position : null,
    },
    daily: (raw.daily ?? []).map((row) => ({
      date: row.keys?.[0] ?? "",
      clicks: row.clicks ?? 0,
      impressions: row.impressions ?? 0,
      ctr: row.ctr ?? 0,
      position: row.position ?? 0,
    })),
    opportunities,
    pushable,
    movers: { gains, losses },
    brand,
    nonBrand,
    queryCoverage,
    topQueries,
    queryOpportunities,
    countries: topBy(
      (raw.countries ?? []).map((row) => ({ country: row.keys?.[0] ?? "", ...row })),
      "impressions",
      8,
    ),
    devices: topBy((raw.devices ?? []).map((row) => ({ device: row.keys?.[0] ?? "", ...row })), "clicks", 5),
    zeroExposure,
    orphanPages,
    pageCount: pages.length,
    queryCount: queries.length,
  };

  report.baseline = buildBaseline(report, raw);
  report.verdict = buildVerdict(report);
  report.actions = buildActions(report);

  return report;
}

function buildBaseline(report, raw) {
  const daily = raw?.baseline?.daily ?? [];
  if (daily.length === 0) return null;

  const windowDays = report.meta.days;
  const medianDailyClicks = median(daily.map((row) => row.clicks ?? 0));
  const medianDailyImpressions = median(daily.map((row) => row.impressions ?? 0));
  const currentDailyClicks = windowDays > 0 ? report.totals.clicks / windowDays : 0;
  const currentDailyImpressions = windowDays > 0 ? report.totals.impressions / windowDays : 0;
  const prevDailyClicks = windowDays > 0 ? report.prevTotals.clicks / windowDays : 0;

  return {
    startDate: raw.baseline.startDate,
    endDate: raw.baseline.endDate,
    days: daily.length,
    medianDailyClicks,
    medianDailyImpressions,
    currentDailyClicks,
    currentDailyImpressions,
    prevDailyClicks,
    clickRatio: medianDailyClicks > 0 ? currentDailyClicks / medianDailyClicks : null,
    impressionRatio: medianDailyImpressions > 0 ? currentDailyImpressions / medianDailyImpressions : null,
    prevClickRatio: medianDailyClicks > 0 ? prevDailyClicks / medianDailyClicks : null,
  };
}

function buildVerdict(report) {
  const lines = [];
  const { changes, totals } = report;

  if (changes.clicks !== null) {
    if (changes.clicks >= 0.1) {
      lines.push(`点击 ${num(totals.clicks)}（环比 ${signedPct(changes.clicks)}），是实打实的增长，先确认来自品牌词还是新页。`);
    } else if (changes.clicks <= -0.1) {
      lines.push(`点击 ${num(totals.clicks)}（环比 ${signedPct(changes.clicks)}），先看「页面涨跌」里掉得最多的页是不是改过标题或掉链。`);
    } else {
      lines.push(`点击 ${num(totals.clicks)}（环比 ${signedPct(changes.clicks)}），基本持平。`);
    }
  }

  if (report.baseline && report.baseline.clickRatio !== null && report.baseline.prevClickRatio !== null) {
    const baseline = report.baseline;
    const prevIsSpike = baseline.prevClickRatio >= 1.3;
    const currentIsNormal = baseline.clickRatio >= 0.8 && baseline.clickRatio <= 1.25;
    if (prevIsSpike && currentIsNormal) {
      lines.push(
        `上一窗口日均 ${num(baseline.prevDailyClicks)} 次点击，是 90 天中位数 ${num(baseline.medianDailyClicks)} 的 ${baseline.prevClickRatio.toFixed(1)} 倍；`
          + `当前日均 ${num(baseline.currentDailyClicks)}（${baseline.clickRatio.toFixed(2)}×）已回到基线，别把回落当崩盘。`,
      );
    }
  }

  if (changes.impressions !== null && changes.clicks !== null && changes.impressions >= 0.15 && changes.clicks < 0.05) {
    lines.push("曝光涨、点击没跟上：这是标题/描述或搜索意图不匹配的典型形状，不是内容不够。");
  }

  if (changes.position !== null && changes.position <= -1 && changes.clicks !== null && changes.clicks < 0.05) {
    lines.push("均位前进了但点击没变：摘要没说服人，先改 title/description 再谈加内容。");
  }

  if (report.opportunities.length > 0) {
    lines.push(
      `${report.opportunities.length} 个页曝光多但 CTR 低于 ${pct(THRESHOLDS.opportunityMaxCtr)}（曝光 ≥ ${THRESHOLDS.opportunityMinImpressions}），按曝光排序先改前 3 个。`,
    );
  }

  if (report.zeroExposure && report.zeroExposure.total > 0) {
    lines.push(
      `${report.zeroExposure.total}/${report.zeroExposure.sitemapCount} 个 sitemap URL 窗口内零曝光：先区分「没被收录」和「收录了但排太深」，两者的动作完全不同。`,
    );
  }

  if (report.brand.clickShare > 0.6 && totals.clicks > 0) {
    lines.push(`品牌词占了 ${pct(report.brand.clickShare)} 的点击，非品牌词才是增长空间，别把品牌流量当 SEO 成绩。`);
  }

  return lines;
}

function buildActions(report) {
  const actions = [];
  const baseUrl = report.meta.baseUrl;

  for (const page of report.opportunities.slice(0, 3)) {
    if (page.url.includes("?")) {
      actions.push(
        `把参数页 \`${displayUrl(page.url, baseUrl)}\` 收敛到正式地址（canonical 或内链去掉查询串）：${num(page.impressions)} 次曝光、${pct(page.ctr)} CTR，别再给它单独改标题。`,
      );
    } else {
      actions.push(
        `改写 \`${displayUrl(page.url, baseUrl)}\` 的 title/description：${num(page.impressions)} 次曝光只有 ${pct(page.ctr)} CTR（均位 ${pos(page.position)}）。`,
      );
    }
  }

  for (const page of report.pushable.slice(0, 2)) {
    actions.push(
      `给 \`${displayUrl(page.url, baseUrl)}\` 补 2–3 条站内链接或一段可引用结论：均位 ${pos(page.position)}、曝光 ${num(page.impressions)}，差一点进首页。`,
    );
  }

  if (report.queryOpportunities.length > 0) {
    const query = report.queryOpportunities[0];
    actions.push(
      `确认 \`${cell(query.query)}\` 的承接页：${num(query.impressions)} 次曝光、${num(query.clicks)} 次点击（均位 ${pos(query.position)}），看是排错页还是标题没对上意图。`,
    );
  }

  if (report.movers.losses.length > 0) {
    const worst = report.movers.losses[0];
    actions.push(
      `查 \`${displayUrl(worst.url, baseUrl)}\` 为什么掉 ${num(Math.abs(worst.delta))} 次点击（改标题、掉内链、还是被新页抢了词）。`,
    );
  }

  if (report.zeroExposure && report.zeroExposure.total > 0) {
    actions.push(
      `从零曝光清单里挑 3 条，到 GSC「网址检查」确认是未收录还是仅无曝光；未收录优先修，无曝光优先改选题。`,
    );
  }

  if (actions.length === 0) actions.push("本周没有明显异常，按既定内容排期继续。");

  return actions.slice(0, 6);
}

/* ------------------------------------------------------------------------- */
/* Markdown 渲染                                                               */
/* ------------------------------------------------------------------------- */

export function renderMarkdown(report) {
  const { meta, totals, prevTotals, changes } = report;
  const baseUrl = meta.baseUrl;
  const out = [];

  out.push(`# Search Console 周报 · ${meta.startDate} → ${meta.endDate}`, "");
  out.push(
    `> 属性 \`${meta.siteUrl}\` ｜ 对比窗口 \`${meta.prevStartDate} → ${meta.prevEndDate}\` ｜ 生成于 ${meta.generatedAt}`,
  );
  out.push(`> 站点 ${meta.baseUrl} ｜ 数据源 Search Analytics API（web / final）${meta.truncated ? " ｜ ⚠️ 行数被截断，报表只覆盖前 10 万行" : ""}`, "");

  out.push("## 一句话判断", "");
  for (const line of report.verdict) out.push(`- ${line}`);
  out.push("");

  out.push("## 总览", "");
  out.push("| 指标 | 本窗口 | 上窗口 | 变化 |", "| :--- | ---: | ---: | ---: |");
  out.push(`| 点击 | ${num(totals.clicks)} | ${num(prevTotals.clicks)} | ${signedPct(changes.clicks)} |`);
  out.push(`| 曝光 | ${num(totals.impressions)} | ${num(prevTotals.impressions)} | ${signedPct(changes.impressions)} |`);
  out.push(`| CTR | ${pct(totals.ctr)} | ${pct(prevTotals.ctr)} | ${signedPp(changes.ctr)} |`);
  out.push(`| 均位 | ${pos(totals.position)} | ${pos(prevTotals.position)} | ${signedNum(changes.position)} |`);
  out.push("", "> 均位越小越好，变化列里负数是前进。CTR 变化用百分点（pp），不是百分比。", "");

  out.push("## 90 天基线", "");
  if (!report.baseline) {
    out.push("_本次未采集基线（fixture 或旧数据）。_");
  } else {
    const baseline = report.baseline;
    out.push(
      `基线窗口 ${baseline.startDate} → ${baseline.endDate}（${baseline.days} 天）。环比遇到异常高点时，以这一节为准。`,
      "",
    );
    out.push("| 指标 | 当前日均 | 90 天中位日均 | 比值 |", "| :--- | ---: | ---: | ---: |");
    out.push(
      `| 点击 | ${num(baseline.currentDailyClicks)} | ${num(baseline.medianDailyClicks)} | ${baseline.clickRatio === null ? "—" : `${baseline.clickRatio.toFixed(2)}×`} |`,
    );
    out.push(
      `| 曝光 | ${num(baseline.currentDailyImpressions)} | ${num(baseline.medianDailyImpressions)} | ${baseline.impressionRatio === null ? "—" : `${baseline.impressionRatio.toFixed(2)}×`} |`,
    );
    out.push("");
    if (baseline.prevClickRatio >= 1.3 && baseline.clickRatio <= 1.25) {
      out.push(
        `> 上一窗口日均是基线的 ${baseline.prevClickRatio.toFixed(1)}×，当前已回到 ${baseline.clickRatio.toFixed(2)}×：这是「峰值回落」，不是「流量崩了」。`,
        "",
      );
    }
  }

  out.push("## 每日趋势", "");
  if (report.daily.length === 0) {
    out.push("_本窗口没有返回任何日期数据。_");
  } else {
    out.push("| 日期 | 点击 | 曝光 | CTR | 均位 |", "| :--- | ---: | ---: | ---: | ---: |");
    for (const day of report.daily) {
      out.push(`| ${day.date} | ${num(day.clicks)} | ${num(day.impressions)} | ${pct(day.ctr)} | ${pos(day.position)} |`);
    }
  }
  out.push("");

  out.push("## 机会页：曝光多，点击少", "");
  out.push(
    `筛选条件：曝光 ≥ ${THRESHOLDS.opportunityMinImpressions}、CTR ≤ ${pct(THRESHOLDS.opportunityMaxCtr)}、均位 ≤ ${THRESHOLDS.opportunityMaxPosition}。`,
    "",
  );
  if (report.opportunities.length === 0) {
    out.push("_没有命中条件的页面。_");
  } else {
    out.push("| 页面 | 曝光 | 点击 | CTR | 均位 | 点击环比 |", "| :--- | ---: | ---: | ---: | ---: | ---: |");
    for (const page of report.opportunities) {
      const delta = page.prevClicks === null ? "—" : `${page.clicks - page.prevClicks >= 0 ? "+" : ""}${page.clicks - page.prevClicks}`;
      out.push(
        `| \`${cell(displayUrl(page.url, baseUrl))}\` | ${num(page.impressions)} | ${num(page.clicks)} | ${pct(page.ctr)} | ${pos(page.position)} | ${delta} |`,
      );
    }
  }
  out.push("");

  out.push("## 查询机会：曝光多、几乎没人点", "");
  out.push(
    `筛选条件：非品牌词、曝光 ≥ ${THRESHOLDS.queryOpportunityMinImpressions}、CTR ≤ ${pct(THRESHOLDS.queryOpportunityMaxCtr)}。查询级比页面级更接近「该改哪句标题」。`,
    "",
  );
  if (report.queryOpportunities.length === 0) {
    out.push("_没有命中条件的查询。_");
  } else {
    out.push("| 查询 | 曝光 | 点击 | CTR | 均位 |", "| :--- | ---: | ---: | ---: | ---: |");
    for (const row of report.queryOpportunities) {
      out.push(`| ${cell(row.query)} | ${num(row.impressions)} | ${num(row.clicks)} | ${pct(row.ctr)} | ${pos(row.position)} |`);
    }
  }
  out.push("");

  out.push("## 差一点进首页：均位 8–20", "");
  out.push(
    `筛选条件：均位 ${THRESHOLDS.pushableMinPosition}–${THRESHOLDS.pushableMaxPosition}、曝光 ≥ ${THRESHOLDS.pushableMinImpressions}。`,
    "",
  );
  if (report.pushable.length === 0) {
    out.push("_没有命中条件的页面。_");
  } else {
    out.push("| 页面 | 均位 | 曝光 | 点击 | CTR |", "| :--- | ---: | ---: | ---: | ---: |");
    for (const page of report.pushable) {
      out.push(
        `| \`${cell(displayUrl(page.url, baseUrl))}\` | ${pos(page.position)} | ${num(page.impressions)} | ${num(page.clicks)} | ${pct(page.ctr)} |`,
      );
    }
  }
  out.push("");

  out.push("## 页面涨跌", "");
  const movers = [
    ["涨得最多", report.movers.gains],
    ["掉得最多", report.movers.losses],
  ];
  for (const [title, rows] of movers) {
    out.push(`### ${title}`, "");
    if (rows.length === 0) {
      out.push("_没有数据。_", "");
      continue;
    }
    out.push("| 页面 | 点击 | 上窗口 | 变化 | 曝光 | 均位 |", "| :--- | ---: | ---: | ---: | ---: | ---: |");
    for (const row of rows) {
      out.push(
        `| \`${cell(displayUrl(row.url, baseUrl))}\` | ${num(row.clicks)} | ${num(row.prevClicks)} | ${row.delta >= 0 ? "+" : ""}${num(row.delta)} | ${num(row.impressions)} | ${pos(row.position)} |`,
      );
    }
    out.push("");
  }

  out.push("## 零曝光对账（sitemap vs 实际曝光）", "");
  if (!report.zeroExposure) {
    out.push("_本次运行跳过了 sitemap 对账（--no-sitemap 或 sitemap 读取失败）。_");
  } else {
    out.push(
      `sitemap ${num(report.zeroExposure.sitemapCount)} 条，窗口内至少 1 次曝光 ${num(report.zeroExposure.exposedCount)} 条，**零曝光 ${num(report.zeroExposure.total)} 条**。`,
      "",
    );
    if (report.zeroExposure.total > 0) {
      out.push(`零曝光不等于没收录：可能刚发布还没被抓、可能收录了但 ${report.meta.days} 天内没人搜到。先做网址检查再决定改什么。`, "");
      for (const url of report.zeroExposure.sample) out.push(`- \`${cell(displayUrl(url, baseUrl))}\``);
      if (report.zeroExposure.total > report.zeroExposure.sample.length) {
        out.push(`- …另外 ${report.zeroExposure.total - report.zeroExposure.sample.length} 条见 JSON`);
      }
    }
  }
  out.push("");

  if (report.orphanPages) {
    out.push("## sitemap 之外的曝光页", "");
    if (report.orphanPages.length === 0) {
      out.push("_没有：所有有曝光的页面都在 sitemap 里。_");
    } else {
      out.push("这些 URL 有曝光但不在 sitemap：多半是参数页、重复页或已下线页，会分走抓取预算。", "");
      out.push("| 页面 | 曝光 | 点击 | CTR |", "| :--- | ---: | ---: | ---: |");
      for (const page of report.orphanPages) {
        out.push(`| \`${cell(displayUrl(page.url, baseUrl))}\` | ${num(page.impressions)} | ${num(page.clicks)} | ${pct(page.ctr)} |`);
      }
    }
    out.push("");
  }

  out.push("## 品牌词 vs 非品牌词", "");
  out.push(
    `品牌词表：${report.brand.terms.map((term) => `\`${term}\``).join("、") || "无"}（可用 GSC_BRAND_TERMS 覆盖）。`,
    `查询维度可见 ${num(report.queryCoverage.clicks)} 次点击 / ${num(report.queryCoverage.impressions)} 次曝光，`
      + `占总量的 ${pct(report.queryCoverage.clickShare)} / ${pct(report.queryCoverage.impressionShare)}；`
      + "其余是 GSC 匿名化的长尾查询，无法按词归因。下表占比按「可见查询」算。",
    "",
  );
  out.push("| 类型 | 点击 | 曝光 | CTR | 均位 | 点击占比 |", "| :--- | ---: | ---: | ---: | ---: | ---: |");
  out.push(
    `| 品牌词 | ${num(report.brand.clicks)} | ${num(report.brand.impressions)} | ${pct(report.brand.ctr)} | ${pos(report.brand.position)} | ${pct(report.brand.clickShare)} |`,
  );
  out.push(
    `| 非品牌词 | ${num(report.nonBrand.clicks)} | ${num(report.nonBrand.impressions)} | ${pct(report.nonBrand.ctr)} | ${pos(report.nonBrand.position)} | ${pct(report.nonBrand.clickShare)} |`,
  );
  out.push("");

  out.push("### 非品牌词 Top 10（按点击）", "");
  if (report.topQueries.length === 0) {
    out.push("_没有非品牌词数据。_");
  } else {
    out.push("| 查询 | 点击 | 曝光 | CTR | 均位 |", "| :--- | ---: | ---: | ---: | ---: |");
    for (const row of report.topQueries) {
      out.push(`| ${cell(row.query)} | ${num(row.clicks)} | ${num(row.impressions)} | ${pct(row.ctr)} | ${pos(row.position)} |`);
    }
  }
  out.push("");

  out.push("## 国家与设备", "");
  if (report.countries.length > 0) {
    out.push("| 国家 | 点击 | 曝光 | CTR | 均位 |", "| :--- | ---: | ---: | ---: | ---: |");
    for (const row of report.countries) {
      out.push(`| ${cell(row.country)} | ${num(row.clicks)} | ${num(row.impressions)} | ${pct(row.ctr)} | ${pos(row.position)} |`);
    }
    out.push("");
  }
  if (report.devices.length > 0) {
    out.push("| 设备 | 点击 | 曝光 | CTR | 均位 |", "| :--- | ---: | ---: | ---: | ---: |");
    for (const row of report.devices) {
      out.push(`| ${cell(row.device)} | ${num(row.clicks)} | ${num(row.impressions)} | ${pct(row.ctr)} | ${pos(row.position)} |`);
    }
    out.push("");
  }
  if (report.countries.length === 0 && report.devices.length === 0) out.push("_没有数据。_", "");

  out.push("## 建议动作", "");
  report.actions.forEach((action, index) => out.push(`${index + 1}. ${action}`));
  out.push("");

  out.push("## 口径与误读", "");
  out.push(
    [
      "- 窗口是 `final` 数据，GSC 有 2–3 天延迟；最后几天的 0 通常不是真的掉。",
      "- 均位是「按曝光加权的平均排名」，不是某个关键词的固定位置；一个页有多个词时它只是粗略信号。",
      "- CTR 受品牌词和 SERP 特性（精选摘要、AI 概览）影响，跨站比较没有意义，只跟自己的历史比。",
      `- 零曝光只说明这 ${report.meta.days} 天没人搜到并看到，不等于未收录。`,
      "- 页面维度只返回有曝光的 URL，所以「涨跌」里掉到零的页来自上一窗口的数据。",
      "- 同一 URL 的 `/path` 与 `/path/` 会先合并再比环比：GSC 把它当两行返回，不合并会把「掉了一半」算成「新增」。",
      "- 查询维度不含 GSC 匿名化的长尾，覆盖了多少写在「品牌词」一节；品牌占比只按可见查询算。",
    ].join("\n"),
  );
  out.push("");

  return out.join("\n");
}

/* ------------------------------------------------------------------------- */
/* sitemap 与 CLI                                                              */
/* ------------------------------------------------------------------------- */

function parseSitemapLocs(xml) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/gu)].map((match) => match[1].replace(/&amp;/gu, "&"));
}

export async function loadSitemapUrls(baseUrl, { fetchImpl = fetch, log = () => {} } = {}) {
  const local = path.resolve(process.cwd(), "out/sitemap.xml");
  if (fs.existsSync(local)) {
    log(`sitemap 用本地构建产物：${path.relative(process.cwd(), local)}`);
    return parseSitemapLocs(fs.readFileSync(local, "utf8"));
  }

  const url = `${baseUrl.replace(/\/+$/u, "")}/sitemap.xml`;
  log(`sitemap 用线上地址：${url}`);
  const response = await fetchImpl(url, {
    headers: { "user-agent": "opencodeguide-gsc-report/1.0" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`读取 sitemap 失败：HTTP ${response.status}`);

  const xml = await response.text();
  const locs = parseSitemapLocs(xml);
  if (!xml.includes("<sitemapindex")) return locs;

  const children = await Promise.all(
    locs.slice(0, 5).map(async (child) => {
      const res = await fetchImpl(child, { signal: AbortSignal.timeout(20_000) });
      if (!res.ok) return [];
      return parseSitemapLocs(await res.text());
    }),
  );
  return children.flat();
}

function parseArgs(argv) {
  const options = {
    site: DEFAULTS.site,
    baseUrl: DEFAULTS.baseUrl,
    outDir: DEFAULTS.outDir,
    days: DEFAULT_DAYS,
    end: undefined,
    fixture: undefined,
    saveRaw: undefined,
    sitemap: true,
    check: false,
    quiet: false,
    help: false,
  };

  const args = [...argv];
  while (args.length > 0) {
    const arg = args.shift();
    const [flag, inline] = arg.includes("=") ? arg.split(/=(.*)/su, 2) : [arg, undefined];
    const value = () => {
      if (inline !== undefined) return inline;
      const next = args.shift();
      if (next === undefined) throw new Error(`${flag} 需要一个值`);
      return next;
    };

    switch (flag) {
      case "--site":
        options.site = value();
        break;
      case "--days":
        options.days = Number(value());
        break;
      case "--end":
        options.end = value();
        break;
      case "--out":
        options.outDir = value();
        break;
      case "--base-url":
        options.baseUrl = value().replace(/\/+$/u, "");
        break;
      case "--fixture":
        options.fixture = value();
        break;
      case "--save-raw":
        options.saveRaw = value();
        break;
      case "--no-sitemap":
        options.sitemap = false;
        break;
      case "--check":
        options.check = true;
        break;
      case "--quiet":
        options.quiet = true;
        break;
      case "--help":
      case "-h":
        options.help = true;
        break;
      default:
        throw new Error(`未知参数：${arg}（--help 看用法）`);
    }
  }

  return options;
}

function usage() {
  return [
    "用法：node scripts/seo/gsc-report.mjs [options]",
    "",
    "  --site <url|sc-domain:host>  GSC 属性，默认 GSC_SITE 或 sc-domain:opencodeguide.com",
    "  --days <n>                   窗口天数，默认 28",
    "  --end <YYYY-MM-DD>           窗口结束日，默认今天(UTC)-3 天",
    "  --out <dir>                  产物目录，默认 reports/gsc",
    "  --base-url <url>             站点根地址，默认 GSC_BASE_URL 或 https://opencodeguide.com",
    "  --fixture <file>             从本地 JSON 渲染（不联网）",
    "  --save-raw <file>            另存采集到的原始 JSON",
    "  --no-sitemap                 跳过零曝光对账",
    "  --check                      只验证凭据并列出可见属性",
    "  --quiet                      少打印进度",
    "  -h, --help                   显示本帮助",
    "",
    "凭据：GSC_SERVICE_ACCOUNT_JSON（JSON 字符串）或 GOOGLE_APPLICATION_CREDENTIALS（文件路径）",
  ].join("\n");
}

function writeOutputs(report, raw, { outDir }) {
  const absDir = path.resolve(process.cwd(), outDir);
  fs.mkdirSync(absDir, { recursive: true });

  const markdownPath = path.join(absDir, `${report.meta.endDate}.md`);
  const jsonPath = path.join(absDir, `${report.meta.endDate}.json`);

  fs.writeFileSync(markdownPath, `${renderMarkdown(report)}\n`, "utf8");

  // JSON 里的 raw 只留按曝光排序的前 1000 行，避免仓库每周被几 MB 撑大
  const rawQueries = topBy(raw.queries ?? [], "impressions", 1000);
  const rawPages = topBy(raw.pages ?? [], "impressions", 1000);

  const payload = {
    meta: report.meta,
    changes: report.changes,
    baseline: report.baseline,
    totals: report.totals,
    prevTotals: report.prevTotals,
    brand: report.brand,
    nonBrand: report.nonBrand,
    queryCoverage: report.queryCoverage,
    opportunities: report.opportunities,
    pushable: report.pushable,
    movers: report.movers,
    zeroExposure: report.zeroExposure,
    orphanPages: report.orphanPages,
    daily: report.daily,
    countries: report.countries,
    devices: report.devices,
    topQueries: report.topQueries,
    queryOpportunities: report.queryOpportunities,
    raw: { queries: rawQueries, pages: rawPages, prevQueries: raw.prevQueries ?? [], prevPages: raw.prevPages ?? [] },
  };

  fs.writeFileSync(jsonPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  return { markdownPath, jsonPath };
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`✖ ${error.message}`);
    process.exit(1);
  }

  if (options.help) {
    console.log(usage());
    return;
  }

  const log = options.quiet ? () => {} : (message) => console.log(message);
  const startedAt = Date.now();

  try {
    if (options.check) {
      const account = credentialsFromEnv();
      if (!account) {
        console.error("✖ 没有凭据：设置 GSC_SERVICE_ACCOUNT_JSON 或 GOOGLE_APPLICATION_CREDENTIALS");
        process.exit(2);
      }
      const client = createClient(account);
      const sites = await client.sites();
      console.log(`✓ 凭据可用：${account.client_email}（项目 ${account.project_id ?? "未知"}）`);
      if (sites.length === 0) {
        console.log("⚠️ 这个服务账号还看不到任何 GSC 属性：去 Search Console → 设置 → 用户和权限，把上面的邮箱加进去。");
      } else {
        console.log("可见属性：");
        for (const site of sites) console.log(`  · ${site.siteUrl}  [${site.permissionLevel}]`);
      }
      const wanted = normalizeSiteUrl(options.site);
      if (sites.length > 0 && !sites.some((site) => site.siteUrl === wanted)) {
        console.log(`⚠️ --site 指定的 ${wanted} 不在列表里，按上面的写法改 GSC_SITE。`);
      }
      return;
    }

    let raw;
    if (options.fixture) {
      const fixturePath = path.resolve(process.cwd(), options.fixture);
      if (!fs.existsSync(fixturePath)) throw new GscError(`fixture 不存在：${options.fixture}`);
      raw = JSON.parse(fs.readFileSync(fixturePath, "utf8"));
      log(`使用 fixture：${options.fixture}（窗口 ${raw.startDate} → ${raw.endDate}）`);
    } else {
      const account = credentialsFromEnv();
      if (!account) {
        console.error(
          [
            "✖ 没有 GSC 凭据。",
            "",
            "本地：export GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json",
            "CI：  secrets.GSC_SERVICE_ACCOUNT_JSON = 服务账号 JSON 全文",
            "诊断：npm run seo:gsc -- --check",
            "步骤：docs/seo/gsc-weekly-report.md",
          ].join("\n"),
        );
        process.exit(2);
      }
      const client = createClient(account);
      raw = await collectGscData(client, {
        siteUrl: options.site,
        days: options.days,
        endDate: options.end,
        log,
      });
    }

    let sitemapUrls = null;
    if (options.sitemap) {
      try {
        sitemapUrls = await loadSitemapUrls(options.baseUrl, { log });
      } catch (error) {
        console.warn(`⚠️ 跳过零曝光对账：${error.message}`);
      }
    }

    const report = buildReport(raw, {
      brandTerms: DEFAULTS.brandTerms,
      sitemapUrls,
      baseUrl: options.baseUrl,
    });

    if (options.saveRaw) {
      const rawPath = path.resolve(process.cwd(), options.saveRaw);
      fs.mkdirSync(path.dirname(rawPath), { recursive: true });
      fs.writeFileSync(rawPath, `${JSON.stringify(raw, null, 2)}\n`, "utf8");
      log(`原始数据 → ${path.relative(process.cwd(), rawPath)}`);
    }

    const { markdownPath, jsonPath } = writeOutputs(report, raw, { outDir: options.outDir });

    console.log("");
    console.log(report.verdict.map((line) => `· ${line}`).join("\n"));
    console.log("");
    console.log(`✓ 报表 ${path.relative(process.cwd(), markdownPath)}`);
    console.log(`✓ 数据 ${path.relative(process.cwd(), jsonPath)}`);
    console.log(`✓ 用时 ${((Date.now() - startedAt) / 1000).toFixed(1)}s（页面 ${report.pageCount} / 查询 ${report.queryCount}）`);
  } catch (error) {
    if (error instanceof GscError) {
      console.error(`✖ ${error.message}`);
      process.exit(1);
    }
    console.error(`✖ ${error.stack || error.message}`);
    process.exit(1);
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) await main();
