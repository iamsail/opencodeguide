#!/usr/bin/env node
/**
 * 文档 → 课程 CTA 的回归检查
 * ------------------------------------------------------------
 * 这些 CTA 是「用文档流量给课程导流」的唯一入口。它们直接写在 MDX 里，
 * 而 docs-sync 会用上游正文覆盖页面，所以必须在 build 时确认它们还在。
 *
 * 检查三件事：
 *   1. 高流量页面仍然存在，并且仍带 <CourseCTA>；
 *   2. CTA 的 course / locale / placement 与清单一致；
 *   3. 全站 placement 不重复（同一个位点只对应一个页面，GA4 才能归因）。
 *
 * 用法：node scripts/courses/assert-course-ctas.mjs
 * 退出码：0 通过 / 1 有缺失或重复
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

/**
 * 清单顺序按 GSC 点击/曝光从高到低。
 * 新增 CTA 时把页面和 placement 加到这里，CI 会一起守住。
 */
const REQUIRED = [
  {
    file: "app/(main)/en/(articles)/how-to-update-opencode/page.mdx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "update-guide",
  },
  {
    file: "app/(main)/en/(docs)/cli-commands/page.mdx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "cli-commands",
  },
  {
    file: "app/(main)/en/(docs)/mcp/page.mdx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "mcp-hub",
  },
  {
    file: "app/(main)/en/(docs)/installation/page.mdx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "installation",
  },
  {
    file: "app/(main)/en/(docs)/neovim-integration/page.mdx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "neovim",
  },
  {
    file: "app/(main)/en/(docs)/docs/configure/agents/page.mdx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "agents-config",
  },
  {
    file: "app/(main)/en/(articles)/opencode-claude/page.mdx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "claude-integration",
  },
  {
    file: "app/(main)/en/(docs)/opencode-skills/page.mdx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "skills",
  },
  {
    file: "app/(main)/en/(articles)/oh-my-opencode-best-practices/page.mdx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "oh-my-opencode",
  },
  {
    file: "app/(main)/en/(docs)/opencode-with-ollama/page.mdx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "ollama",
  },
  {
    file: "app/(main)/en/(docs)/use-cases/page.mdx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "use-cases",
  },
  {
    file: "app/(main)/en/(articles)/opencode-mcp/page.mdx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "opencode-mcp",
  },
  {
    file: "app/(main)/en/(docs)/what-is-opencode/page.mdx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "what-is-opencode",
  },
  {
    file: "app/(main)/en/(articles)/opencode-mcp-playwright/page.mdx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "playwright-mcp",
  },
  {
    file: "app/(main)/en/(docs)/oh-my-opencode/quick-start/page.mdx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "oh-my-opencode-quickstart",
  },
  {
    file: "app/(main)/en/(docs)/oh-my-opencode/page.mdx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "oh-my-opencode-hub",
  },
  {
    file: "app/(main)/en/(articles)/opencode-anthropic-auth/page.mdx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "anthropic-auth",
  },
  {
    file: "app/(main)/en/skills/page.tsx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "skills-index",
  },
  {
    file: "app/(zh)/zh/(articles)/opencode-shi-yong/page.mdx",
    locale: "zh",
    course: "ai-coding-workflow",
    placement: "tutorial-zh",
  },
  {
    file: "app/(zh)/zh/docs/page.mdx",
    locale: "zh",
    course: "ai-coding-workflow",
    placement: "docs-home-zh",
  },
  {
    file: "app/(zh)/zh/docs/troubleshooting/page.mdx",
    locale: "zh",
    course: "ai-coding-workflow",
    placement: "troubleshooting-zh",
  },
  {
    file: "app/(zh)/zh/docs/intro/page.mdx",
    locale: "zh",
    course: "ai-coding-workflow",
    placement: "intro-zh",
  },
  {
    file: "app/(zh)/zh/docs/config/page.mdx",
    locale: "zh",
    course: "ai-coding-workflow",
    placement: "config-zh",
  },
  {
    file: "app/(zh)/zh/(articles)/install/page.mdx",
    locale: "zh",
    course: "ai-coding-workflow",
    placement: "install-zh",
  },
  {
    file: "app/(zh)/zh/(articles)/how-to-update-opencode/page.mdx",
    locale: "zh",
    course: "ai-coding-workflow",
    placement: "update-guide-zh",
  },
  {
    file: "app/(zh)/zh/(articles)/opencode-claude/page.mdx",
    locale: "zh",
    course: "ai-coding-workflow",
    placement: "claude-integration-zh",
  },
];

