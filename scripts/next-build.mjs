#!/usr/bin/env node
/**
 * next build 包装器：强制 NODE_ENV=production
 * ------------------------------------------------------------
 * 背景：如果 shell 或本机环境注入了 NODE_ENV=development（或其它非 production 值），
 * `next build` 只会打印一句 "non-standard NODE_ENV" 警告，然后照常构建：
 * 运行时按 NODE_ENV 加载 react.development.js / react.production.js 两份副本，
 * 两份 ReactSharedInternals 各自持有 dispatcher，静态导出时随机若干页
 * （含内置 /_global-error）抛出：
 *
 *   TypeError: Cannot read properties of null (reading 'useContext')
 *
 * 失败页集合每次都不一样，看起来像"偶发 prerender 失败"，实际是环境变量问题。
 * 本仓库实测：NODE_ENV=development → 构建退出 1；NODE_ENV 未设置（CI 同款）→ 退出 0。
 *
 * GitHub Actions 不设 NODE_ENV，线上构建一直正常；本包装器让本地 / agent 机器上的
 * `npm run build` 与 CI 行为一致，不依赖调用者当前 shell 的 NODE_ENV。
 *
 * 用法：node scripts/next-build.mjs（由 package.json 的 build 脚本调用）
 * 退出码：透传 next build 的退出码
 */

import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const nextBin = path.join(
  path.dirname(require.resolve("next/package.json")),
  "dist/bin/next",
);

process.env.NODE_ENV = "production";

const result = spawnSync(
  process.execPath,
  [nextBin, "build", ...process.argv.slice(2)],
  {
    stdio: "inherit",
    env: process.env,
  },
);

if (result.error) {
  console.error(result.error);
  process.exit(1);
}
process.exit(result.status ?? 1);
