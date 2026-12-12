#!/usr/bin/env node
/**
 * 内容更新审计：把「上游官网内容是否变了」和「我们有多少流量」放到同一张清单里。
 * ---------------------------------------------------------------------------
 * 数据来源：
 *   1. scripts/docs-sync/page-map.json   —— 上游 slug → 本地 URL 的唯一映射
 *   2. .upstream/manifest.json           —— 上次抓取的上游 blob sha 快照
 *   3. .upstream/processed.json          —— 我们最后一次同步/翻译时的上游 sha
 *   4. reports/gsc/<日期>.json           —— 最新一期 Search Console 周报
 *
 * 判定：
 *   上游 sha ≠ 已同步 sha → 该页在上游已经变了，我们的译文/正文可能过时。
 *   再按曝光排序：有人看的过期页先修，没人看的排队。
 *
 * 用法：
 *   npm run content:audit                 # 用本地快照（离线）
 *   npm run content:audit:refresh         # 先查 GitHub 当前 sha，再审计（推荐）
 *   node scripts/content/audit.mjs --gsc reports/gsc/2026-11-28.json --out reports/content-audit
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { enumerateDocs } from "../docs-sync/tree.mjs";
import { createClient, credentialsFromEnv } from "../seo/gsc-client.mjs";
import { canonicalUrl } from "../seo/gsc-report.mjs";

const ROOT = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));
const PAGE_MAP_PATH = path.join(ROOT, "scripts/docs-sync/page-map.json");
const UPSTREAM_DIR = path.join(ROOT, ".upstream");
const BASE_URL = "https://opencodeguide.com";

export const TIER_LABELS = {
  P0: "上游已变 + 有曝光（先做这些）",
  P1: "上游已变 + 暂无曝光（排队）",
  P2: "CTR 明显低于该位置的期望（标题/摘要）",
  P3: "均位 8–20（差一点进首页）",
  P4: "本地 120 天未更新（有曝光）",
  P5: "流量明显下滑（点击 ≤ 上窗口 70% 或曝光腰斩）",
};

/**
 * 按位置估算的期望 CTR（业界经验曲线，只用于发现「异常低」而不是做预测）。
 * 第 1 页给到 1–10 名，第 2 页统一 1%，更深的按 0.5% 兜底。
 */
const EXPECTED_CTR_BY_POSITION = [0.28, 0.15, 0.1, 0.07, 0.05, 0.04, 0.03, 0.025, 0.02, 0.015];

export function expectedCtr(position) {
  const value = Number(position);
  if (!Number.isFinite(value) || value <= 0) return null;
  if (value <= 10) {
    const index = Math.min(10, Math.max(1, Math.round(value))) - 1;
    return EXPECTED_CTR_BY_POSITION[index];
  }
  return value <= 20 ? 0.01 : 0.005;
}

const THRESHOLDS = {
  p0MinImpressions: 100,
  p2MinImpressions: 100,
  p2CtrRatio: 0.5,
  p3MinImpressions: 50,
  p3MinPosition: 8,
  p3MaxPosition: 20,
  p4MinImpressions: 50,
  p4StaleDays: 120,
  // 流量下滑：上一窗口至少 50 次点击，且本窗口掉到 70% 以下
  p5MinPrevClicks: 50,
  p5MaxClickRatio: 0.7,
  // 或者曝光腰斩（上一窗口 ≥ 500）
  p5MinPrevImpressions: 500,
  p5MaxImpressionRatio: 0.6,
};

/* ------------------------------------------------------------------------- */
/* 纯函数：便于离线测试                                                        */
/* ------------------------------------------------------------------------- */

/**
 * 把「每页的主查询」聚合成「一个查询被几个自己的页面争抢」。
 * @param {Array<{url:string, queries:Array<{query:string,clicks:number,impressions:number,position:number}>}>} pageQueries
 */
export function buildCannibalization(pageQueries = [], { minImpressions = 20, minPages = 2 } = {}) {
  const byQuery = new Map();

  for (const page of pageQueries) {
    for (const row of page.queries ?? []) {
      if (!row.query) continue;
      if (!byQuery.has(row.query)) byQuery.set(row.query, []);
      byQuery.get(row.query).push({
        url: page.url,
        clicks: row.clicks ?? 0,
        impressions: row.impressions ?? 0,
        position: row.position ?? 0,
      });
    }
  }

  return [...byQuery.entries()]
    .map(([query, pages]) => ({
      query,
      totalImpressions: pages.reduce((sum, page) => sum + page.impressions, 0),
      pages: [...pages].sort((a, b) => b.impressions - a.impressions),
    }))
    .filter((row) => row.pages.length >= minPages && row.totalImpressions >= minImpressions)
    .sort((a, b) => b.totalImpressions - a.totalImpressions);
}

/**
 * canonical 自检：页面级 canonical 必须自指，否则会继承 layout 的站点级 canonical，
 * 或者把权重送给外部域名。跨页指向（合并意图）单独提示，不当作错误。
 */
export function checkCanonical({ route, canonical, baseUrl = BASE_URL }) {
  const norm = (value) => (String(value).replace(/\/+$/u, "") || "/");

  if (!canonical) {
    return { severity: "error", reason: "页面没有 canonical（会继承 layout 的站点级 canonical）" };
  }

  if (/^https?:\/\//u.test(canonical)) {
    let url;
    try {
      url = new URL(canonical);
    } catch {
      return { severity: "error", reason: `canonical 不是合法 URL：${canonical}` };
    }
    const base = new URL(baseUrl);
    if (url.host !== base.host) {
      return { severity: "error", reason: `canonical 指向外部域名 ${url.host}` };
    }
    if (norm(url.pathname) !== norm(route)) {
      return { severity: "error", reason: `canonical 指向本站其他路由 ${url.pathname}` };
    }
    return null;
  }

  if (!canonical.startsWith("/")) {
    return { severity: "error", reason: `canonical 既不是绝对 URL 也不是站内路径：${canonical}` };
  }

  if (norm(canonical) === norm(route)) return null;

  return {
    severity: "info",
    reason: `canonical 指向 ${canonical}（合并去重意图，需人工确认是否仍然成立）`,
  };
}

/** 从 metadata 块里取一个字符串字段：手动扫描引号，避免字段值里含反引号时被正则截断 */
export function extractMetadataField(block, key) {
  const at = block.indexOf(`${key}:`);
  if (at < 0) return null;

  let cursor = at + key.length + 1;
  while (cursor < block.length && /\s/u.test(block[cursor])) cursor += 1;

  const quote = block[cursor];
  if (quote !== '"' && quote !== "'" && quote !== "`") return null;

  let value = "";
  for (cursor += 1; cursor < block.length; cursor += 1) {
    const char = block[cursor];
    if (char === "\\") {
      value += block[cursor + 1] ?? "";
      cursor += 1;
      continue;
    }
    if (char === quote) return value;
    value += char;
  }
  return null;
}

