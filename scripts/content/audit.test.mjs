/**
 * 内容更新审计的离线测试：不联网、不依赖真实上游。
 * 重点覆盖：上游 sha 对比、GSC 页面匹配（尾斜杠）、分层规则、Markdown、GitHub tree 解析。
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { enumerateDocs, docSlug } from "../docs-sync/tree.mjs";
import {
  buildAudit,
  buildCannibalization,
  buildSourceIndex,
  checkCanonical,
  auditMetadata,
  auditLinks,
  extractInternalLinks,
  extractMetadataField,
  indexGscPages,
  isNonContentRoute,
  collectLocalInfo,
  daysBetween,
  expectedCtr,
  fetchLiveUpstreamShas,
  loadLatestGscReport,
  lookupGscPage,
  renderAuditMarkdown,
  routeFromPageFile,
} from "./audit.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../..");

const today = "2026-12-01";

function pageMapFixture() {
  return {
    upstream: { repo: "anomalyco/opencode", branch: "dev", contentPath: "services/www/src/docs/content" },
    pages: {
      intro: { localUrl: "/zh/docs/intro", action: "update", titleZh: "介绍" },
      config: { localUrl: "/zh/docs/config", action: "update", titleZh: "配置" },
      cli: { localUrl: "/zh/docs/cli", action: "create", titleZh: "CLI" },
      api: { localUrl: "https://opencode.ai/v2/docs/api", action: "update", titleZh: "API" },
      deferMe: { localUrl: "/zh/docs/zen", action: "defer", titleZh: "Zen" },
    },
  };
}

function manifestFixture() {
  return {
    repo: "anomalyco/opencode",
    ref: "dev",
    commitSha: "aaaabbbbcccc",
    fetchedAt: "2026-10-26T04:30:13.368Z",
    files: {
      intro: { sha: "sha-intro-old", path: "intro.mdx" },
      config: { sha: "sha-config-new", path: "config.mdx" },
      cli: { sha: "sha-cli-new", path: "cli/index.mdx" },
    },
  };
}

function gscFixture() {
  return {
    meta: { startDate: "2026-11-01", endDate: "2026-11-28", baseUrl: "https://opencodeguide.com" },
    raw: {
      pages: [
        { keys: ["https://opencodeguide.com/zh/docs/intro/"], clicks: 10, impressions: 500, ctr: 0.02, position: 8 },
        { keys: ["https://opencodeguide.com/zh/docs/config/"], clicks: 1, impressions: 120, ctr: 0.0083, position: 12 },
        { keys: ["https://opencodeguide.com/zh/docs/cli/"], clicks: 0, impressions: 40, ctr: 0, position: 4 },
      ],
    },
  };
}

test("enumerateDocs：只取根目录英文源，语言目录单独统计", () => {
  const tree = [
    { type: "blob", path: "services/site/src/docs/content/index.mdx", sha: "s1" },
    { type: "blob", path: "services/site/src/docs/content/cli/index.mdx", sha: "s2" },
    { type: "blob", path: "services/site/src/docs/content/cli/tui.mdx", sha: "s3" },
    { type: "blob", path: "services/site/src/docs/content/zh/cli.mdx", sha: "s4" },
    { type: "blob", path: "services/site/src/docs/content/zh/index.mdx", sha: "s5" },
    { type: "blob", path: "services/site/src/docs/content/zht/cli.mdx", sha: "s6" },
    { type: "blob", path: "services/site/src/docs/content/notes.md", sha: "s7" },
    { type: "tree", path: "services/site/src/docs/content/dir", sha: "s8" },
  ];

  const { files, locales } = enumerateDocs(tree, "services/site/src/docs/content");
  const slugs = files.map((file) => file.slug).sort();
  assert.deepEqual(slugs, ["cli", "cli/tui", "index"]);
  assert.equal(locales.zh.length, 2);
  assert.deepEqual(locales.zh.map((item) => item.slug).sort(), ["cli", "index"]);
  assert.equal(locales.zht.length, 1);

  assert.equal(docSlug("index.mdx"), "index");
  assert.equal(docSlug("a/index.mdx"), "a");
  assert.equal(docSlug("a/b.mdx"), "a/b");
});

test("routeFromPageFile：route group 不进 URL，动态路由跳过", () => {
  assert.equal(
    routeFromPageFile(path.join(repoRoot, "app/(main)/en/(articles)/how-to-update-opencode/page.mdx")),
    "/en/how-to-update-opencode/",
  );
  assert.equal(routeFromPageFile(path.join(repoRoot, "app/(zh)/zh/docs/config/page.mdx")), "/zh/docs/config/");
  assert.equal(routeFromPageFile(path.join(repoRoot, "app/page.mdx")), "/");
});

test("buildSourceIndex：app 页面 + skills + courses 都能映射到源文件", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "content-index-"));
  fs.mkdirSync(path.join(dir, "app/(main)/en/foo"), { recursive: true });
  fs.writeFileSync(
    path.join(dir, "app/(main)/en/foo/page.mdx"),
    "export const metadata = { title: 'Foo Guide' }\n\n# Foo\n",
  );
  fs.mkdirSync(path.join(dir, "content/skills/en"), { recursive: true });
  fs.writeFileSync(path.join(dir, "content/skills/en/bar.mdx"), "---\ntitle: Bar Skill\n---\n\n# Bar\n");
  fs.mkdirSync(path.join(dir, "content/courses"), { recursive: true });
  fs.writeFileSync(path.join(dir, "content/courses/demo.json"), "{}");

  const index = buildSourceIndex({ root: dir });
  const foo = index.get("https://opencodeguide.com/en/foo");
  const bar = index.get("https://opencodeguide.com/en/skills/bar");
  const course = index.get("https://opencodeguide.com/zh/courses/demo");

  assert.equal(foo?.route, "/en/foo/");
  assert.equal(foo?.title, "Foo Guide");
  assert.equal(bar?.title, "Bar Skill");
  assert.equal(course?.file, "content/courses/demo.json");

  fs.rmSync(dir, { recursive: true, force: true });
});

test("站点页面：有流量但不在 docs 映射里也会进审计，下滑进 P5", () => {
  const gsc = gscFixture();
  gsc.raw.pages.push({
    keys: ["https://opencodeguide.com/en/declining/"],
    clicks: 30,
    impressions: 600,
    ctr: 0.05,
    position: 8,
  });
  gsc.raw.prevPages = [
    {
      keys: ["https://opencodeguide.com/en/declining/"],
      clicks: 100,
      impressions: 900,
      ctr: 0.111,
      position: 7,
    },
  ];

  const audit = buildAudit({
    pageMap: pageMapFixture(),
    manifest: manifestFixture(),
    processed: { intro: { upstreamSha: "sha-intro-old" } },
    gsc,
    localInfo: { "/en/declining/": { file: "app/(main)/en/declining/page.mdx", lastModified: "2026-11-20" } },
    today,
  });

  const row = audit.rows.find((item) => item.localUrl === "/en/declining/");
  assert.ok(row, "站点页面要出现在 rows 里");
  assert.equal(row.source, "site");
  assert.equal(row.priority, "P5");
  assert.equal(row.trend.clickDelta, -70);
  assert.equal(audit.stats.P5, 1);
  assert.equal(audit.stats.sitePages, 1);

  const markdown = renderAuditMarkdown(audit);
  assert.match(markdown, /流量明显下滑/u);
  assert.match(markdown, /\/en\/declining\//u);
});

test("P5 边界：掉到上窗口 80% 不触发", () => {
  const gsc = gscFixture();
  gsc.raw.pages.push({
    keys: ["https://opencodeguide.com/en/mild/"],
    clicks: 80,
    impressions: 900,
    ctr: 0.09,
    position: 6,
  });
  gsc.raw.prevPages = [
    { keys: ["https://opencodeguide.com/en/mild/"], clicks: 100, impressions: 1000, ctr: 0.1, position: 6 },
  ];

  const audit = buildAudit({
    pageMap: pageMapFixture(),
    manifest: manifestFixture(),
    processed: {},
    gsc,
    localInfo: {},
    today,
  });

  const row = audit.rows.find((item) => item.localUrl === "/en/mild/");
  assert.notEqual(row.priority, "P5");
});

test("期望 CTR：按均位分段，未知返回 null", () => {
  assert.equal(expectedCtr(1), 0.28);
  assert.equal(expectedCtr(3), 0.1);
  assert.equal(expectedCtr(8), 0.025);
  assert.equal(expectedCtr(15), 0.01);
  assert.equal(expectedCtr(30), 0.005);
  assert.equal(expectedCtr(0), null);
  assert.equal(expectedCtr(null), null);
});

test("P2 只抓「明显低于该位置期望」的页", () => {
  const gsc = gscFixture();
  gsc.raw.pages.push({
    keys: ["https://opencodeguide.com/en/low-ctr/"],
    clicks: 2,
    impressions: 400,
    ctr: 0.005,
    position: 3.2,
  });

  const audit = buildAudit({
    pageMap: pageMapFixture(),
    manifest: manifestFixture(),
    processed: {},
    gsc,
    localInfo: {},
    today,
  });

  const low = audit.rows.find((row) => row.localUrl === "/en/low-ctr/");
  assert.equal(low.priority, "P2");
  assert.equal(low.expectedCtr, 0.1);

  // 均位 8 的 2% CTR 不算异常（期望 2.5%，阈值 1.25%），不应该进 P2
  const intro = audit.rows.find((row) => row.slug === "intro");
  assert.notEqual(intro.priority, "P2");
});

test("未提交的改动按 mtime 算最后修改（不要拿旧 commit 日期）", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "audit-mtime-"));
  const file = path.join(dir, "page.mdx");
  fs.writeFileSync(file, "# x");

  const index = new Map([
    ["https://opencodeguide.com/x", { file: "page.mdx", route: "/x/", title: "X" }],
  ]);
  const info = collectLocalInfo(index, { root: dir, dirty: new Set(["page.mdx"]) });
  const expected = fs.statSync(file).mtime.toISOString().slice(0, 10);

  assert.equal(info.get("https://opencodeguide.com/x").lastModified, expected);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("cannibalization：同一查询被多页命中时聚合，按总曝光排序", () => {
  const rows = buildCannibalization(
    [
      {
        url: "/en/mcp/",
        queries: [
          { query: "opencode mcp", clicks: 10, impressions: 500, position: 8.5 },
          { query: "mcp only hub", clicks: 1, impressions: 30, position: 7 },
        ],
      },
      {
        url: "/en/opencode-mcp/",
        queries: [{ query: "opencode mcp", clicks: 5, impressions: 300, position: 9 }],
      },
      {
        url: "/en/cli-mcp/",
        queries: [{ query: "opencode cli mcp", clicks: 0, impressions: 50, position: 8 }],
      },
    ],
    { minImpressions: 100 },
  );

  assert.equal(rows.length, 1);
  assert.equal(rows[0].query, "opencode mcp");
  assert.equal(rows[0].totalImpressions, 800);
  assert.deepEqual(rows[0].pages.map((page) => page.url), ["/en/mcp/", "/en/opencode-mcp/"]);
});

test("cannibalization：低于曝光阈值或只有一页时不报", () => {
  const rows = buildCannibalization(
    [
      { url: "/a/", queries: [{ query: "q1", impressions: 10, clicks: 0, position: 5 }] },
      { url: "/b/", queries: [{ query: "q1", impressions: 5, clicks: 0, position: 6 }] },
      { url: "/a/", queries: [{ query: "q2", impressions: 999, clicks: 0, position: 5 }] },
    ],
    { minImpressions: 100 },
  );
  assert.equal(rows.length, 0);
});

test("canonical 自检：外部域名 / 他页 / 自指 / 合并", () => {
  assert.match(
    checkCanonical({ route: "/en/x/", canonical: "https://opencode.com/docs/usage" }).reason,
    /外部域名/u,
  );
  assert.match(
    checkCanonical({ route: "/en/x/", canonical: "https://opencodeguide.com/en/y" }).reason,
    /本站其他路由/u,
  );
  assert.equal(checkCanonical({ route: "/en/x/", canonical: "/en/x" }), null);
  assert.equal(checkCanonical({ route: "/en/x/", canonical: "/en/x/" }), null);
  assert.equal(checkCanonical({ route: "/en/x/", canonical: "/en/mcp" }).severity, "info");
  assert.equal(checkCanonical({ route: "/en/x/", canonical: null }).severity, "error");
});

test("auditMetadata：只扫 app 下的 page.mdx 并识别错误 canonical", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "audit-meta-"));
  fs.mkdirSync(path.join(dir, "app/en/x"), { recursive: true });
  fs.writeFileSync(
    path.join(dir, "app/en/x/page.mdx"),
    "export const metadata = {\n  title: 'X',\n  alternates: { canonical: 'https://opencode.com/x' },\n}\n",
  );

  const index = new Map([
    ["https://opencodeguide.com/en/x", { file: "app/en/x/page.mdx", route: "/en/x/", title: "X" }],
  ]);
  const result = auditMetadata(index, { root: dir });

  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0].reason, /外部域名/u);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("内部链接自检：提取 markdown 与 JSX 链接，只报真正断链", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "audit-links-"));
  fs.mkdirSync(path.join(dir, "app/en/a"), { recursive: true });
  fs.writeFileSync(
    path.join(dir, "app/en/a/page.mdx"),
    "# A\n\n[ok](/en/b)\n[bad](/en/missing)\n<a href=\"/en/b\">b</a>\n[ext](https://example.com)\n",
  );

  const index = new Map([
    ["https://opencodeguide.com/en/a", { file: "app/en/a/page.mdx", route: "/en/a/" }],
    ["https://opencodeguide.com/en/b", { file: "app/en/b/page.mdx", route: "/en/b/" }],
  ]);

  const links = extractInternalLinks(fs.readFileSync(path.join(dir, "app/en/a/page.mdx"), "utf8"));
  assert.ok(links.includes("/en/b"));
  assert.ok(links.includes("/en/missing"));
  assert.ok(!links.some((link) => link.startsWith("https://")));

  const broken = auditLinks(index, { root: dir });
  assert.equal(broken.length, 1);
  assert.equal(broken[0].link, "/en/missing");

  fs.rmSync(dir, { recursive: true, force: true });
});

test("法务/联系页不参与内容待办分层", () => {
  assert.equal(isNonContentRoute("/contact/"), true);
  assert.equal(isNonContentRoute("/privacy/"), true);
  assert.equal(isNonContentRoute("/zh/refund-policy/"), true);
  assert.equal(isNonContentRoute("/en/mcp/"), false);

  const gsc = gscFixture();
  gsc.raw.pages.push({
    keys: ["https://opencodeguide.com/contact/"],
    clicks: 0,
    impressions: 200,
    ctr: 0,
    position: 8,
  });

  const audit = buildAudit({
    pageMap: pageMapFixture(),
    manifest: manifestFixture(),
    processed: {},
    gsc,
    localInfo: {},
    today,
  });

  const contact = audit.rows.find((row) => row.localUrl === "/contact/");
  assert.equal(contact.priority, null);
});

test("metadata 字段解析：反引号开头 / 转义引号 / 缺失", () => {
  const block = [
    'export const metadata = {',
    '  title: "A `code` title",',
    '  description: "He said \\"hi\\" and left",',
    '  alternates: { canonical: "/en/x" },',
    '}',
  ].join("\n");

  assert.equal(extractMetadataField(block, "title"), "A `code` title");
  assert.equal(extractMetadataField(block, "description"), 'He said "hi" and left');
  assert.equal(extractMetadataField(block, "canonical"), "/en/x");
  assert.equal(extractMetadataField(block, "keywords"), null);
});

test("indexGscPages：合并 #anchor 变体而不是覆盖主页面", () => {
  const index = indexGscPages([
    { keys: ["https://opencodeguide.com/en/x/"], clicks: 540, impressions: 19147, ctr: 0.0282, position: 5 },
    { keys: ["https://opencodeguide.com/en/x/#manual-updates"], clicks: 0, impressions: 186, ctr: 0, position: 7.8 },
    { keys: ["https://opencodeguide.com/en/x/#faq"], clicks: 0, impressions: 25, ctr: 0, position: 8.8 },
  ]);

  const merged = index.get("https://opencodeguide.com/en/x");
  assert.equal(merged.clicks, 540);
  assert.equal(merged.impressions, 19358);
  assert.ok(merged.position > 5 && merged.position < 5.1);
});

test("daysBetween：按 UTC 日历日计算", () => {
  assert.equal(daysBetween("2026-11-01", "2026-12-01"), 30);
  assert.equal(daysBetween("2026-11-30", "2026-12-01"), 1);
  assert.equal(daysBetween(null, "2026-12-01"), null);
});

test("lookupGscPage：尾斜杠、index.html、缺失都正确", () => {
  const gsc = gscFixture();
  assert.equal(lookupGscPage(gsc, "/zh/docs/config/")?.impressions, 120);
  assert.equal(lookupGscPage(gsc, "/zh/docs/config")?.impressions, 120);
  assert.equal(lookupGscPage(gsc, "/zh/docs/nope"), null);
  assert.equal(lookupGscPage(null, "/zh/docs/config"), null);
});

test("分层：上游变更按曝光分 P0/P1，未变更按流量分 P2/P3/P4", () => {
  const audit = buildAudit({
    pageMap: pageMapFixture(),
    manifest: manifestFixture(),
    processed: {
      intro: { upstreamSha: "sha-intro-old", processedAt: "2026-10-24T09:31:29.327Z" },
      config: { upstreamSha: "sha-config-old", processedAt: "2026-10-24T09:31:29.327Z" },
    },
    gsc: gscFixture(),
    localInfo: {
      "/zh/docs/intro": { lastModified: "2026-01-01", file: "intro/page.mdx" },
      "/zh/docs/config": { lastModified: "2026-11-20", file: "config/page.mdx" },
      "/zh/docs/cli": { lastModified: "2026-11-25", file: "cli/page.mdx" },
    },
    today,
  });

  assert.equal(audit.meta.externalSkipped, 1, "外部 URL 要跳过");
  assert.equal(audit.stats.mapped, 3);
  assert.equal(audit.stats.changed, 2, "config + cli（cli 从未同步）");
  assert.equal(audit.stats.exposedChanged, 2);

  const bySlug = Object.fromEntries(audit.rows.map((row) => [row.slug, row]));
  assert.equal(bySlug.config.priority, "P0", "上游变了且有 120 曝光");
  assert.equal(bySlug.cli.priority, "P1", "从未同步但曝光 < 100");
  assert.equal(bySlug.intro.priority, "P3", "均位 8.6 的 2% CTR 不低于期望一半，落到 P3");
  assert.equal(bySlug.intro.staleDays, 334);
  assert.ok(bySlug.config.reasons.some((reason) => reason.includes("上游内容已变")));
});

test("结构变化：所有页面都判为删除时给警告，而不是静默报 66 个删除", () => {
  const audit = buildAudit({
    pageMap: pageMapFixture(),
    manifest: manifestFixture(),
    processed: {},
    currentShas: { __commit: "newcommit", somethingElse: { sha: "x" } },
    gsc: gscFixture(),
    localInfo: {},
    today,
  });

  assert.equal(audit.stats.removed, audit.stats.mapped);
  assert.match(audit.meta.structureWarning ?? "", /contentPath/u);
  const markdown = renderAuditMarkdown(audit);
  assert.match(markdown, /目录结构可能变了/u);
});

test("官方中文与新增页面：识别 zh 覆盖率和未启用 slug", () => {
  const audit = buildAudit({
    pageMap: pageMapFixture(),
    manifest: manifestFixture(),
    processed: {},
    currentShas: {
      __commit: "newcommit",
      __contentPath: "services/site/src/docs/content",
      __locales: { zh: 73, ja: 70 },
      __localeSlugs: { zh: ["intro", "config", "brand-new"], ja: ["intro"] },
      intro: { sha: "sha-intro-v2" },
      config: { sha: "sha-config-v2" },
      cli: { sha: "sha-cli-v2" },
      "brand-new": { sha: "sha-brand-new" },
    },
    gsc: gscFixture(),
    localInfo: {},
    today,
  });

  const zh = audit.meta.officialLocales.find((item) => item.locale === "zh");
  assert.equal(zh.count, 73);
  assert.equal(zh.overlap, 2, "zh 里 intro/config 与 page-map 重合，brand-new 不在");
  assert.equal(audit.meta.newUpstream.length, 1);
  assert.equal(audit.meta.newUpstream[0].slug, "brand-new");

  const markdown = renderAuditMarkdown(audit);
  assert.match(markdown, /上游官方中文/u);
  assert.match(markdown, /上游新增页面/u);
});

test("contentPath 搬目录时自动探测（services/www → services/site）", async () => {
  const fetchImpl = async (url) => {
    if (url.includes("/git/ref/heads/")) {
      return { ok: true, json: async () => ({ object: { sha: "commit456" } }) };
    }
    return {
      ok: true,
      json: async () => ({
        truncated: false,
        tree: [
          { type: "blob", path: "services/site/src/docs/content/index.mdx", sha: "s1" },
          { type: "blob", path: "services/site/src/docs/content/zh/index.mdx", sha: "s2" },
        ],
      }),
    };
  };

  const shas = await fetchLiveUpstreamShas(
    { repo: "x/y", branch: "dev", contentPath: "services/www/src/docs/content" },
    { fetchImpl },
  );

  assert.equal(shas.__contentPath, "services/site/src/docs/content");
  assert.equal(shas.__detected, true);
  assert.equal(shas.index.sha, "s1");
  assert.equal(shas.__locales.zh, 1);
});

test("上游已删除的页面单独归类，不参与 P0/P1", () => {
  const pageMap = pageMapFixture();
  pageMap.pages.gone = { localUrl: "/zh/docs/gone", action: "update", titleZh: "已删除" };

  const audit = buildAudit({
    pageMap,
    manifest: manifestFixture(),
    processed: {},
    gsc: gscFixture(),
    localInfo: {},
    today,
  });

  assert.equal(audit.stats.removed, 1);
  assert.equal(audit.removed[0].slug, "gone");
  assert.equal(audit.removed[0].priority, null);
});

test("实时 sha 优先于快照：快照没变但上游已变也能抓出来", () => {
  const audit = buildAudit({
    pageMap: pageMapFixture(),
    manifest: manifestFixture(),
    processed: {
      intro: { upstreamSha: "sha-intro-old" },
      config: { upstreamSha: "sha-config-old" },
    },
    currentShas: {
      __commit: "dddddddd",
      intro: { sha: "sha-intro-v2" },
      config: { sha: "sha-config-old" },
      cli: { sha: "sha-cli-new" },
    },
    gsc: gscFixture(),
    localInfo: {},
    today,
  });

  assert.equal(audit.meta.upstream.source, "live");
  assert.equal(audit.meta.upstream.liveCommit, "dddddddd");
  const intro = audit.rows.find((row) => row.slug === "intro");
  assert.equal(intro.upstreamChanged, true, "快照里 intro 没变，但实时 sha 变了");
  assert.equal(intro.priority, "P0");
});

test("Markdown：章节齐全、命令可复制、无 NaN", () => {
  const audit = buildAudit({
    pageMap: pageMapFixture(),
    manifest: manifestFixture(),
    processed: { intro: { upstreamSha: "sha-intro-old" } },
    gsc: gscFixture(),
    localInfo: { "/zh/docs/config": { lastModified: "2026-09-01" } },
    today,
  });
  const markdown = renderAuditMarkdown(audit);

  assert.match(markdown, /# 内容更新审计/u);
  assert.match(markdown, /## 摘要/u);
  assert.match(markdown, /上游已变 \+ 有曝光/u);
  assert.match(markdown, /npm run docs:sync -- --only config/u);
  assert.match(markdown, /\/zh\/docs\/config/u);
  assert.doesNotMatch(markdown, /NaN|undefined/u);
});

test("GitHub tree 解析：index 与 x/index 归一成 slug，非 mdx 忽略", async () => {
  const fetchImpl = async (url) => {
    if (url.includes("/git/ref/heads/")) {
      return { ok: true, json: async () => ({ object: { sha: "commit123" } }) };
    }
    return {
      ok: true,
      json: async () => ({
        truncated: false,
        tree: [
          { type: "blob", path: "services/www/src/docs/content/index.mdx", sha: "s-index" },
          { type: "blob", path: "services/www/src/docs/content/cli/index.mdx", sha: "s-cli" },
          { type: "blob", path: "services/www/src/docs/content/cli/tui.mdx", sha: "s-tui" },
          { type: "blob", path: "services/www/src/docs/content/readme.md", sha: "s-md" },
          { type: "tree", path: "services/www/src/docs/content/dir", sha: "s-dir" },
        ],
      }),
    };
  };

  const shas = await fetchLiveUpstreamShas(
    { repo: "x/y", branch: "dev", contentPath: "services/www/src/docs/content" },
    { fetchImpl },
  );

  assert.equal(shas.__commit, "commit123");
  assert.equal(shas.index.sha, "s-index");
  assert.equal(shas.cli.sha, "s-cli");
  assert.equal(shas["cli/tui"].sha, "s-tui");
  assert.equal(shas["readme.md"], undefined);
});

test("loadLatestGscReport：按 endDate 取最新，忽略坏文件", () => {
  const dir = fs.mkdtempSync(path.join(repoRoot, ".tmp/gsc-pick-"));
  fs.writeFileSync(path.join(dir, "a.json"), JSON.stringify({ meta: { endDate: "2026-11-28" } }));
  fs.writeFileSync(path.join(dir, "b.json"), JSON.stringify({ meta: { endDate: "2026-12-05" } }));
  fs.writeFileSync(path.join(dir, "bad.json"), "{oops");

  const { report, file } = loadLatestGscReport(dir);
  assert.equal(report.meta.endDate, "2026-12-05");
  assert.match(file, /b\.json$/u);

  fs.rmSync(dir, { recursive: true, force: true });
});

test("CLI：能对真实仓库数据生成 md + json", () => {
  const outDir = path.join(repoRoot, ".tmp/content-audit-test");
  fs.rmSync(outDir, { recursive: true, force: true });

  const stdout = execFileSync(
    process.execPath,
    ["scripts/content/audit.mjs", "--out", ".tmp/content-audit-test", "--quiet"],
    { cwd: repoRoot, encoding: "utf8" },
  );

  assert.match(stdout, /报表 \.tmp\/content-audit-test\//u);
  const files = fs.readdirSync(outDir);
  assert.ok(files.some((name) => name.endsWith(".md")));
  assert.ok(files.some((name) => name.endsWith(".json")));

  const markdown = fs.readFileSync(path.join(outDir, files.find((name) => name.endsWith(".md"))), "utf8");
  assert.match(markdown, /内容更新审计/u);
});
