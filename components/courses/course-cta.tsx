import { BookOpen, GraduationCap, PlayCircle } from "lucide-react";

import { getCourse, getCourseContent, formatUSD, type Locale } from "@/lib/courses";
import { getReadableLessons } from "@/lib/course-lessons";
import { CourseIcon, accentClass } from "@/components/courses/course-visuals";
import { CourseCtaLink } from "@/components/courses/course-cta-link";

interface CourseCtaProps {
  /** content/courses/*.json 里的 slug，例如 ai-coding-workflow */
  course: string;
  locale: Locale;
  /**
   * 位点标识，写进 GA4 的 placement 参数。
   * 同一个页面只用一个位点，方便「哪类文档带来购买意图」的对比。
   */
  placement: string;
  /** 可选覆盖，用于让文案贴着当前文档的主题 */
  heading?: string;
  lead?: string;
  /**
   * 是否展示「免费试听」按钮。
   * 文档页默认展示；免费试听页自身传 false，避免链回当前页。
   */
  showTrial?: boolean;
  /** 是否给链接加 UTM；免费试听页的二级 CTA 传 false，保留上游文档位点 */
  utm?: boolean;
  /**
   * bundle 主推时，次入口指向的单课 slug。
   * 默认 AI 编程实战，保持 26 个文档位点「主推全站通、单课次入口」的形态。
   */
  secondaryCourse?: string;
}

/**
 * 文档末尾的「相关课程 / 免费试听」上下文入口。
 *
 * 这是一个服务端组件：课程标题、节数、试听节都由构建期读取，
 * 只有带点击埋点的链接是客户端组件。这样 MDX 里直接写
 * `<CourseCTA course="all-access" locale="zh" placement="troubleshooting-zh" />`
 * 即可，不需要在每个页面重复课程文案。
 *
 * 当 `course` 指向 bundle（all-access）时，主按钮指向全站通详情页，
 * 单课（默认 AI 编程实战）作为次入口；bundle 没有试听页，不渲染试听按钮。
 */