/** 扫 app/ 下所有 page.mdx 的 metadata，产出 canonical 问题清单 */
export function auditMetadata(sourceIndex, { root = ROOT } = {}) {
  const items = [];
  const quality = [];
  const titles = [];
  const descriptions = [];

  for (const entry of sourceIndex.values()) {
    if (!entry.file || !entry.file.startsWith("app/") || !entry.file.endsWith(".mdx")) continue;

    let source;
    try {
      source = fs.readFileSync(path.join(root, entry.file), "utf8");
    } catch {
      continue;
    }

    const block = /export const metadata = \{[\s\S]*?\n\}/u.exec(source)?.[0] ?? "";
    const canonical = extractMetadataField(block, "canonical");
    const title = extractMetadataField(block, "title");
    const description = extractMetadataField(block, "description");
    const problem = checkCanonical({ route: entry.route, canonical });

    if (problem) {
      items.push({
        file: entry.file,
        route: entry.route,
        canonical,
        severity: problem.severity,
        reason: problem.reason,
      });
    }

    if (title) titles.push({ route: entry.route, value: title });
    if (description) descriptions.push({ route: entry.route, value: description });

    if (!description) {
      quality.push({ route: entry.route, severity: "error", reason: "缺少 description" });
    }
    if (title && title.length > 65) {
      quality.push({ route: entry.route, severity: "info", reason: `title 过长（${title.length} 字符）` });
    }
    if (description && description.length > 165) {
      quality.push({ route: entry.route, severity: "info", reason: `description 过长（${description.length} 字符）` });
    }
  }

  const seen = new Map();
  for (const row of titles) {
    const key = row.value.toLowerCase().replace(/\s+/gu, " ").trim();
    if (!seen.has(key)) seen.set(key, []);
    seen.get(key).push(row.route);
  }
  for (const routes of seen.values()) {
    if (routes.length < 2) continue;
    for (const route of routes) {
      quality.push({ route, severity: "info", reason: `title 与其他 ${routes.length - 1} 个页面重复` });
    }
  }

  return {
    items,
    errors: items.filter((item) => item.severity === "error"),
    infos: items.filter((item) => item.severity === "info"),
    quality,
  };
}

/** 从 MDX 里提取站内链接（markdown 与 JSX href） */
export function extractInternalLinks(source) {
  const links = new Set();
  for (const match of source.matchAll(/\]\(\s*(\/[^)\s]+)\s*\)/gu)) links.add(match[1]);
  for (const match of source.matchAll(/href=["'](\/[^"']+)["']/gu)) links.add(match[1]);
  return [...links];
}

/**
 * 站内链接自检：npm run build 只校验 zh docs 的内链，文章/技能页的链接没人管。
 * 动态路由（课程课时）按前缀放行。
 */
export function auditLinks(sourceIndex, { root = ROOT, baseUrl = BASE_URL } = {}) {
  const routes = new Set(sourceIndex.keys());
  const allowedPrefixes = ["/zh/courses/", "/en/courses/"];
  const allowedExact = new Set(["/sitemap.xml", "/robots.txt", "/search.json", "/ads.txt", "/favicon.ico"]);
  const broken = [];

  for (const entry of sourceIndex.values()) {
    if (!entry.file?.startsWith("app/") || !entry.file.endsWith(".mdx")) continue;

    let source;
    try {
      source = fs.readFileSync(path.join(root, entry.file), "utf8");
    } catch {
      continue;
    }

    for (const raw of extractInternalLinks(source)) {
      const link = raw.split("#")[0].split("?")[0];
      if (!link || link === "/") continue;
      if (allowedExact.has(link)) continue;
      if (allowedPrefixes.some((prefix) => link.startsWith(prefix))) continue;

      const key = canonicalUrl(`${baseUrl}${link}`);
      if (!routes.has(key)) broken.push({ file: entry.file, route: entry.route, link });
    }
  }

  return broken;
}

