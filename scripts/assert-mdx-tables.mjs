#!/usr/bin/env node
/**
 * MDX 表格渲染回归检查
 * ------------------------------------------------------------
 * `experimental.mdxRs` 默认按 CommonMark 解析，Markdown 表格会被原样输出成
 * 一段 `| ... |` 文本。站点文档大量依赖表格，这个回归很难在 code review 里发现，
 * 所以在构建后直接检查两个代表页面的产物：
 *   - /zh/docs/config/          文档表格
 *   - /zh/opencode-shi-yong/    教程的 4 张表
 *
 * 用法：node scripts/assert-mdx-tables.mjs
 * 退出码：0 通过 / 1 表格没有渲染成 <table>
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

const CHECKS = [
  {
    file: "out/zh/docs/config/index.html",
    label: "/zh/docs/config/",
    minTables: 1,
    rawMarkers: ["| 平台 |", "| -------- |"],
  },
  {
    file: "out/zh/opencode-shi-yong/index.html",
    label: "/zh/opencode-shi-yong/",
    minTables: 4,
    rawMarkers: ["| 方式 |", "| 版本 |"],
  },
];

const problems = [];

for (const check of CHECKS) {
  const file = path.join(ROOT, check.file);
  if (!fs.existsSync(file)) {
    problems.push(`缺少构建产物：${check.file}（先跑 next build）`);
    continue;
  }

  const html = fs.readFileSync(file, "utf8");
  const tables = (html.match(/<table\b/g) ?? []).length;
  if (tables < check.minTables) {
    problems.push(`${check.label} 只有 ${tables} 个 <table>，期望至少 ${check.minTables} 个`);
  }

  for (const marker of check.rawMarkers) {
    if (html.includes(marker)) {
      problems.push(`${check.label} 仍包含未解析的 Markdown 表格文本：${marker}`);
    }
  }
}

if (problems.length > 0) {
  console.error(`✖ MDX 表格渲染检查失败（${problems.length} 项）：`);
  for (const problem of problems) console.error(`  · ${problem}`);
  console.error(
    "\n修复：next.config.mjs 的 experimental.mdxRs 需要显式开启 GFM：" +
      "mdxRs: { mdxType: 'gfm' }。改完重新 build。",
  );
  process.exit(1);
}

console.log(
  `✔ MDX 表格渲染正常：${CHECKS.map((check) => `${check.label} ≥${check.minTables}`).join(" · ")}`,
);
