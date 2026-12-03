/**
 * 上游 docs 目录枚举（docs-sync 与内容审计共用）
 * ---------------------------------------------------------------------------
 * 上游仓库在 2026-11 把文档从 services/www 搬到 services/site，并同时提供了
 * 官方多语言目录（zh / zht / ja / ko ...）。这个模块负责：
 *   1. 只把「根目录」的 mdx 当作英文源（对应我们的 page-map slug）；
 *   2. 把语言目录单独统计出来（官方中文可以直接当同步源，不必再翻译）；
 *   3. 统一 index.mdx → index、x/index.mdx → x 的 slug 规则。
 */

/** 上游 docs 下的语言目录（两字母 + 繁体 zh 的 zht） */
export const DOC_LOCALES = new Set([
  "ar",
  "br",
  "da",
  "de",
  "es",
  "fr",
  "it",
  "ja",
  "ko",
  "no",
  "pl",
  "ru",
  "th",
  "tr",
  "uk",
  "zh",
  "zht",
]);

/** 相对 content/ 的路径 → slug：index.mdx → index，cli/index.mdx → cli，cli/tui.mdx → cli/tui */
export function docSlug(relativePath) {
  const withoutExt = String(relativePath).replace(/\.mdx$/u, "");
  if (withoutExt === "index") return "index";
  if (withoutExt.endsWith("/index")) return withoutExt.slice(0, -"/index".length);
  return withoutExt;
}

/**
 * @param {Array<{type:string,path:string,sha:string}>} treeEntries  GitHub git tree 的 tree 数组
 * @param {string} contentPath  例如 services/site/src/docs/content
 * @returns {{files: Array<{slug:string,path:string,sha:string}>, locales: Record<string, Array<{slug:string,path:string,sha:string}>>}}
 */
export function enumerateDocs(treeEntries, contentPath) {
  const prefix = `${String(contentPath).replace(/\/+$/u, "")}/`;
  const files = new Map();
  const locales = {};

  for (const entry of treeEntries ?? []) {
    if (entry.type !== "blob") continue;
    if (!entry.path.startsWith(prefix) || !entry.path.endsWith(".mdx")) continue;

    const rel = entry.path.slice(prefix.length);
    const segments = rel.split("/");
    const maybeLocale = segments.length > 1 ? segments[0] : null;

    if (maybeLocale && DOC_LOCALES.has(maybeLocale)) {
      const localeRel = segments.slice(1).join("/");
      (locales[maybeLocale] ??= []).push({
        slug: docSlug(localeRel),
        path: entry.path,
        sha: entry.sha,
      });
      continue;
    }

    const slug = docSlug(rel);
    files.set(slug, { slug, path: entry.path, sha: entry.sha });
  }

  return { files: [...files.values()], locales };
}