export function daysBetween(fromIso, toIso) {
  if (!fromIso || !toIso) return null;
  const from = Date.parse(`${String(fromIso).slice(0, 10)}T00:00:00Z`);
  const to = Date.parse(`${String(toIso).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(from) || Number.isNaN(to)) return null;
  return Math.round((to - from) / 86_400_000);
}

/** 从 GSC 报表里按归一化 URL 找页面指标（兼容尾斜杠、index.html、主机大小写） */
/** 合并同一个页面（含 #anchor 变体）的两行：点击/曝光相加，CTR 重算，均位按曝光加权 */
function mergeMetrics(a, b) {
  const clicks = a.clicks + b.clicks;
  const impressions = a.impressions + b.impressions;
  const weighted = a.position * a.impressions + b.position * b.impressions;
  return {
    clicks,
    impressions,
    ctr: impressions > 0 ? clicks / impressions : 0,
    position: impressions > 0 ? weighted / impressions : 0,
  };
}

/**
 * 把 GSC 的页面行按归一化 URL 建成索引。
 * GSC 会把 `#section` 当成独立 URL 返回，必须合并而不是覆盖，否则主页面会被最后一条
 * 锚点记录顶掉（实测：19,147 曝光的页被 25 曝光的锚点行覆盖，误判成零点击）。
 */
export function indexGscPages(rows = []) {
  const index = new Map();
  for (const row of rows) {
    const key = canonicalUrl(row.keys?.[0] ?? "");
    const metrics = {
      clicks: row.clicks ?? 0,
      impressions: row.impressions ?? 0,
      ctr: row.ctr ?? 0,
      position: row.position ?? 0,
    };
    const existing = index.get(key);
    index.set(key, existing ? mergeMetrics(existing, metrics) : metrics);
  }
  return index;
}

export function buildTrend(current, previous) {
  if (!current || !previous) return null;
  return {
    clickDelta: current.clicks - previous.clicks,
    clickRatio: previous.clicks > 0 ? current.clicks / previous.clicks : null,
    impressionDelta: current.impressions - previous.impressions,
    impressionRatio: previous.impressions > 0 ? current.impressions / previous.impressions : null,
  };
}

/** localInfo 既支持 Map（canonical → info），也支持测试里直接传 { '/zh/docs/x': info } */
export function normalizeLocalInfo(localInfo, baseUrl = BASE_URL) {
  if (localInfo instanceof Map) return new Map(localInfo);
  const map = new Map();
  for (const [key, value] of Object.entries(localInfo ?? {})) {
    const url = key.startsWith("http") ? key : `${baseUrl}${key}`;
    map.set(canonicalUrl(url), value);
  }
  return map;
}

export function lookupLocalInfo(localInfo, localUrl, baseUrl = BASE_URL) {
  const url = localUrl.startsWith("http") ? localUrl : `${baseUrl}${localUrl}`;
  return localInfo.get(canonicalUrl(url)) ?? {};
}

export function lookupGscPage(gsc, localUrl, baseUrl = BASE_URL) {
  if (!gsc?.raw?.pages?.length) return null;
  const target = canonicalUrl(localUrl.startsWith("http") ? localUrl : `${baseUrl}${localUrl}`);

  let result = null;
  for (const row of gsc.raw.pages) {
    if (canonicalUrl(row.keys?.[0] ?? "") !== target) continue;
    const metrics = {
      clicks: row.clicks ?? 0,
      impressions: row.impressions ?? 0,
      ctr: row.ctr ?? 0,
      position: row.position ?? 0,
    };
    result = result ? mergeMetrics(result, metrics) : metrics;
  }
  return result;
}

/** 法务/联系页不是内容资产：即使有曝光，也不该进 P2/P4 的待办 */
const NON_CONTENT_ROUTES = new Set(["/contact/", "/privacy/", "/refund-policy/", "/zh/refund-policy/"]);

export function isNonContentRoute(localUrl) {
  const path = String(localUrl ?? "").split("?")[0];
  const normalized = path.endsWith("/") ? path : `${path}/`;
  return NON_CONTENT_ROUTES.has(normalized);
}

function tierFor(row, staleDays) {
  const impressions = row.gsc?.impressions ?? 0;

  if (row.removedUpstream) return null;
  if (isNonContentRoute(row.localUrl)) return null;
  if (row.upstreamChanged || row.neverSynced) {
    return impressions >= THRESHOLDS.p0MinImpressions ? "P0" : "P1";
  }
  if (row.trend) {
    const prevClicks = row.prevGsc?.clicks ?? 0;
    const prevImpressions = row.prevGsc?.impressions ?? 0;
    const clickCollapse = prevClicks >= THRESHOLDS.p5MinPrevClicks
      && row.trend.clickRatio !== null
      && row.trend.clickRatio <= THRESHOLDS.p5MaxClickRatio;
    const impressionCollapse = prevImpressions >= THRESHOLDS.p5MinPrevImpressions
      && row.trend.impressionRatio !== null
      && row.trend.impressionRatio <= THRESHOLDS.p5MaxImpressionRatio;
    if (clickCollapse || impressionCollapse) return "P5";
  }
  if (impressions >= THRESHOLDS.p2MinImpressions && row.expectedCtr) {
    // 均位 8 的 1% CTR 和均位 3 的 1% CTR 是两种问题，只在「明显低于该位置」时进 P2
    if ((row.gsc?.ctr ?? 0) <= row.expectedCtr * THRESHOLDS.p2CtrRatio) return "P2";
  }
  if (
    impressions >= THRESHOLDS.p3MinImpressions &&
    (row.gsc?.position ?? 0) >= THRESHOLDS.p3MinPosition &&
    (row.gsc?.position ?? 0) <= THRESHOLDS.p3MaxPosition
  ) {
    return "P3";
  }
  if (staleDays !== null && staleDays >= THRESHOLDS.p4StaleDays && impressions >= THRESHOLDS.p4MinImpressions) {
    return "P4";
  }
  return null;
}

/**
 * @param {object} input
 * @param {object} input.pageMap      page-map.json
 * @param {object} input.manifest     .upstream/manifest.json
 * @param {object} input.processed    .upstream/processed.json
 * @param {object|null} input.currentShas  实时上游 sha（slug → {sha}），不看快照
 * @param {object|null} input.gsc     最新 GSC 报表
 * @param {Map|object} input.localInfo  本地 URL → {file, lastModified}
 * @param {string} input.today        YYYY-MM-DD
 */
export function buildAudit({ pageMap, manifest, processed, currentShas = null, gsc = null, localInfo = {}, today }) {
  const upstream = currentShas ?? manifest?.files ?? {};
  const local = normalizeLocalInfo(localInfo);
  const currentPages = indexGscPages(gsc?.raw?.pages);
  const previousPages = indexGscPages(gsc?.raw?.prevPages);
  const rows = [];
  const skippedExternal = [];
  const covered = new Set();

  const attachMetrics = (row, localUrl) => {
    const key = canonicalUrl(localUrl.startsWith("http") ? localUrl : `${BASE_URL}${localUrl}`);
    row.gsc = currentPages.get(key) ?? null;
    row.prevGsc = previousPages.get(key) ?? null;
    row.trend = buildTrend(row.gsc, row.prevGsc);
    row.expectedCtr = expectedCtr(row.gsc?.position);
    if (row.gsc || row.prevGsc) covered.add(key);
    return row;
  };

  for (const [slug, mapping] of Object.entries(pageMap?.pages ?? {})) {
    if (!mapping || mapping.action === "defer" || mapping.action === "legacy") continue;

    const localUrl = mapping.localUrl ?? "";
    if (/^https?:\/\//u.test(localUrl)) {
      skippedExternal.push({ slug, localUrl });
      continue;
    }

    const upstreamEntry = upstream[slug];
    const syncedSha = processed?.[slug]?.upstreamSha ?? null;
    const info = lookupLocalInfo(local, localUrl);
    const staleDays = daysBetween(info.lastModified, today);

    const row = {
      slug,
      localUrl,
      titleZh: mapping.titleZh ?? slug,
      action: mapping.action,
      source: "docs",
      localFile: info.file ?? null,
      lastModified: info.lastModified ?? null,
      syncedAt: processed?.[slug]?.processedAt ?? null,
      syncedSha,
      upstreamSha: upstreamEntry?.sha ?? null,
      removedUpstream: !upstreamEntry,
      neverSynced: !syncedSha,
      upstreamChanged: Boolean(upstreamEntry) && upstreamEntry.sha !== syncedSha,
      staleDays,
    };

    attachMetrics(row, localUrl);

    row.reasons = [];
    if (row.removedUpstream) row.reasons.push("上游已删除");
    if (row.neverSynced && !row.removedUpstream) row.reasons.push("从未同步");
    if (row.upstreamChanged) row.reasons.push("上游内容已变");
    if (row.gsc) row.reasons.push(`曝光 ${row.gsc.impressions} / 点击 ${row.gsc.clicks}`);

    row.priority = tierFor(row, staleDays);
    rows.push(row);
  }

  const docsRows = rows.length;

  // 站点其余有流量的页面（文章 / skills / 课程）：没有上游 sha，靠趋势与本地日期排序
  const siteRows = [];
  for (const [key, metrics] of currentPages) {
    if (covered.has(key)) continue;

    const url = new URL(key);
    // 展示用保留尾斜杠（站点 trailingSlash: true），带查询串的保持原样
    const pathname = url.search || url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
    const localUrl = `${pathname}${url.search}`;
    const info = lookupLocalInfo(local, localUrl);
    const staleDays = daysBetween(info.lastModified, today);
    const previous = previousPages.get(key) ?? null;
    const trend = buildTrend(metrics, previous);

    const row = {
      slug: null,
      localUrl,
      titleZh: info.title ?? localUrl,
      action: "site",
      source: "site",
      localFile: info.file ?? null,
      lastModified: info.lastModified ?? null,
      syncedAt: null,
      syncedSha: null,
      upstreamSha: null,
      removedUpstream: false,
      neverSynced: false,
      upstreamChanged: false,
      staleDays,
      gsc: metrics,
      prevGsc: previous,
      trend,
      expectedCtr: expectedCtr(metrics.position),
    };

    row.reasons = [`曝光 ${metrics.impressions} / 点击 ${metrics.clicks}`];
    if (trend && trend.clickRatio !== null && trend.clickRatio <= THRESHOLDS.p5MaxClickRatio) {
      row.reasons.push(`点击掉到上窗口的 ${(trend.clickRatio * 100).toFixed(0)}%`);
    }
    if (trend && trend.impressionRatio !== null && trend.impressionRatio <= THRESHOLDS.p5MaxImpressionRatio) {
      row.reasons.push(`曝光掉到上窗口的 ${(trend.impressionRatio * 100).toFixed(0)}%`);
    }
    if (!info.file) row.reasons.push("未找到源文件");

    row.priority = tierFor(row, staleDays);
    siteRows.push(row);
  }

  rows.push(...siteRows);

  const count = (tier) => rows.filter((row) => row.priority === tier).length;
  const changed = rows.filter((row) => row.upstreamChanged);
  const exposedChanged = changed.filter((row) => (row.gsc?.impressions ?? 0) > 0);
  const removed = rows.filter((row) => row.removedUpstream);

  const upstreamSlugs = currentShas
    ? Object.keys(currentShas).filter((key) => !key.startsWith("__"))
    : Object.keys(upstream);

  const newUpstream = currentShas
    ? upstreamSlugs
        .filter((slug) => !pageMap?.pages?.[slug])
        .map((slug) => ({ slug, sha: currentShas[slug]?.sha ?? null }))
    : [];

  const deferred = upstreamSlugs
    .filter((slug) => pageMap?.pages?.[slug]?.action === "defer")
    .map((slug) => ({ slug, titleZh: pageMap.pages[slug].titleZh ?? slug }));

  const structureWarning =
    currentShas && rows.length > 0 && removed.length === rows.length
      ? "上游 contentPath 下没匹配到任何已映射页面：目录结构可能变了，先确认 page-map.json 的 upstream.contentPath"
      : null;

  const official = currentShas?.__locales
    ? Object.entries(currentShas.__locales)
        .map(([locale, count]) => ({
          locale,
          count,
          overlap: (currentShas.__localeSlugs?.[locale] ?? []).filter(
            (slug) => pageMap?.pages?.[slug] && pageMap.pages[slug].action !== "defer",
          ).length,
        }))
        .sort((a, b) => (a.locale === "zh" ? -1 : b.locale === "zh" ? 1 : b.count - a.count))
    : null;

  return {
    meta: {
      generatedAt: new Date().toISOString(),
      today,
      upstream: {
        repo: pageMap?.upstream?.repo ?? "anomalyco/opencode",
        branch: pageMap?.upstream?.branch ?? "dev",
        snapshotCommit: manifest?.commitSha ?? null,
        snapshotFetchedAt: manifest?.fetchedAt ?? null,
        liveCommit: currentShas ? currentShas.__commit ?? null : null,
        source: currentShas ? "live" : "snapshot",
      },
      gsc: gsc?.meta
        ? { startDate: gsc.meta.startDate, endDate: gsc.meta.endDate, reportEndDate: gsc.meta.endDate }
        : null,
      contentPath: currentShas?.__contentPath ?? pageMap?.upstream?.contentPath ?? null,
      contentPathDetected: Boolean(currentShas?.__detected),
      structureWarning,
      officialLocales: official,
      newUpstream,
      deferred,
      externalSkipped: skippedExternal.length,
    },
    stats: {
      mapped: docsRows,
      sitePages: siteRows.length,
      withTraffic: currentPages.size,
      noSource: siteRows.filter((row) => !row.localFile).length,
      changed: changed.length,
      exposedChanged: exposedChanged.length,
      exposedChangedImpressions: exposedChanged.reduce((sum, row) => sum + (row.gsc?.impressions ?? 0), 0),
      removed: removed.length,
      newUpstream: newUpstream.length,
      deferred: deferred.length,
      neverSynced: rows.filter((row) => row.neverSynced && !row.removedUpstream).length,
      P0: count("P0"),
      P1: count("P1"),
      P2: count("P2"),
      P3: count("P3"),
      P4: count("P4"),
      P5: count("P5"),
    },
    rows,
    removed,
    external: skippedExternal,
  };
}

/* ------------------------------------------------------------------------- */
/* Markdown                                                                    */
/* ------------------------------------------------------------------------- */

const num = (value) => new Intl.NumberFormat("en-US").format(Math.round(value ?? 0));
const pct = (value) => `${((value ?? 0) * 100).toFixed(2)}%`;
const pos = (value) => (value ? value.toFixed(1) : "—");

function cell(value) {
  return String(value ?? "")
    .replace(/\|/gu, "\\|")
    .replace(/`/gu, "'")
    .replace(/\s+/gu, " ")
    .trim();
}

function gscCells(row) {
  if (!row.gsc) return ["—", "—", "—", "—"];
  return [num(row.gsc.impressions), num(row.gsc.clicks), pct(row.gsc.ctr), pos(row.gsc.position)];
}

function syncBadge(row) {
  if (row.removedUpstream) return "已删除";
  if (row.neverSynced) return "从未同步";
  if (row.upstreamChanged) return "已变";
  return "已同步";
}

function syncCommand(slug) {
  return `npm run docs:sync -- --only ${slug}`;
}

export function renderAuditMarkdown(audit) {
  const { meta, stats } = audit;
  const out = [];

  const upstreamLabel = meta.upstream.source === "live"
    ? `实时（dev @ ${String(meta.upstream.liveCommit ?? "").slice(0, 7)}）`
    : `快照（${String(meta.upstream.snapshotCommit ?? "").slice(0, 7)}，抓取于 ${meta.upstream.snapshotFetchedAt ?? "未知"}）`;

  out.push(`# 内容更新审计 · ${meta.today}`, "");
  out.push(`> 上游 ${meta.upstream.repo}@${meta.upstream.branch}：${upstreamLabel}`);
  if (meta.gsc) out.push(`> 流量窗口：${meta.gsc.startDate} → ${meta.gsc.endDate}（Search Console）`);
  out.push(`> 判定：上游 ${"`sha`"} ≠ 已同步 ${"`sha`"} 视为过时；站点页没有上游源，按趋势与本地日期排序。`, "");

  out.push("## 摘要", "");
  out.push(`- 映射页面 **${stats.mapped}** 个（外部跳转 ${meta.externalSkipped} 个已跳过）`);
  out.push(
    `- 上游已变 **${stats.changed}** 个，其中 **${stats.exposedChanged}** 个有曝光（合计 ${num(stats.exposedChangedImpressions)} 次曝光）`,
  );
  out.push(`- 从未同步 **${stats.neverSynced}** 个；上游已删除 **${stats.removed}** 个`);
  out.push(`- 上游新增但未启用 **${stats.newUpstream}** 个；page-map 里 defer **${stats.deferred}** 个`);
  out.push(`- 全站有曝光页面 **${stats.withTraffic}** 个：docs 映射 ${stats.mapped}，其余 ${stats.sitePages}（其中 ${stats.noSource} 个未找到源文件）`);
  out.push(
    `- 分层：P0 ${stats.P0} / P1 ${stats.P1} / P5 ${stats.P5} / P2 ${stats.P2} / P3 ${stats.P3} / P4 ${stats.P4}`,
  );
  if (meta.upstream.source === "snapshot") {
    out.push(`- ⚠️ 本次用的是 ${meta.upstream.snapshotFetchedAt ?? "旧"} 的快照；加 \`--refresh\` 才能看到「现在」的上游。`);
  }
  if (meta.structureWarning) {
    out.push(`- ⚠️ **${meta.structureWarning}**`);
  }
  if (meta.contentPathDetected) {
    out.push(`- 注：配置的 contentPath 已失效，本次自动探测为 \`${meta.contentPath}\``);
  }
  out.push("");

  const p0 = audit.rows.filter((row) => row.priority === "P0").sort((a, b) => (b.gsc?.impressions ?? 0) - (a.gsc?.impressions ?? 0));
  const p1 = audit.rows.filter((row) => row.priority === "P1").sort((a, b) => a.slug.localeCompare(b.slug));
  const p2 = audit.rows.filter((row) => row.priority === "P2").sort((a, b) => (b.gsc?.impressions ?? 0) - (a.gsc?.impressions ?? 0));
  const p3 = audit.rows.filter((row) => row.priority === "P3").sort((a, b) => (b.gsc?.impressions ?? 0) - (a.gsc?.impressions ?? 0));
  const p4 = audit.rows.filter((row) => row.priority === "P4").sort((a, b) => b.staleDays - a.staleDays);

  out.push(`## ${TIER_LABELS.P0}（${p0.length}）`, "");
  if (p0.length === 0) {
    out.push("_没有：上游没有变化，或变化的页都没流量。_");
  } else {
    out.push("| 页面 | 曝光 | 点击 | CTR | 均位 | 本地最后修改 | 上游 | 动作 |", "| :--- | ---: | ---: | ---: | ---: | :--- | :--- | :--- |");
    for (const row of p0) {
      const [imp, clicks, ctr, position] = gscCells(row);
      out.push(
        `| \`${cell(row.localUrl)}\`<br>${cell(row.titleZh)} | ${imp} | ${clicks} | ${ctr} | ${position} | ${row.lastModified ?? "—"} | ${syncBadge(row)} | \`${syncCommand(row.slug)}\` |`,
      );
    }
    out.push("");
    out.push(`一次性执行（按此顺序）：`, "", "```bash");
    out.push(`npm run docs:sync -- --only ${p0.map((row) => row.slug).join(",")}`);
    out.push("```", "");
  }

  out.push(`## ${TIER_LABELS.P1}（${p1.length}）`, "");
  if (p1.length === 0) {
    out.push("_没有。_");
  } else {
    out.push("| 页面 | 本地最后修改 | 上游 | 动作 |", "| :--- | :--- | :--- | :--- |");
    for (const row of p1) {
      out.push(`| \`${cell(row.localUrl)}\`<br>${cell(row.titleZh)} | ${row.lastModified ?? "—"} | ${syncBadge(row)} | \`${syncCommand(row.slug)}\` |`);
    }
  }
  out.push("");

  const p5 = audit.rows
    .filter((row) => row.priority === "P5")
    .sort((a, b) => (a.trend?.clickDelta ?? 0) - (b.trend?.clickDelta ?? 0));

  out.push(`## ${TIER_LABELS.P5}（${p5.length}）`, "");
  if (p5.length === 0) {
    out.push("_没有。_");
  } else {
    out.push("先对照 GSC 周报的「90 天基线」：如果上一窗口本身就是峰值，这里的下滑可能是正常回落，不是内容问题。", "");
    out.push("| 页面 | 点击 现/上 | 变化 | 曝光 现/上 | 均位 | 本地最后修改 |", "| :--- | ---: | ---: | ---: | ---: | :--- |");
    for (const row of p5) {
      const current = row.gsc ?? { clicks: 0, impressions: 0, position: 0 };
      const previous = row.prevGsc ?? { clicks: 0, impressions: 0 };
      const delta = row.trend?.clickDelta ?? 0;
      out.push(
        `| \`${cell(row.localUrl)}\` | ${num(current.clicks)} / ${num(previous.clicks)} | ${delta >= 0 ? "+" : ""}${num(delta)} | ${num(current.impressions)} / ${num(previous.impressions)} | ${pos(current.position)} | ${row.lastModified ?? "—"} |`,
      );
    }
  }
  out.push("");

  out.push(`## ${TIER_LABELS.P2}（${p2.length}）`, "");
  if (p2.length === 0) {
    out.push("_没有。_");
  } else {
    out.push("这一层按「该位置的期望 CTR」判断：均位 8 的 1% 和均位 3 的 1% 不是一回事。低于期望一半才进 P2。", "");
    out.push(
      "| 页面 | 曝光 | 点击 | CTR | 该位置期望 | 差距 | 均位 |",
      "| :--- | ---: | ---: | ---: | ---: | ---: | ---: |",
    );
    for (const row of p2) {
      const [imp, clicks, ctr, position] = gscCells(row);
      const expected = row.expectedCtr ? pct(row.expectedCtr) : "—";
      const gap = row.expectedCtr && row.gsc?.ctr !== undefined
        ? `${((row.gsc.ctr / row.expectedCtr) * 100).toFixed(0)}%`
        : "—";
      out.push(`| \`${cell(row.localUrl)}\` | ${imp} | ${clicks} | ${ctr} | ${expected} | ${gap} | ${position} |`);
    }
  }
  out.push("");

  out.push(`## ${TIER_LABELS.P3}（${p3.length}）`, "");
  if (p3.length === 0) {
    out.push("_没有。_");
  } else {
    out.push("| 页面 | 均位 | 曝光 | 点击 | CTR | 建议 |", "| :--- | ---: | ---: | ---: | ---: | :--- |");
    for (const row of p3) {
      const [imp, clicks, ctr, position] = gscCells(row);
      out.push(`| \`${cell(row.localUrl)}\` | ${position} | ${imp} | ${clicks} | ${ctr} | 补 2–3 条内链或一段可引用结论 |`);
    }
  }
  out.push("");

  out.push(`## ${TIER_LABELS.P4}（${p4.length}）`, "");
  if (p4.length === 0) {
    out.push("_没有。_");
  } else {
    out.push("| 页面 | 曝光 | 本地最后修改 | 已 N 天未改 |", "| :--- | ---: | :--- | ---: |");
    for (const row of p4) {
      out.push(`| \`${cell(row.localUrl)}\` | ${num(row.gsc?.impressions ?? 0)} | ${row.lastModified ?? "—"} | ${row.staleDays} |`);
    }
  }
  out.push("");

  if (audit.removed.length > 0) {
    out.push("## 上游已删除的页面", "");
    out.push("上游已经没有这些 slug，但本站还留着。先确认是否有流量，再决定保留（加迁移提示）还是下线。", "");
    out.push("| 页面 | 曝光 | 点击 |", "| :--- | ---: | ---: |");
    for (const row of audit.removed) {
      const [imp, clicks] = gscCells(row);
      out.push(`| \`${cell(row.localUrl)}\` | ${imp} | ${clicks} |`);
    }
    out.push("");
  }

  if (meta.officialLocales?.length) {
    const zh = meta.officialLocales.find((item) => item.locale === "zh");
    if (audit.links) {
    out.push("## 内部链接自检", "");
    if (audit.links.length === 0) {
      out.push("_没有断链。_");
    } else {
      out.push(`发现 ${audit.links.length} 条断链（build 只校验 zh docs，文章页不覆盖）：`, "");
      out.push("| 来源页面 | 链接 |", "| :--- | :--- |");
      for (const item of audit.links.slice(0, 20)) {
        out.push(`| \`${cell(item.route)}\` | \`${cell(item.link)}\` |`);
      }
    }
    out.push("");
  }

  if (audit.metadata) {
    out.push("## metadata 自检", "");
    if (audit.metadata.errors.length === 0) {
      out.push("_没有错误。_");
    } else {
      out.push("| 页面 | 问题 |", "| :--- | :--- |");
      for (const item of audit.metadata.errors.slice(0, 20)) {
        out.push(`| \`${cell(item.route)}\` | ${cell(item.reason)} |`);
      }
    }
    if (audit.metadata.infos.length > 0) {
      out.push("", `另有 ${audit.metadata.infos.length} 个页面把 canonical 指向站内其他路由（合并意图，需人工确认）：`, "");
      for (const item of audit.metadata.infos.slice(0, 8)) {
        out.push(`- \`${cell(item.route)}\` → \`${cell(item.canonical)}\``);
      }
    }
    if (audit.metadata.quality?.length) {
      out.push("", "标题/摘要：", "");
      out.push("| 页面 | 问题 |", "| :--- | :--- |");
      for (const item of audit.metadata.quality.slice(0, 15)) {
        out.push(`| \`${cell(item.route)}\` | ${cell(item.reason)} |`);
      }
    }
    out.push("");
  }

  if (audit.cannibalization?.length) {
    out.push("## 同一查询被多页分食（cannibalization）", "");
    out.push(
      "这些查询同时命中我们自己的多个页面。搜索引擎只会挑一个展示，其余页面在浪费曝光；"
        + "处理方式按代价排序：先加内链把意图导到一个页，再考虑合并正文，最后才是 canonical/重定向。",
      "",
    );
    out.push("| 查询 | 总曝光 | 争抢的页面（曝光 / 均位） |", "| :--- | ---: | :--- |");
    for (const row of audit.cannibalization.slice(0, 10)) {
      const pages = row.pages
        .slice(0, 4)
        .map((page) => `\`${cell(page.url)}\` ${num(page.impressions)} / ${pos(page.position)}`)
        .join("<br>");
      out.push(`| ${cell(row.query)} | ${num(row.totalImpressions)} | ${pages} |`);
    }
    out.push("");
  }

  out.push("## 上游官方中文", "");
    if (zh) {
      out.push(
        `上游 \`zh/\` 目录已有 **${zh.count}** 页官方中文，其中 **${zh.overlap}** 页与我们的 page-map 重合。`,
        "",
        "这意味着「同步」可以少走一道翻译：先看官方中文是否比我们的译文新、比我们的译文准，再决定是替换、合并还是保留。",
        "",
      );
    }
    out.push("| 语言目录 | 页数 | 与 page-map 重合 |", "| :--- | ---: | ---: |");
    for (const item of meta.officialLocales.slice(0, 6)) {
      out.push(`| ${item.locale} | ${item.count} | ${item.overlap} |`);
    }
    out.push("");
  }

  if (meta.newUpstream?.length) {
    out.push("## 上游新增页面（page-map 未启用）", "");
    out.push("这些 slug 上游已经有、我们还没有对应页面。标了 defer 的先不处理，未声明的需要先补 page-map 再跑同步。", "");
    out.push("| slug | 状态 |", "| :--- | :--- |");
    const deferredSet = new Set((meta.deferred ?? []).map((item) => item.slug));
    for (const item of meta.newUpstream) {
      out.push(`| \`${cell(item.slug)}\` | ${deferredSet.has(item.slug) ? "已标记 defer" : "未声明"} |`);
    }
    out.push("");
  }

  out.push("## 口径", "");
  out.push(
    [
      "- 「上游已变」= 上游文件 blob sha 与我们最后一次同步记录的 sha 不同；SHA 变了不代表内容一定重要，仍需人工看 diff。",
      "- 优先级只用曝光排序（P0 ≥ 100 次），不做加权评分，避免把判断藏在公式里。",
      "- 曝光/点击来自最新一期 GSC 周报的页面维度（28 天窗口，数据滞后 2–3 天）。",
      "- 本地最后修改时间取自 git 提交日期；未入库的文件回退到文件 mtime。",
      "- `--refresh` 只调 GitHub tree API 取 sha，不下载正文；匿名调用有 60 次/小时限额，CI 里用 `GITHUB_TOKEN`。",
    ].join("\n"),
  );
  out.push("");

  return out.join("\n");
}

/* ------------------------------------------------------------------------- */
/* 数据加载与 CLI                                                              */
/* ------------------------------------------------------------------------- */

export function loadJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

export function loadLatestGscReport(dir = path.join(ROOT, "reports/gsc")) {
  if (!fs.existsSync(dir)) return { report: null, file: null };
  const files = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".json"))
    .map((name) => path.join(dir, name));

  let best = null;
  for (const file of files) {
    try {
      const report = loadJson(file);
      const endDate = report?.meta?.endDate ?? "";
      if (!best || endDate > best.endDate) best = { file, report, endDate };
    } catch {
      // 跳过坏文件
    }
  }
  return best ? { report: best.report, file: best.file } : { report: null, file: null };
}

/** 把 app/ 下的 page 文件还原成路由：app/(main)/en/(articles)/x/page.mdx → /en/x/ */
export function routeFromPageFile(file, appDir = path.join(ROOT, "app")) {
  const rel = path.relative(appDir, file).split(path.sep).join("/");
  const segments = rel
    .split("/")
    .slice(0, -1)
    .filter((segment) => !(segment.startsWith("(") && segment.endsWith(")")));

  const route = `/${segments.join("/")}`;
  return route === "/" ? "/" : `${route.replace(/\/+$/u, "")}/`;
}

function readTitle(file) {
  try {
    const head = fs.readFileSync(file, "utf8").slice(0, 4000);
    const fm = /^---\n([\s\S]*?)\n---/u.exec(head);
    const block = fm ? fm[1] : head;
    const quoted = /(?:^|[{,\s])title:\s*['"]([^'"\n]+)['"]/mu.exec(block);
    if (quoted) return quoted[1];
    const bare = /(?:^|[\n{,])[ \t]*title:\s*([^\n]+)/mu.exec(block);
    return bare ? bare[1].trim() : null;
  } catch {
    return null;
  }
}

function walkPages(dir, out = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }

  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.startsWith("[") || entry.name.startsWith("_") || entry.name.startsWith(".")) continue;
      walkPages(full, out);
    } else if (entry.name === "page.mdx" || entry.name === "page.tsx") {
      out.push(full);
    }
  }
  return out;
}

