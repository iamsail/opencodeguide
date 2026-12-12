#!/usr/bin/env node
/**
 * 教程关键词观察
 * ------------------------------------------------------------
 * 目标：确认 `opencode 教程` 是否从 11.5 进到前 5，以及教程页有没有开始拿点击。
 * 数据源是仓库里已经生成的 GSC JSON 报告（reports/gsc/<endDate>.json），
 * 不调用 API，所以没有 GSC secret 也能在本地跑。
 *
 * 用法：
 *   node scripts/seo/tutorial-watch.mjs
 *   node scripts/seo/tutorial-watch.mjs --report reports/gsc/2026-12-05.json
 *   node scripts/seo/tutorial-watch.mjs --json
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const REPORT_DIR = path.join(ROOT, "reports/gsc");

const TRACKED_QUERIES = [
  "opencode 教程",
  "opencode教程",
  "opencode 安装教程",
  "opencode使用教程",
  "opencode tutorial",
];

const TRACKED_PAGES = [
  "/zh/opencode-shi-yong/",
  "/zh/docs/usage/",
  "/zh/docs/troubleshooting/",
];

function parseArgs(argv) {
  const args = { report: null, json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--report") args.report = argv[++i] ?? null;
    else if (arg === "--json") args.json = true;
    else if (arg === "--help" || arg === "-h") {
      console.log(
        "用法：node scripts/seo/tutorial-watch.mjs [--report reports/gsc/<date>.json] [--json]",
      );
      process.exit(0);
    }
  }
  return args;
}

function latestReport() {
  if (!fs.existsSync(REPORT_DIR)) return null;
  const files = fs
    .readdirSync(REPORT_DIR)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .reverse();
  return files.length > 0 ? path.join(REPORT_DIR, files[0]) : null;
}

function normalizePath(raw) {
  try {
    return new URL(raw).pathname.replace(/\/+$/, "/");
  } catch {
    return raw.replace(/\/+$/, "/");
  }
}

function percent(value) {
  return `${(value * 100).toFixed(1)}%`;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const reportPath = args.report ? path.resolve(ROOT, args.report) : latestReport();

  if (!reportPath || !fs.existsSync(reportPath)) {
    console.error("✖ 找不到 GSC JSON 报告。先跑 npm run seo:gsc，或用 --report 指定文件。");
    return 1;
  }

  const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
  const meta = report.meta ?? {};
  const queries = report.raw?.queries ?? [];
  const pages = report.raw?.pages ?? [];

  const queryRows = TRACKED_QUERIES.map((query) => {
    const row = queries.find((item) => item.keys?.[0] === query);
    return {
      query,
      clicks: row?.clicks ?? 0,
      impressions: row?.impressions ?? 0,
      ctr: row?.ctr ?? 0,
      position: row?.position ?? null,
    };
  });

  const pageRows = TRACKED_PAGES.map((page) => {
    const row = pages.find((item) => normalizePath(item.keys?.[0] ?? "") === page);
    return {
      page,
      clicks: row?.clicks ?? 0,
      impressions: row?.impressions ?? 0,
      ctr: row?.ctr ?? 0,
      position: row?.position ?? null,
    };
  });

  const primary = queryRows.find((row) => row.query === "opencode 教程");
  const result = {
    report: path.relative(ROOT, reportPath),
    window: `${meta.startDate ?? "?"} → ${meta.endDate ?? "?"}`,
    primary,
    queries: queryRows,
    pages: pageRows,
    target: { position: 5 },
    gapToTarget:
      primary?.position == null ? null : Math.max(0, Number((primary.position - 5).toFixed(1))),
  };

  if (args.json) {
    console.log(JSON.stringify(result, null, 2));
    return 0;
  }

  console.log(`教程关键词观察 · ${result.window}`);
  console.log(`报告：${result.report}`);
  console.log("");

  console.log("| 查询 | 曝光 | 点击 | CTR | 均位 | 距前 5 |");
  console.log("| :--- | ---: | ---: | ---: | ---: | ---: |");
  for (const row of queryRows) {
    const gap =
      row.position == null || row.query !== "opencode 教程"
        ? "—"
        : row.position <= 5
          ? "已进前 5"
          : `${(row.position - 5).toFixed(1)} 位`;
    console.log(
      `| ${row.query} | ${row.impressions} | ${row.clicks} | ${percent(row.ctr)} | ${
        row.position == null ? "—" : row.position.toFixed(1)
      } | ${gap} |`,
    );
  }

  console.log("");
  console.log("| 页面 | 曝光 | 点击 | CTR | 均位 |");
  console.log("| :--- | ---: | ---: | ---: | ---: |");
  for (const row of pageRows) {
    console.log(
      `| ${row.page} | ${row.impressions} | ${row.clicks} | ${percent(row.ctr)} | ${
        row.position == null ? "—" : row.position.toFixed(1)
      } |`,
    );
  }

  console.log("");
  if (primary?.position == null) {
    console.log("⚠ `opencode 教程` 在当前窗口没有曝光，先确认教程页是否被收录/被抓取。");
  } else if (primary.position <= 5) {
    console.log(`✔ \`opencode 教程\` 均位 ${primary.position.toFixed(1)}，已达到前 5 目标。`);
  } else {
    console.log(
      `→ \`opencode 教程\` 均位 ${primary.position.toFixed(1)}，距前 5 还差 ${result.gapToTarget} 位。`,
    );
  }

  return 0;
}

process.exit(main());
