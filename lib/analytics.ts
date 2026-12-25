/**
 * GA4 事件上报的最小封装。
 *
 * 站点是静态导出，`gtag` 只在浏览器里存在；所有调用都必须容忍：
 *   - 未配置 NEXT_PUBLIC_GA_ID（本地开发 / 预览）
 *   - 广告拦截插件把 gtag 拦掉
 *   - 在 SSR / 构建期被意外调用
 *
 * 因此这里不抛错、不阻塞导航，只做一次 best-effort 上报。
 */

interface AnalyticsWindow extends Window {
  gtag?: (...args: unknown[]) => void;
  dataLayer?: unknown[];
}

export type CourseCtaPlacement =
  | "update-guide"
  | "update-guide-zh"
  | "cli-commands"
  | "mcp-hub"
  | "mcp-hub-zh"
  | "installation"
  | "installation-zh"
  | "agents-config"
  | "neovim"
  | "claude-integration"
  | "claude-integration-zh"
  | "skills"
  | "oh-my-opencode"
  | "ollama"
  | "use-cases"
  | "opencode-mcp"
  | "what-is-opencode"
  | "playwright-mcp"
  | "oh-my-opencode-quickstart"
  | "oh-my-opencode-hub"
  | "anthropic-auth"
  | "skills-index"
  | "troubleshooting-zh"
  | "intro-zh"
  | "config-zh"
  | "tutorial-zh"
  | "docs-home-zh"
  | "free-lesson"
  | "install-zh"
  | "install-intent"
  | "install-intent-zh"
  | "update-intent"
  | "update-intent-zh"
  | "intro-intent";

export interface CourseCtaClickPayload {
  course: string;
  /** 哪个页面位点带来的点击，用于比较「哪类文档带来购买意图」 */
  placement: CourseCtaPlacement | string;
  locale: "zh" | "en";
  /** trial = 免费试听；course = 主入口课程/全站通详情；secondary = 次入口单课 */
  cta: "trial" | "course" | "secondary";
  /** 链接目标，便于在 GA4 里按落地页拆分 */
  destination: string;
}

/**
 * 上报 GA4 自定义事件 `course_cta_click`。
 *
 * 事件参数刻意保持扁平：GA4 自定义维度注册后可直接用于探索报告，
 * 不需要在 BigQuery 里再拆 items 数组。
 */
export function trackCourseCtaClick(payload: CourseCtaClickPayload): void {
  if (typeof window === "undefined") return;

  try {
    const win = window as AnalyticsWindow;
    const params = {
      ...payload,
      page_path: window.location.pathname,
      page_location: window.location.href,
    };

    if (typeof win.gtag === "function") {
      win.gtag("event", "course_cta_click", params);
      return;
    }

    // gtag 还没加载完时，先推 dataLayer；GTM/gtag 初始化后会消费掉。
    if (Array.isArray(win.dataLayer)) {
      win.dataLayer.push({ event: "course_cta_click", ...params });
    }
  } catch {
    // 埋点失败不能影响用户点击链接
  }
}


export type CourseViewItemContext = "course" | "trial";

export interface CourseViewItemPayload {
  course: string;
  courseTitle: string;
  locale: "zh" | "en";
  /** course = 课程详情页；trial = 免费试听课时页 */
  context: CourseViewItemContext;
  /** 试听课时页的课时 slug */
  lesson?: string;
}

/**
 * 上报 GA4 `view_item`（课程详情页 / 免费试听页加载时）。
 *
 * 标准 items 数组交给 GA4 电商报告，另带扁平的 course/locale/context/lesson
 * 便于按课程与入口拆分；不传 value，避免把浏览误算成收入。
 */
export function trackCourseViewItem(payload: CourseViewItemPayload): void {
  if (typeof window === "undefined") return;

  try {
    const win = window as AnalyticsWindow;
    const params = {
      course: payload.course,
      locale: payload.locale,
      context: payload.context,
      ...(payload.lesson ? { lesson: payload.lesson } : {}),
      items: [
        {
          item_id: payload.course,
          item_name: payload.courseTitle,
          item_category: "course",
        },
      ],
      page_path: window.location.pathname,
      page_location: window.location.href,
    };

    if (typeof win.gtag === "function") {
      win.gtag("event", "view_item", params);
      return;
    }

    if (Array.isArray(win.dataLayer)) {
      win.dataLayer.push({ event: "view_item", ...params });
    }
  } catch {
    // 埋点失败不能影响课程页加载
  }
}