export function CourseCTA({
  course: courseSlug,
  locale,
  placement,
  heading,
  lead,
  showTrial = true,
  utm = true,
  secondaryCourse = "ai-coding-workflow",
}: CourseCtaProps) {
  const course = getCourse(courseSlug);
  if (!course) return null;

  const isBundle = course.kind === "bundle";
  const secondary = isBundle ? getCourse(secondaryCourse) : null;

  const content = getCourseContent(course, locale);
  const freeLessons = isBundle ? [] : getReadableLessons(courseSlug, locale);
  const trialLesson = freeLessons[0] ?? null;

  const detailHref = `/${locale}/courses/${courseSlug}`;
  const trialHref = trialLesson ? `${detailHref}/${trialLesson.slug}` : detailHref;
  const hasTrial = !isBundle && Boolean(trialLesson) && showTrial;

  const bundlePrice = formatUSD(course.plans[0]?.priceUSD ?? 0);
  const secondaryPrice = secondary
    ? formatUSD(secondary.plans[0]?.priceUSD ?? 0)
    : "";
  const secondaryTitle = secondary
    ? getCourseContent(secondary, locale).title.split(/[：:]/)[0].trim()
    : "";

  const copy = isBundle
    ? locale === "zh"
      ? {
          eyebrow: "相关课程 · 全站通",
          heading: heading ?? "一次拿下四门出海实战课",
          lead:
            lead ??
            `《${content.title}》打包四门课共 ${course.lessonCount} 节、约 ${course.durationHours} 小时，覆盖 AI 编程、独立开发、跨境电商与出海 SEO。`,
          trialLabel: "",
          courseLabel: `查看全站通 ${bundlePrice}`,
          secondaryLabel: secondary ? `只看 ${secondaryTitle}（${secondaryPrice}）` : "",
          meta: `${course.lessonCount} 节 · 约 ${course.durationHours} 小时 · 四门课打包`,
        }
      : {
          eyebrow: "Related courses · All-Access",
          heading: heading ?? "Get all four practical courses in one bundle",
          lead:
            lead ??
            `${content.title} bundles all four courses in ${course.lessonCount} lessons (~${course.durationHours}h): AI coding, indie SaaS, cross-border commerce and global SEO.`,
          trialLabel: "",
          courseLabel: `See All-Access ${bundlePrice}`,
          secondaryLabel: secondary ? `Just ${secondaryTitle} (${secondaryPrice})` : "",
          meta: `${course.lessonCount} lessons · ~${course.durationHours}h · four courses bundled`,
        }
    : locale === "zh"
      ? {
          eyebrow: hasTrial ? "相关课程 · 免费试听" : "相关课程",
          heading: heading ?? "把这一页的操作串成完整工作流",
          lead:
            lead ??
            `《${content.title}》共 ${course.lessonCount} 节、约 ${course.durationHours} 小时，把安装、规则、子智能体、MCP 与真实项目交付串成一条可跟做的路径。`,
          trialLabel: "免费试听第 1 节",
          courseLabel: "查看课程目录",
          secondaryLabel: "",
          meta: hasTrial
            ? `${course.lessonCount} 节 · 约 ${course.durationHours} 小时 · 前 2 节免费`
            : `${course.lessonCount} 节 · 约 ${course.durationHours} 小时 · 课程正文为中文`,
        }
      : {
          eyebrow: hasTrial ? "Related course · free preview" : "Related course",
          heading: heading ?? "Go from this page to the full workflow",
          lead:
            lead ??
            `The ${content.title} course connects setup, rules, subagents, MCP and real project delivery in ${course.lessonCount} lessons (~${course.durationHours}h). Lessons are written in Chinese; the commands, configs and templates are directly reusable.`,
          trialLabel: "Start free preview",
          courseLabel: "View course outline",
          secondaryLabel: "",
          meta: hasTrial
            ? `${course.lessonCount} lessons · ~${course.durationHours}h · 2 free lessons`
            : `${course.lessonCount} lessons · ~${course.durationHours}h · Chinese lesson text`,
        };

  return (
    <aside
      className="not-prose my-10 overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950"
      data-course-cta={courseSlug}
      data-placement={placement}
    >
      <div className={`h-1 w-full bg-gradient-to-r ${accentClass(course.accent)}`} aria-hidden="true" />

      <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-2xl">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-gray-500 dark:text-gray-400">
            <CourseIcon name={course.icon} className="h-3.5 w-3.5" />
            {copy.eyebrow}
          </p>

          <h2 className="mt-2 text-lg font-bold tracking-tight text-gray-900 dark:text-gray-50">
            {copy.heading}
          </h2>

          <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-300">{copy.lead}</p>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-gray-500 dark:text-gray-400">
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              {copy.meta}
            </span>
            <span className="inline-flex items-center gap-1.5">
              {hasTrial ? (
                <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {content.title}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2 sm:w-44">
          {hasTrial ? (
            <>
              <CourseCtaLink
                href={trialHref}
                label={copy.trialLabel}
                course={courseSlug}
                placement={placement}
                locale={locale}
                cta="trial"
                emphasis
                utm={utm}
              />
              <CourseCtaLink
                href={detailHref}
                label={copy.courseLabel}
                course={courseSlug}
                placement={placement}
                locale={locale}
                cta="course"
                utm={utm}
              />
            </>
          ) : isBundle ? (
            <>
              <CourseCtaLink
                href={detailHref}
                label={copy.courseLabel}
                course={courseSlug}
                placement={placement}
                locale={locale}
                cta="course"
                emphasis
                utm={utm}
              />
              {secondary ? (
                <CourseCtaLink
                  href={`/${locale}/courses/${secondary.slug}`}
                  label={copy.secondaryLabel}
                  course={secondary.slug}
                  placement={placement}
                  locale={locale}
                  cta="secondary"
                  utm={utm}
                />
              ) : null}
            </>
          ) : (
            <CourseCtaLink
              href={detailHref}
              label={copy.courseLabel}
              course={courseSlug}
              placement={placement}
              locale={locale}
              cta="course"
              emphasis
              utm={utm}
            />
          )}
        </div>
      </div>
    </aside>
  );
}
