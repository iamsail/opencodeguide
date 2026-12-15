#!/usr/bin/env node
/**
 * 用官方 zh 译文更新本站中文页（不调用翻译模型）
 * ---------------------------------------------------------------------------
 * 背景：上游 2026-11 起在 services/site/src/docs/content/zh/ 提供官方中文。
 * 对「上游已变、但曝光很低」的 P1 页面，直接导入官方译文比重新翻译更快，
 * 也不会引入新的术语漂移；正文仍走 transform（剥 frontmatter、重写内链、CodeTabs 转换）。
 *
 * 用法：
 *   node scripts/docs-sync/import-zh.mjs --only permissions,cli/commands
 *   node scripts/docs-sync/import-zh.mjs --only permissions --dry-run
 *   node scripts/docs-sync/import-zh.mjs --all --dry-run
 *
 * 注意：只更新正文；已有页面的 metadata（title/canonical/hreflang）原样保留。
 * 页面里用 `{/* opencodeguide:local:start *\/}` / `{/* opencodeguide:local:end *\/}`
 * 包起来的本地区块（课程 CTA、教程内链等）会被提取并追加回新正文末尾。
 */
import fs from "node:fs";

import { loadPageMap, localUrlToMdxPath } from "./lib.mjs";
import { transformSource } from "./transform.mjs";
import { generatePage } from "./generate.mjs";
import { loadProcessed, saveProcessed } from "./diff.mjs";
import { cleanZhTitle, stripUnhostedAssetLinks, zhSourceCandidates } from "./zh-import.mjs";

const REPO = "anomalyco/opencode";
const CONTENT_PATH = "services/site/src/docs/content";
const ZH_ROOT = `${CONTENT_PATH}/zh`;

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function fetchZhSource(slug, commit) {
  // 目录型页面在树上可能是 zh/build/index.mdx，而不是 zh/build.mdx
  const candidates = zhSourceCandidates(slug, ZH_ROOT);
  let lastStatus = null;

  for (const filePath of candidates) {
    const url = `https://raw.githubusercontent.com/${REPO}/${commit}/${filePath}`;
    const response = await fetch(url, {
      headers: { "user-agent": "opencodeguide-import-zh" },
      signal: AbortSignal.timeout(30_000),
    });
    if (response.ok) return response.text();
    lastStatus = response.status;
  }

  throw new Error(`zh/${slug} 返回 HTTP ${lastStatus}`);
}

async function main() {
  const only = argValue("--only");
  const all = process.argv.includes("--all");
  const dryRun = process.argv.includes("--dry-run");
  const ref = argValue("--ref") || process.env.UPSTREAM_REF;

  if (!only && !all) {
    console.error("用法：node scripts/docs-sync/import-zh.mjs --only slug1,slug2 [--dry-run]  或 --all");
    process.exit(1);
  }

  const pageMap = await loadPageMap();
  const manifest = JSON.parse(fs.readFileSync(new URL("../../.upstream/manifest.json", import.meta.url), "utf8"));
  const commit = ref || manifest.commitSha;
  const processed = await loadProcessed();

  const slugs = only
    ? only.split(",").map((slug) => slug.trim()).filter(Boolean)
    : Object.keys(pageMap.pages).filter((slug) => {
        const action = pageMap.pages[slug]?.action;
        return action !== "defer" && action !== "legacy";
      });

  const imported = [];
  const skipped = [];
  const failed = [];

  for (const slug of slugs) {
    const mapping = pageMap.pages[slug];
    if (!mapping || mapping.action === "defer" || mapping.action === "legacy") {
      skipped.push(`${slug}（未启用）`);
      continue;
    }
    if (/^https?:\/\//u.test(mapping.localUrl ?? "")) {
      skipped.push(`${slug}（外部链接）`);
      continue;
    }

    try {
      const source = await fetchZhSource(slug, commit);
      const transformed = transformSource(source, pageMap);
      const frontmatterTitle = transformed.frontmatterTitle;
      const body = stripUnhostedAssetLinks(transformed.body);

      if (dryRun) {
        console.log(
          `  [dry] ${slug}: 标题="${frontmatterTitle || "(无)"}" 正文 ${body.length} 字符 / ${body.split("\n").length} 行`,
        );
        continue;
      }

      const mdxPath = localUrlToMdxPath(mapping.localUrl);
      const action = fs.existsSync(mdxPath) ? "update" : mapping.action;
      const result = await generatePage({
        slug,
        action,
        localUrl: mapping.localUrl,
        titleZh: cleanZhTitle(frontmatterTitle) || mapping.titleZh || slug,
        translatedTitle: cleanZhTitle(frontmatterTitle),
        translatedBody: body,
      });

      processed[slug] = {
        upstreamSha: manifest.files?.[slug]?.sha ?? processed[slug]?.upstreamSha ?? null,
        action: mapping.action,
        localUrl: mapping.localUrl,
        processedAt: new Date().toISOString(),
      };

      imported.push({ slug, mode: result.mode, chars: body.length });
      console.log(`  ✓ ${slug} → ${mapping.localUrl}（${result.mode}，${body.length} 字符）`);
    } catch (error) {
      failed.push({ slug, error: error.message.split("\n")[0] });
      console.error(`  ✖ ${slug}: ${error.message.split("\n")[0]}`);
    }
  }

  if (dryRun) {
    console.log(`\n干跑完成：${slugs.length} 个候选，未写文件。`);
    return;
  }

  await saveProcessed(processed);
  console.log(`\n完成：成功 ${imported.length} / 跳过 ${skipped.length} / 失败 ${failed.length}`);
  if (skipped.length) console.log(`跳过：${skipped.join("、")}`);
  if (imported.length) {
    console.log("下一步：npm run build 验证内链与 MDX；确认无误后再提交。");
  }
  if (failed.length) process.exitCode = 1;
}

await main();
