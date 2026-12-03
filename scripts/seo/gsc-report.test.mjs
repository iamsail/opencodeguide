/**
 * GSC 周报的离线测试：不联网、不需要真凭据。
 * 覆盖三块容易静默出错的地方——JWT 签名、窗口计算、报表口径。
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  READONLY_SCOPE,
  TOKEN_ENDPOINT,
  assertCredentialPathSafe,
  buildSignedJwt,
  credentialsFromEnv,
  normalizeSiteUrl,
  parseServiceAccount,
  querySearchAnalytics,
} from "./gsc-client.mjs";
import { addDays, resolveWindow, summarizeRows } from "./gsc-collect.mjs";
import { buildReport, canonicalUrl, median, mergePageRows, pctChange, renderMarkdown } from "./gsc-report.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../..");
const fixture = JSON.parse(fs.readFileSync(path.join(here, "fixtures/gsc-sample.json"), "utf8"));

const SITEMAP = [
  "https://opencodeguide.com/",
  "https://opencodeguide.com/zh/docs/config/",
  "https://opencodeguide.com/en/cli-commands/",
  "https://opencodeguide.com/zh/courses/",
  "https://opencodeguide.com/zh/docs/troubleshooting/",
  "https://opencodeguide.com/zh/courses/global-site-seo/",
  "https://opencodeguide.com/en/opencode-agents/",
];

test("JWT：RS256 签名可被公钥验证，claims 面向 Search Console", () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const account = {
    client_email: "seo-report@example.iam.gserviceaccount.com",
    private_key: String(privateKey.export({ type: "pkcs8", format: "pem" })),
    private_key_id: "kid-123",
  };

  const { jwt, claims } = buildSignedJwt(account, { now: Date.UTC(2026, 11, 1, 0, 0, 0) });
  const [headerPart, claimsPart, signaturePart] = jwt.split(".");

  const header = JSON.parse(Buffer.from(headerPart, "base64url").toString("utf8"));
  assert.equal(header.alg, "RS256");
  assert.equal(header.kid, "kid-123");
  assert.equal(claims.aud, TOKEN_ENDPOINT);
  assert.equal(claims.scope, READONLY_SCOPE);
  assert.equal(claims.iss, account.client_email);
  assert.equal(claims.exp - claims.iat, 3600);

  const verified = crypto.verify(
    "RSA-SHA256",
    Buffer.from(`${headerPart}.${claimsPart}`),
    publicKey,
    Buffer.from(signaturePart, "base64url"),
  );
  assert.equal(verified, true, "签名必须能验过，否则 Google 会回 invalid_grant");
});

test("service account 解析：兼容 env 里的转义换行，缺字段时报错", () => {
  const parsed = parseServiceAccount(
    JSON.stringify({ client_email: "a@b.iam.gserviceaccount.com", private_key: "line1\\nline2" }),
  );
  assert.equal(parsed.private_key, "line1\nline2");

  assert.throws(() => parseServiceAccount("{}"), /缺字段/u);
  assert.throws(() => parseServiceAccount("not json"), /不是合法 JSON/u);
});

test("密钥文件护栏：仓库内直接拒绝，权限过宽给告警", () => {
  assert.throws(
    () => credentialsFromEnv({ GOOGLE_APPLICATION_CREDENTIALS: path.join(repoRoot, "service-account.json") }),
    /不能放在仓库目录内/u,
  );

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gsc-key-"));
  const file = path.join(dir, "service-account.json");
  fs.writeFileSync(file, "{}", { mode: 0o644 });

  const warnings = [];
  const resolved = assertCredentialPathSafe(file, { cwd: repoRoot, warn: (message) => warnings.push(message) });
  assert.equal(resolved, file);
  assert.equal(warnings.length, process.platform === "win32" ? 0 : 1);
  assert.match(warnings[0] ?? "", /chmod 600/u);

  fs.chmodSync(file, 0o600);
  warnings.length = 0;
  assertCredentialPathSafe(file, { cwd: repoRoot, warn: (message) => warnings.push(message) });
  assert.equal(warnings.length, 0);

  fs.rmSync(dir, { recursive: true, force: true });
});

test("属性写法：域名属性保留 sc-domain:，URL 前缀属性补尾斜杠", () => {
  assert.equal(normalizeSiteUrl("sc-domain:opencodeguide.com"), "sc-domain:opencodeguide.com");
  assert.equal(normalizeSiteUrl("https://opencodeguide.com"), "https://opencodeguide.com/");
  assert.equal(normalizeSiteUrl("https://opencodeguide.com/"), "https://opencodeguide.com/");
  assert.throws(() => normalizeSiteUrl(""), /缺少 GSC 属性/u);
});

test("窗口：默认滞后 3 天，上一窗口等长且紧邻", () => {
  const window = resolveWindow({ now: new Date("2026-12-01T10:00:00Z") });
  assert.deepEqual(window, {
    days: 28,
    startDate: "2026-11-01",
    endDate: "2026-11-28",
    prevStartDate: "2026-10-04",
    prevEndDate: "2026-10-31",
  });

  const explicit = resolveWindow({ days: 28, endDate: "2026-11-30" });
  assert.equal(explicit.startDate, "2026-11-03");
  assert.equal(explicit.prevEndDate, "2026-11-02");
  assert.equal(explicit.prevStartDate, "2026-10-06");

  assert.throws(() => resolveWindow({ days: 0 }), /1–480/u);
  assert.throws(() => resolveWindow({ endDate: "2026-13-01" }), /YYYY-MM-DD/u);
});

test("日期与汇总工具", () => {
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");

  assert.deepEqual(summarizeRows([]), { clicks: 0, impressions: 0, ctr: 0, position: 0 });
  const summary = summarizeRows([
    { clicks: 5, impressions: 100, position: 10 },
    { clicks: 5, impressions: 300, position: 20 },
  ]);
  assert.equal(summary.clicks, 10);
  assert.equal(summary.impressions, 400);
  assert.equal(summary.ctr, 0.025);
  assert.equal(summary.position, 17.5, "均位按曝光加权");

  assert.equal(pctChange(150, 100), 0.5);
  assert.equal(pctChange(100, 0), null);
});

test("URL 归一化：尾斜杠、index.html、主机大小写、查询串", () => {
  assert.equal(canonicalUrl("https://OpenCodeGuide.com/zh/docs/"), "https://opencodeguide.com/zh/docs");
  assert.equal(canonicalUrl("https://opencodeguide.com/zh/docs/index.html"), "https://opencodeguide.com/zh/docs");
  assert.equal(canonicalUrl("https://opencodeguide.com/"), "https://opencodeguide.com/");
  assert.equal(
    canonicalUrl("https://opencodeguide.com/zh/docs/?utm_source=x"),
    "https://opencodeguide.com/zh/docs?utm_source=x",
  );
});

test("同一页面的 /path 与 /path/ 必须合并，否则涨跌全错", () => {
  const merged = mergePageRows([
    { url: "https://opencodeguide.com/en/x/", clicks: 10, impressions: 100, ctr: 0.1, position: 4 },
    { url: "https://opencodeguide.com/en/x", clicks: 0, impressions: 4, ctr: 0, position: 9 },
  ]);

  assert.equal(merged.length, 1);
  assert.equal(merged[0].clicks, 10);
  assert.equal(merged[0].impressions, 104);
  assert.ok(Math.abs(merged[0].position - (4 * 100 + 9 * 4) / 104) < 1e-9);

  const report = buildReport({
    siteUrl: "sc-domain:opencodeguide.com",
    startDate: "2026-11-01",
    endDate: "2026-11-28",
    prevStartDate: "2026-10-04",
    prevEndDate: "2026-10-31",
    totals: { clicks: 10, impressions: 100, ctr: 0.1, position: 4 },
    prevTotals: { clicks: 20, impressions: 200, ctr: 0.1, position: 4 },
    daily: [],
    queries: [],
    countries: [],
    devices: [],
    prevQueries: [],
    pages: [{ keys: ["https://opencodeguide.com/en/x/"], clicks: 10, impressions: 100, ctr: 0.1, position: 4 }],
    prevPages: [
      { keys: ["https://opencodeguide.com/en/x"], clicks: 15, impressions: 150, ctr: 0.1, position: 4 },
      { keys: ["https://opencodeguide.com/en/x/"], clicks: 5, impressions: 50, ctr: 0.1, position: 4 },
    ],
  });

  assert.equal(report.movers.gains.length, 0, "尾斜杠变体不能被算成新增页");
  assert.equal(report.movers.losses[0].delta, -10, "10 - (15+5) = -10");
});

test("查询过滤器会透传到 searchAnalytics 请求体", async () => {
  let payload = null;
  const fetchImpl = async (_url, init) => {
    payload = JSON.parse(init.body);
    return { ok: true, text: async () => JSON.stringify({ rows: [] }) };
  };

  await querySearchAnalytics("token", {
    siteUrl: "sc-domain:opencodeguide.com",
    dimensions: ["query"],
    startDate: "2026-11-01",
    endDate: "2026-11-28",
    filters: [{ dimension: "page", operator: "equals", expression: "https://opencodeguide.com/zh/docs/config/" }],
    fetchImpl,
  });

  assert.deepEqual(payload.dimensionFilterGroups, [
    {
      filters: [
        { dimension: "page", operator: "equals", expression: "https://opencodeguide.com/zh/docs/config/" },
      ],
    },
  ]);
  assert.deepEqual(payload.dimensions, ["query"]);
  assert.equal(payload.dataState, "final");
});

test("90 天基线：中位数与当前对比值与 Markdown", () => {
  assert.equal(median([40, 10, 30, 20]), 25);
  assert.equal(median([10, 20, 30]), 20);

  const report = buildReport(fixture, {
    brandTerms: ["opencodeguide", "open code guide"],
    sitemapUrls: SITEMAP,
  });

  assert.equal(report.baseline.medianDailyClicks, 30);
  assert.ok(Math.abs(report.baseline.currentDailyClicks - 189 / 7) < 1e-9);
  assert.ok(Math.abs(report.baseline.clickRatio - (189 / 7) / 30) < 1e-9);

  const markdown = renderMarkdown(report);
  assert.match(markdown, /## 90 天基线/u);
  assert.match(markdown, /90 天中位日均/u);
});

test("基线判定：上一窗口是异常高点时提示「别当崩盘」", () => {
  const raw = {
    siteUrl: "sc-domain:opencodeguide.com",
    startDate: "2026-11-01",
    endDate: "2026-11-10",
    prevStartDate: "2026-10-22",
    prevEndDate: "2026-10-31",
    totals: { clicks: 100, impressions: 2000, ctr: 0.05, position: 5 },
    prevTotals: { clicks: 300, impressions: 6000, ctr: 0.05, position: 5 },
    daily: [],
    queries: [],
    pages: [],
    countries: [],
    devices: [],
    prevQueries: [],
    prevPages: [],
    baseline: {
      days: 10,
      startDate: "2026-09-01",
      endDate: "2026-11-10",
      daily: Array.from({ length: 10 }, () => ({ keys: ["x"], clicks: 10, impressions: 200 })),
    },
  };

  const report = buildReport(raw);
  assert.ok(report.baseline.prevClickRatio >= 1.3);
  assert.ok(report.verdict.some((line) => line.includes("回到基线")));
  assert.match(renderMarkdown(report), /峰值回落/u);
});

test("报表口径：机会页 / 可推页 / 零曝光 / 品牌占比 / 掉零页", () => {
  const report = buildReport(fixture, {
    brandTerms: ["opencodeguide", "open code guide"],
    sitemapUrls: SITEMAP,
    baseUrl: "https://opencodeguide.com",
  });

  assert.equal(report.totals.clicks, 189);
  assert.equal(report.totals.impressions, 3060);
  assert.ok(Math.abs(report.changes.clicks - (189 - 202) / 202) < 1e-9);

  // 机会页：config（1200 曝光、0.67% CTR）+ 带 utm 的重复页（200 曝光、1% CTR）
  const opportunities = report.opportunities.map((page) => page.url);
  assert.equal(opportunities.length, 2);
  assert.match(opportunities[0], /zh\/docs\/config\/$/u);
  assert.ok(opportunities.some((url) => url.includes("utm_source")));

  // 可推页 8–20：cli / courses / troubleshooting，且不与机会页重复
  const pushable = report.pushable.map((page) => page.url);
  assert.equal(pushable.length, 3);
  assert.ok(pushable.some((url) => url.includes("/en/cli-commands/")));
  assert.ok(!pushable.some((url) => url.includes("utm_source")), "机会页不应重复出现在可推页里");

  // 零曝光：7 条 sitemap 中 5 条有曝光
  assert.equal(report.zeroExposure.sitemapCount, 7);
  assert.equal(report.zeroExposure.exposedCount, 5);
  assert.equal(report.zeroExposure.total, 2);
  assert.ok(report.zeroExposure.sample.some((url) => url.includes("global-site-seo")));

  // sitemap 之外的曝光页：utm 重复页
  assert.equal(report.orphanPages.length, 1);
  assert.match(report.orphanPages[0].url, /utm_source/u);

  // 品牌占比：150 / 189（fixture 里查询维度正好覆盖全部点击）
  assert.equal(report.queryCoverage.clicks, 189);
  assert.ok(Math.abs(report.queryCoverage.clickShare - 1) < 1e-9);
  assert.ok(Math.abs(report.brand.clickShare - 150 / 189) < 1e-9);
  assert.equal(report.nonBrand.clicks, 39);
  assert.equal(report.brand.queryCount, 2);

  // 掉零页：/en/mcp/ 上一窗口 30 次点击，本窗口没有曝光
  assert.equal(report.movers.losses[0].url, "https://opencodeguide.com/en/mcp/");
  assert.equal(report.movers.losses[0].delta, -30);
  assert.equal(report.movers.gains[0].delta, 10);

  // 查询级机会：非品牌词里曝光 ≥ 50 且 CTR ≤ 2%
  assert.equal(report.queryOpportunities.length, 1);
  assert.equal(report.queryOpportunities[0].query, "opencode 中文文档");
  assert.equal(report.queryOpportunities[0].impressions, 880);

  assert.equal(report.meta.days, 7);
  assert.ok(report.verdict.some((line) => line.includes("品牌词")));
  assert.ok(report.actions.some((action) => action.includes("/zh/docs/config/")));
  assert.ok(report.actions.length > 0 && report.actions.length <= 6);
});

test("Markdown：章节齐全，不出现 NaN/undefined", () => {
  const report = buildReport(fixture, {
    brandTerms: ["opencodeguide", "open code guide"],
    sitemapUrls: SITEMAP,
  });
  const markdown = renderMarkdown(report);

  for (const heading of [
    "# Search Console 周报",
    "## 一句话判断",
    "## 总览",
    "## 每日趋势",
    "## 机会页：曝光多，点击少",
    "## 查询机会",
    "## 差一点进首页",
    "## 页面涨跌",
    "## 零曝光对账",
    "## sitemap 之外的曝光页",
    "## 品牌词 vs 非品牌词",
    "## 国家与设备",
    "## 建议动作",
    "## 口径与误读",
  ]) {
    assert.ok(markdown.includes(heading), `缺少章节：${heading}`);
  }

  assert.match(markdown, /2026-11-24 → 2026-11-30/u);
  assert.match(markdown, /zh\/docs\/config\//u);
  assert.doesNotMatch(markdown, /NaN|undefined|Infinity/u);
});

test("空数据：不崩、章节仍在", () => {
  const report = buildReport(
    {
      siteUrl: "sc-domain:opencodeguide.com",
      startDate: "2026-11-24",
      endDate: "2026-11-30",
      prevStartDate: "2026-11-17",
      prevEndDate: "2026-11-23",
      totals: { clicks: 0, impressions: 0, ctr: 0, position: 0 },
      prevTotals: { clicks: 0, impressions: 0, ctr: 0, position: 0 },
      daily: [],
      queries: [],
      pages: [],
      countries: [],
      devices: [],
      prevQueries: [],
      prevPages: [],
    },
    { sitemapUrls: [] },
  );

  assert.equal(report.opportunities.length, 0);
  assert.equal(report.zeroExposure.total, 0);
  const markdown = renderMarkdown(report);
  assert.match(markdown, /没有命中条件的页面/u);
  assert.doesNotMatch(markdown, /NaN|undefined/u);
});

test("CLI：--fixture 能离线出 md + json，--help 能跑", () => {
  const outDir = path.join(repoRoot, ".tmp/gsc-test");
  fs.rmSync(outDir, { recursive: true, force: true });

  const stdout = execFileSync(
    process.execPath,
    [
      "scripts/seo/gsc-report.mjs",
      "--fixture",
      "scripts/seo/fixtures/gsc-sample.json",
      "--out",
      ".tmp/gsc-test",
      "--no-sitemap",
    ],
    { cwd: repoRoot, encoding: "utf8" },
  );

  assert.match(stdout, /报表 \.tmp\/gsc-test\/2026-11-30\.md/u);

  const markdown = fs.readFileSync(path.join(outDir, "2026-11-30.md"), "utf8");
  const json = JSON.parse(fs.readFileSync(path.join(outDir, "2026-11-30.json"), "utf8"));

  assert.match(markdown, /Search Console 周报/u);
  assert.equal(json.meta.endDate, "2026-11-30");
  assert.equal(json.totals.clicks, 189);
  assert.ok(json.raw.queries.length > 0, "JSON 要留原始数据以便换阈值重算");

  const help = execFileSync(process.execPath, ["scripts/seo/gsc-report.mjs", "--help"], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  assert.match(help, /--fixture/u);
});