/**
 * 全站 URL → 源文件索引。覆盖：
 *   - app/ 下的静态页面（含 /zh/docs、/en/articles）
 *   - content/skills/{en,zh}/*.mdx → /{locale}/skills/{slug}/
 *   - content/courses/*.json → /{locale}/courses/{slug}/（课时正文在私有仓，找不到源文件是正常的）
 */
export function buildSourceIndex({ root = ROOT } = {}) {
  const index = new Map();
  const appDir = path.join(root, "app");

  for (const file of walkPages(appDir)) {
    const route = routeFromPageFile(file, appDir);
    index.set(canonicalUrl(`${BASE_URL}${route}`), {
      file: path.relative(root, file),
      route,
      title: readTitle(file),
    });
  }

  for (const locale of ["en", "zh"]) {
    const skillsDir = path.join(root, "content/skills", locale);
    if (!fs.existsSync(skillsDir)) continue;
    for (const name of fs.readdirSync(skillsDir)) {
      if (!name.endsWith(".mdx")) continue;
      const slug = name.replace(/\.mdx$/u, "");
      const file = path.join(skillsDir, name);
      const route = `/${locale}/skills/${slug}/`;
      index.set(canonicalUrl(`${BASE_URL}${route}`), {
        file: path.relative(root, file),
        route,
        title: readTitle(file),
      });
    }
  }

  const coursesDir = path.join(root, "content/courses");
  if (fs.existsSync(coursesDir)) {
    for (const name of fs.readdirSync(coursesDir)) {
      if (!name.endsWith(".json") || name === "manifest.json" || name.startsWith("stripe-")) continue;
      const slug = name.replace(/\.json$/u, "");
      for (const locale of ["en", "zh"]) {
        const route = `/${locale}/courses/${slug}/`;
        index.set(canonicalUrl(`${BASE_URL}${route}`), {
          file: path.relative(root, path.join(coursesDir, name)),
          route,
          title: slug,
        });
      }
    }
  }

  return index;
}