/**
 * 正文「学习意图位」的紧凑课程卡（CourseIntentCard）。
 * 它们和页尾 <CourseCTA> 同时存在，placement 必须与页尾不同。
 */
const REQUIRED_INTENT = [
  {
    file: "app/(main)/en/(docs)/installation/page.mdx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "install-intent",
  },
  {
    file: "app/(main)/en/(articles)/how-to-update-opencode/page.mdx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "update-intent",
  },
  {
    file: "app/(main)/en/(docs)/what-is-opencode/page.mdx",
    locale: "en",
    course: "ai-coding-workflow",
    placement: "intro-intent",
  },
  {
    file: "app/(zh)/zh/(articles)/how-to-update-opencode/page.mdx",
    locale: "zh",
    course: "ai-coding-workflow",
    placement: "update-intent-zh",
  },
];

function read(file) {
  try {
    return fs.readFileSync(path.join(ROOT, file), "utf8");
  } catch {
    return null;
  }
}

function attr(source, name) {
  const match = source.match(new RegExp(`${name}="([^"]+)"`));
  return match?.[1] ?? null;
}

/** 取某个组件在源码里的第一个开标签，避免把同页其他组件的 placement 误当成它的 */
function openingTag(source, component) {
  const match = source.match(new RegExp(`<${component}\\b[^>]*>`));
  return match?.[0] ?? null;
}

function walk(dir, collected = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
      walk(full, collected);
    } else if (
      entry.isFile() &&
      (entry.name.endsWith(".mdx") || entry.name.endsWith(".tsx"))
    ) {
      collected.push(full);
    }
  }
  return collected;
}

