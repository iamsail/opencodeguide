/**
 * import-zh 的纯函数：便于离线测试。
 */

/** 官方 zh 文件的候选路径：先试 `<slug>.mdx`，再试目录型 `<slug>/index.mdx` */
export function zhSourceCandidates(slug, root = "zh") {
  const clean = String(slug).replace(/^\/+|\/+$/gu, "");
  return [`${root}/${clean}.mdx`, `${root}/${clean}/index.mdx`];
}

/** 上游的 /assets/* 文件我们并不托管：保留链接文字、去掉链接，避免站内 404 */
export function stripUnhostedAssetLinks(body) {
  return String(body).replace(/\[([^\]]+)\]\(\/assets\/[^)]+\)/gu, "$1");
}

/** 官方中文标题里可能带引号/空白，落盘前去掉首尾噪音 */
export function cleanZhTitle(title) {
  return String(title ?? "")
    .replace(/\s+/gu, " ")
    .trim();
}