/** 工作区里有改动的文件（未提交的修改也算「刚改过」，否则审计会拿旧提交日期误导） */
export function gitDirtyFiles(root = ROOT) {
  try {
    const out = execFileSync("git", ["status", "--porcelain", "-z"], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const dirty = new Set();
    for (const entry of out.split("\0")) {
      if (!entry) continue;
      const file = entry.slice(3).trim();
      if (file) dirty.add(file);
    }
    return dirty;
  } catch {
    return new Set();
  }
}

/** 给源文件索引补上「最后修改日期」：已提交看 git，工作区有改动/未入库看 mtime */
export function collectLocalInfo(sourceIndex, { root = ROOT, dirty = gitDirtyFiles(root) } = {}) {
  const info = new Map();
  const dateCache = new Map();

  for (const [key, entry] of sourceIndex) {
    let lastModified = dateCache.get(entry.file);
    if (lastModified === undefined) {
      const full = path.join(root, entry.file);
      const mtime = () => (fs.existsSync(full) ? fs.statSync(full).mtime.toISOString().slice(0, 10) : null);

      if (dirty.has(entry.file)) {
        lastModified = mtime();
      } else {
        try {
          lastModified = execFileSync("git", ["log", "-1", "--format=%cs", "--", entry.file], {
            cwd: root,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "ignore"],
          }).trim() || null;
        } catch {
          lastModified = null;
        }
        if (!lastModified) lastModified = mtime();
      }

      dateCache.set(entry.file, lastModified);
    }

    info.set(key, { ...entry, lastModified });
  }

  return info;
}