function main() {
  const errors = [];
  const seenPlacements = new Map();

  // 埋点实现被误删时，CTA 还在但 GA4 会静默归零，这里一并守住。
  const analytics = read("lib/analytics.ts");
  if (!analytics?.includes("course_cta_click")) {
    errors.push("lib/analytics.ts 里找不到 course_cta_click 事件名");
  }
  const ctaLink = read("components/courses/course-cta-link.tsx");
  if (!ctaLink?.includes("trackCourseCtaClick")) {
    errors.push("components/courses/course-cta-link.tsx 没有调用 trackCourseCtaClick");
  }
  if (!ctaLink?.includes("utm_medium")) {
    errors.push("components/courses/course-cta-link.tsx 没有给课程链接加 UTM 归因参数");
  }
  if (!ctaLink?.includes("data-placement={placement}")) {
    errors.push("components/courses/course-cta-link.tsx 的链接缺少 data-placement 属性");
  }

  // 教程是这一轮的主承接页，站内入口不能只剩侧栏一条。
  const tutorialEntries = [
    ["components/site-header.tsx", "中文 Header 教程入口"],
    ["components/site-footer.tsx", "中文 Footer 教程入口"],
    ["lib/docs-config.ts", "文档侧栏教程入口"],
    ["app/(zh)/zh/docs/page.mdx", "中文文档首页教程入口"],
    ["app/(zh)/zh/page.tsx", "中文站首页教程入口"],
  ];
  for (const [file, label] of tutorialEntries) {
    if (!read(file)?.includes("/zh/opencode-shi-yong")) {
      errors.push(`${label} 丢失：${file} 里找不到 /zh/opencode-shi-yong`);
    }
  }

  // 免费试听页读完后的课程入口：这是「文档 → 试听 → 课程」链路的最后一跳。
  const lessonView = read("components/courses/lesson-view.tsx");
  if (!lessonView?.includes('placement="free-lesson"')) {
    errors.push("免费试听页缺少课程 CTA（components/courses/lesson-view.tsx 里找不到 placement=\"free-lesson\"）");
  }
  if (!lessonView?.includes("utm={false}")) {
    errors.push("免费试听页的二级 CTA 没有关闭 UTM，可能会覆盖上游文档位点的归因");
  }

  // 教程的静态锚点/目录：文档内链会用到这些锚点，丢失后链接会落到页首。
  const tutorialPage = read("app/(zh)/zh/(articles)/opencode-shi-yong/page.mdx");
  for (const anchor of ["quick-start", "install", "connect", "first-session", "agents", "mcp", "faq"]) {
    if (!tutorialPage?.includes(`id="${anchor}"`)) {
      errors.push(`教程缺少静态锚点 id="${anchor}"（见 docs/courses/12-course-cta-instrumentation.md）`);
    }
  }

  for (const item of REQUIRED) {
    const source = read(item.file);
    if (source === null) {
      errors.push(`缺少页面：${item.file}`);
      continue;
    }
    const tag = openingTag(source, "CourseCTA");
    if (!tag) {
      errors.push(`缺少 <CourseCTA>：${item.file}`);
      continue;
    }

    const course = attr(tag, "course");
    const locale = attr(tag, "locale");
    const placement = attr(tag, "placement");

    if (course !== item.course) {
      errors.push(`${item.file}: course 应为 "${item.course}"，实际 "${course ?? "缺失"}"`);
    }
    if (locale !== item.locale) {
      errors.push(`${item.file}: locale 应为 "${item.locale}"，实际 "${locale ?? "缺失"}"`);
    }
    if (placement !== item.placement) {
      errors.push(`${item.file}: placement 应为 "${item.placement}"，实际 "${placement ?? "缺失"}"`);
    }
  }

  for (const item of REQUIRED_INTENT) {
    const source = read(item.file);
    if (source === null) {
      errors.push(`缺少页面：${item.file}`);
      continue;
    }
    const tag = openingTag(source, "CourseIntentCard");
    if (!tag) {
      errors.push(`缺少 <CourseIntentCard>：${item.file}`);
      continue;
    }

    const course = attr(tag, "course");
    const locale = attr(tag, "locale");
    const placement = attr(tag, "placement");

    if (course !== item.course) {
      errors.push(`${item.file}: CourseIntentCard course 应为 "${item.course}"，实际 "${course ?? "缺失"}"`);
    }
    if (locale !== item.locale) {
      errors.push(`${item.file}: CourseIntentCard locale 应为 "${item.locale}"，实际 "${locale ?? "缺失"}"`);
    }
    if (placement !== item.placement) {
      errors.push(`${item.file}: CourseIntentCard placement 应为 "${item.placement}"，实际 "${placement ?? "缺失"}"`);
    }
  }

  // 全站扫描：同一个 placement 只能出现一次，否则 GA4 无法按页面归因。
  // 页尾 <CourseCTA> 与正文 <CourseIntentCard> 共享同一命名空间，新旧位点不能撞名。
  for (const file of walk(path.join(ROOT, "app"))) {
    const source = fs.readFileSync(file, "utf8");
    for (const match of source.matchAll(/<CourseCTA\b[^>]*>|<CourseIntentCard\b[^>]*>/g)) {
      const placement = attr(match[0], "placement");
      if (!placement) continue;
      const relative = path.relative(ROOT, file);
      if (seenPlacements.has(placement)) {
        errors.push(
          `placement "${placement}" 重复：${seenPlacements.get(placement)} 与 ${relative}`,
        );
      } else {
        seenPlacements.set(placement, relative);
      }
    }
  }

  if (errors.length > 0) {
    console.error(`✖ 文档课程 CTA 检查失败（${errors.length} 项）：`);
    for (const error of errors) console.error(`  · ${error}`);
    console.error(
      "\n修复：把 <CourseCTA ... /> 加回对应 MDX 末尾，并确认 placement 与脚本清单一致。" +
        "新增位点请同时更新 scripts/courses/assert-course-ctas.mjs 与 docs/courses/12-course-cta-instrumentation.md。",
    );
    return 1;
  }

  console.log(
    `✔ 文档课程 CTA 正常：${REQUIRED.length} 个页尾位点 + ${REQUIRED_INTENT.length} 个意图位，placement 唯一，course / locale 与清单一致`,
  );
  return 0;
}

process.exit(main());
