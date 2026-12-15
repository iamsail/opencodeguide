/**
 * import-zh 的纯函数测试：不联网、不写文件。
 */

import assert from "node:assert/strict";
import test from "node:test";

import { cleanZhTitle, stripUnhostedAssetLinks, zhSourceCandidates } from "./zh-import.mjs";
import { appendLocalBlocks, extractLocalBlocks, stripLocalBlocks } from "./local-blocks.mjs";
import { replaceBodyPreservingLocal } from "./generate.mjs";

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

const LOCAL_BLOCK = `{/* opencodeguide:local:start */}
---

<CourseCTA course="all-access" locale="zh" placement="config-zh" />
{/* opencodeguide:local:end */}`;

test("extractLocalBlocks：提取带标记的本地区块", () => {
  const source = `正文\n\n${LOCAL_BLOCK}\n`;
  assert.deepEqual(extractLocalBlocks(source), [LOCAL_BLOCK]);
  assert.deepEqual(extractLocalBlocks("没有本地区块"), []);
});

test("extractLocalBlocks：标记不成对时报错，避免静默丢内容", () => {
  const missingEnd = `{/* opencodeguide:local:start */}\n<CourseCTA />`;
  assert.throws(() => extractLocalBlocks(missingEnd), /本地区块标记不成对/);
});

test("stripLocalBlocks：去掉本地区块，保留正文", () => {
  const out = stripLocalBlocks(`正文第一段\n\n${LOCAL_BLOCK}\n`);
  assert.equal(out, "正文第一段");
});

test("appendLocalBlocks：新正文末尾追加本地区块", () => {
  const out = appendLocalBlocks("新正文", [LOCAL_BLOCK]);
  assert.equal(out, `新正文\n\n${LOCAL_BLOCK}\n`);
});

test("replaceBodyPreservingLocal：保留 metadata 与本地区块，替换正文", () => {
  const existing = `export const metadata = {
  title: "配置",
}

旧正文

${LOCAL_BLOCK}
`;
  const out = replaceBodyPreservingLocal(existing, "上游新正文");

  assert.match(out, /export const metadata = \{\n  title: "配置",\n\}/);
  assert.ok(out.includes("上游新正文"));
  assert.ok(!out.includes("旧正文"));
  assert.ok(out.includes(LOCAL_BLOCK));
});

test("replaceBodyPreservingLocal：缺 metadata 时拒绝覆盖", () => {
  assert.throws(() => replaceBodyPreservingLocal("旧正文", "新正文"), /缺少 export const metadata/);
});
