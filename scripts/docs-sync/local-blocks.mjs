/**
 * 同步上游文档时，页面里有些内容只属于本站（课程 CTA、教程内链等），不能随正文一起被覆盖。
 * 用一对注释把这类区块包起来，同步时从旧文件里提取出来，生成新正文后再追加回去：
 *
 *   {/* opencodeguide:local:start *\/}
 *   ...
 *   {/* opencodeguide:local:end *\/}
 *
 * 标记必须成对；区块内容可以包含任意 MDX。
 */

const START_RE = /\{\/\*\s*opencodeguide:local:start\s*\*\/\}/g;
const END_RE = /\{\/\*\s*opencodeguide:local:end\s*\*\/\}/g;
const BLOCK_RE = /\{\/\*\s*opencodeguide:local:start\s*\*\/\}[\s\S]*?\{\/\*\s*opencodeguide:local:end\s*\*\/\}/g;

/** 提取页面中所有带标记的本地区块（连同标记一起返回，便于原样写回）。 */
export function extractLocalBlocks(source) {
  const text = String(source ?? "");
  const starts = text.match(START_RE)?.length ?? 0;
  const ends = text.match(END_RE)?.length ?? 0;
  if (starts !== ends) {
    throw new Error(
      `本地区块标记不成对：local:start ${starts} 个 / local:end ${ends} 个。请先修正标记再同步。`,
    );
  }
  return [...text.matchAll(BLOCK_RE)].map((match) => match[0].trim());
}

/** 去掉页面中的本地区块，用于把旧正文当翻译风格参照时避免把本地内容带进译文。 */
export function stripLocalBlocks(source) {
  return String(source ?? "")
    .replace(BLOCK_RE, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** 在生成的新正文末尾追加保留下来的本地区块。 */
export function appendLocalBlocks(body, blocks) {
  const cleanBody = String(body ?? "").trimEnd();
  if (!blocks?.length) return cleanBody;
  return `${cleanBody}\n\n${blocks.join("\n\n")}\n`;
}
