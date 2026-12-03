/**
 * import-zh 的纯函数测试：不联网、不写文件。
 */

import assert from "node:assert/strict";
import test from "node:test";

import { cleanZhTitle, stripUnhostedAssetLinks, zhSourceCandidates } from "./zh-import.mjs";

test("zhSourceCandidates：先文件、后目录型 index.mdx", () => {
  assert.deepEqual(zhSourceCandidates("config"), ["zh/config.mdx", "zh/config/index.mdx"]);
  assert.deepEqual(zhSourceCandidates("build/plugins"), ["zh/build/plugins.mdx", "zh/build/plugins/index.mdx"]);
  assert.deepEqual(zhSourceCandidates("/console/"), ["zh/console.mdx", "zh/console/index.mdx"]);
});

test("stripUnhostedAssetLinks：保留文字、去掉 /assets 链接", () => {
  const body = "可以下载 [W-9 表单](/assets/anomaly-w9.pdf)，也可以看 [文档](/zh/docs/config)。";
  const out = stripUnhostedAssetLinks(body);

  assert.ok(out.includes("W-9 表单"));
  assert.ok(!out.includes("/assets/anomaly-w9.pdf"));
  assert.ok(out.includes("[文档](/zh/docs/config)"), "普通内链不能被误删");
});

test("cleanZhTitle：压缩空白并去首尾", () => {
  assert.equal(cleanZhTitle("  MCP   服务器 \n"), "MCP 服务器");
  assert.equal(cleanZhTitle(null), "");
});