async function githubJson(url, token, fetchImpl = fetch) {
  const response = await fetchImpl(url, {
    headers: {
      accept: "application/vnd.github+json",
      "user-agent": "opencodeguide-content-audit",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    throw new Error(`GitHub API ${response.status}：${(await response.text()).slice(0, 200)}`);
  }
  return response.json();
}

/**
 * 只取 sha，不下载正文。返回 { __commit, [slug]: { sha, path } }。
 */
export async function fetchLiveUpstreamShas(
  { repo, branch, contentPath },
  { token, fetchImpl = fetch } = {},
) {
  const ref = await githubJson(`https://api.github.com/repos/${repo}/git/ref/heads/${branch}`, token, fetchImpl);
  const commit = ref?.object?.sha;
  if (!commit) throw new Error(`拿不到 ${repo}@${branch} 的 commit`);

  const tree = await githubJson(
    `https://api.github.com/repos/${repo}/git/trees/${commit}?recursive=1`,
    token,
    fetchImpl,
  );
  if (tree.truncated) throw new Error("上游 git tree 被截断，无法可靠枚举");

  const entries = tree.tree ?? [];
  let root = contentPath;
  let detected = false;
  let enumerated = enumerateDocs(entries, root);

  // 上游偶尔会搬目录（2026-11 就从 services/www 搬到了 services/site）；
  // 配置的路径一枚 mdx 都找不到时，自动在 tree 里找 docs/content 候选。
  if (enumerated.files.length === 0) {
    const candidates = new Map();
    for (const entry of entries) {
      const match = /^(.*)\/docs\/content\//u.exec(entry.path);
      if (!match) continue;
      const candidate = `${match[1]}/docs/content`;
      candidates.set(candidate, (candidates.get(candidate) ?? 0) + 1);
    }
    const best = [...candidates.entries()].sort((a, b) => b[1] - a[1])[0];
    if (best) {
      root = best[0];
      detected = true;
      enumerated = enumerateDocs(entries, root);
    }
  }

  if (enumerated.files.length === 0) {
    throw new Error(`在 ${commit.slice(0, 7)} 的 tree 里找不到 ${contentPath} 下的 mdx，上游结构可能已变`);
  }

  const shas = {
    __commit: commit,
    __contentPath: root,
    __detected: detected,
    __locales: Object.fromEntries(Object.entries(enumerated.locales).map(([key, list]) => [key, list.length])),
    __localeSlugs: Object.fromEntries(Object.entries(enumerated.locales).map(([key, list]) => [key, list.map((item) => item.slug)])),
  };

  for (const file of enumerated.files) {
    shas[file.slug] = { sha: file.sha, path: file.path };
  }

  return shas;
}

/**
 * 逐页拉主查询（需要 GSC 凭据）。只对曝光最高的 N 个页面调用，控制请求数。
 */
export async function collectPageQueries(client, entries, { startDate, endDate, rowLimit = 50, log = () => {} } = {}) {
  const result = [];

  for (const entry of entries) {
    const url = entry.localUrl.startsWith("http") ? entry.localUrl : `${BASE_URL}${entry.localUrl}`;
    try {
      const { rows } = await client.query({
        siteUrl: entry.siteUrl ?? "sc-domain:opencodeguide.com",
        startDate,
        endDate,
        dimensions: ["query"],
        rowLimit,
        filters: [{ dimension: "page", operator: "equals", expression: url }],
      });
      result.push({
        url: entry.localUrl,
        queries: rows.map((row) => ({
          query: row.keys?.[0] ?? "",
          clicks: row.clicks ?? 0,
          impressions: row.impressions ?? 0,
          position: row.position ?? 0,
        })),
      });
      log(`  ✓ ${entry.localUrl}（${rows.length} 个查询）`);
    } catch (error) {
      log(`  ⚠ ${entry.localUrl}：${error.message.split("\n")[0]}`);
    }
  }

  return result;
}

function parseArgs(argv) {
  const options = {
    gsc: undefined,
    out: path.join(ROOT, "reports/content-audit"),
    refresh: false,
    withQueries: false,
    topPages: 20,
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
      case "--gsc":
        options.gsc = value();
        break;
      case "--out":
        options.out = path.resolve(ROOT, value());
        break;
      case "--refresh":
        options.refresh = true;
        break;
      case "--with-queries":
        options.withQueries = true;
        break;
      case "--top-pages":
        options.topPages = Number(value());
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
    "用法：node scripts/content/audit.mjs [options]",
    "",
    "  --refresh          查 GitHub 当前上游 sha（不下载正文），否则用 .upstream 快照",
    "  --with-queries     逐页拉主查询并检测多页争同一查询（需要 GSC 凭据，增加 N 次请求）",
    "  --top-pages <n>    --with-queries 时最多查多少个页面，默认 20",
    "  --gsc <file>       指定 GSC 报表 JSON，默认 reports/gsc 下最新一期",
    "  --out <dir>        产物目录，默认 reports/content-audit",
    "  --quiet            少打印",
    "  -h, --help         显示帮助",
    "",
    "环境变量：GITHUB_TOKEN（提高 GitHub API 限额，可选）",
  ].join("\n");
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

  const pageMap = loadJson(PAGE_MAP_PATH);
  const manifest = fs.existsSync(path.join(UPSTREAM_DIR, "manifest.json"))
    ? loadJson(path.join(UPSTREAM_DIR, "manifest.json"))
    : null;
  let processed = {};
  try {
    processed = loadJson(path.join(UPSTREAM_DIR, "processed.json"));
  } catch {
    processed = {};
  }

  const gscPath = options.gsc ? path.resolve(ROOT, options.gsc) : loadLatestGscReport().file;
  const gsc = gscPath ? loadJson(gscPath) : null;
  if (!gsc) {
    console.warn("⚠️ 没找到 GSC 周报（reports/gsc/*.json），本次只做过期检测，不排流量优先级。");
  } else {
    log(`GSC 周报：${path.relative(ROOT, gscPath)}（${gsc.meta.startDate} → ${gsc.meta.endDate}）`);
  }

  let currentShas = null;
  if (options.refresh) {
    try {
      currentShas = await fetchLiveUpstreamShas(
        {
          repo: pageMap.upstream.repo,
          branch: pageMap.upstream.branch,
          contentPath: pageMap.upstream.contentPath,
        },
        { token: process.env.GITHUB_TOKEN },
      );
      log(`上游实时 commit：${String(currentShas.__commit).slice(0, 7)}`);
    } catch (error) {
      console.warn(`⚠️ 实时查上游失败，退回本地快照：${error.message}`);
    }
  } else {
    log(`上游快照：${String(manifest?.commitSha ?? "未知").slice(0, 7)}（${manifest?.fetchedAt ?? "未知"}）`);
  }

  const today = new Date().toISOString().slice(0, 10);
  const sourceIndex = buildSourceIndex();
  const audit = buildAudit({
    pageMap,
    manifest,
    processed,
    currentShas,
    gsc,
    localInfo: collectLocalInfo(sourceIndex),
    today,
  });
  audit.metadata = auditMetadata(sourceIndex);
  audit.links = auditLinks(sourceIndex);

  if (options.withQueries) {
    const account = credentialsFromEnv();
    if (!account) {
      console.warn("⚠️ 没有 GSC 凭据，跳过逐页查询与 cannibalization 检测");
    } else if (!gsc?.meta?.startDate) {
      console.warn("⚠️ 没有 GSC 报表，跳过逐页查询");
    } else {
      const client = createClient(account);
      const pages = audit.rows
        .filter((row) => (row.gsc?.impressions ?? 0) > 0)
        .sort((a, b) => (b.gsc?.impressions ?? 0) - (a.gsc?.impressions ?? 0))
        .slice(0, Math.max(1, options.topPages));

      log(`逐页拉主查询：${pages.length} 个页面`);
      audit.pageQueries = await collectPageQueries(client, pages, {
        startDate: gsc.meta.startDate,
        endDate: gsc.meta.endDate,
        log,
      });
      audit.cannibalization = buildCannibalization(audit.pageQueries);
      log(`cannibalization：${audit.cannibalization.length} 个查询被多页争抢`);
    }
  }

  fs.mkdirSync(options.out, { recursive: true });
  const markdownPath = path.join(options.out, `${gsc?.meta?.endDate ?? today}.md`);
  const jsonPath = path.join(options.out, `${gsc?.meta?.endDate ?? today}.json`);

  fs.writeFileSync(markdownPath, `${renderAuditMarkdown(audit)}\n`, "utf8");
  fs.writeFileSync(jsonPath, `${JSON.stringify(audit, null, 2)}\n`, "utf8");

  const { stats } = audit;
  console.log("");
  console.log(`· 上游已变 ${stats.changed} 页（${stats.exposedChanged} 页有曝光，共 ${num(stats.exposedChangedImpressions)} 次曝光）`);
  console.log(`· 有曝光页面 ${stats.withTraffic}：docs ${stats.mapped} / 站点 ${stats.sitePages}（无源文件 ${stats.noSource}）`);
  console.log(
    `· P0 ${stats.P0} / P1 ${stats.P1} / P5 ${stats.P5} / P2 ${stats.P2} / P3 ${stats.P3} / P4 ${stats.P4}`,
  );
  if (audit.cannibalization?.length) {
    console.log(`· 多页争抢查询 ${audit.cannibalization.length} 个（写入报告）`);
  }
  if (audit.metadata) {
    console.log(
      `· canonical 错误 ${audit.metadata.errors.length} 个 / 合并意图 ${audit.metadata.infos.length} 个 / 标题摘要问题 ${audit.metadata.quality?.length ?? 0} 个`,
    );
  }
  if (audit.links) {
    console.log(`· 内部断链 ${audit.links.length} 条`);
  }
  console.log(`✓ 报表 ${path.relative(ROOT, markdownPath)}`);
  console.log(`✓ 数据 ${path.relative(ROOT, jsonPath)}`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) await main();
