import { getCourse, getCourseContent, getPlan, type Course, type Locale } from "@/lib/courses";
import { getReadableLessons } from "@/lib/course-lessons";
import { CourseIcon, IconBadge, accentClass } from "@/components/courses/course-visuals";
import { CourseCtaLink } from "@/components/courses/course-cta-link";

interface CourseIntentCardProps {
  /** content/courses/*.json 里的 slug */
  course: string;
  locale: Locale;
  /**
   * 意图位标识，写进 GA4 的 placement 参数。
   * 与页尾原 CTA 的 placement 不同，方便比较「正文意图位」与「页尾」。
   */
  placement: string;
  /** 逐页贴合语境的 headline；不传时用通用文案 */
  heading?: string;
}

/** 从课程数据里取模板数量，避免文案硬编码；取不到时返回 null 并省略该段 */
function getTemplateCount(course: Course, locale: Locale): number | null {
  const plan = getPlan(course, "single") ?? course.plans[0];
  const feature = plan?.features?.[locale]?.find((item) => /templates?|模板/i.test(item));
  const match = feature?.match(/(\d+)/);
  if (!match) return null;
  const count = Number(match[1]);
  return Number.isFinite(count) && count > 0 ? count : null;
}

/**
 * 文档「学习意图位」的紧凑课程卡。
 *
 * 放在导语之后、首个 H2 之前，只渲染一个链接（复用 CourseCtaLink 的点击埋点）。
 * 页尾的完整 CourseCTA 保持原样，两处 placement 不同。
 * 服务端组件：课程标题、节数、免费节数都在构建期读取，无图片、无客户端挂载，CLS 0。
 */
export function CourseIntentCard({ course: courseSlug, locale, placement, heading }: CourseIntentCardProps) {
  const course = getCourse(courseSlug);
  if (!course) return null;

  const content = getCourseContent(course, locale);
  const freeLessons = getReadableLessons(courseSlug, locale);
  const trialLesson = freeLessons[0] ?? null;
  const detailHref = `/${locale}/courses/${courseSlug}`;
  const trialHref = trialLesson ? `${detailHref}/${trialLesson.slug}` : detailHref;
  const templateCount = getTemplateCount(course, locale);

  const hasTrial = Boolean(trialLesson);
  const freeCount = freeLessons.length;

  const copy =
    locale === "zh"
      ? {
          eyebrow: hasTrial ? "相关课程 · 免费试听" : "相关课程",
          heading: heading ?? "把这一页的操作串成 4 小时工作流",
          trialLabel: "免费试听第 1 节",
          detailsLabel: "查看课程详情",
          templates: templateCount ? ` · ${templateCount} 套模板` : "",
          free: hasTrial && freeCount > 0 ? ` · 前 ${freeCount} 节免费` : "",
        }
      : {
          eyebrow: hasTrial ? "Related course · Free preview" : "Related course",
          heading: heading ?? "Turn this page into a 4-hour workflow",
          trialLabel: "Start free preview",
          detailsLabel: "See course details",
          templates: templateCount ? ` · ${templateCount} templates` : "",
          free: hasTrial && freeCount > 0 ? ` · ${freeCount} free lessons (Chinese)` : "",
        };

  const meta =
    locale === "zh"
      ? `${course.lessonCount} 节 · 约 ${course.durationHours}h · 一次买断${copy.templates}${copy.free}`
      : `${course.lessonCount} lessons · ~${course.durationHours}h · one-time purchase${copy.templates}${copy.free}`;

  const ariaLabel =
    locale === "zh"
      ? hasTrial
        ? `免费试听《${content.title}》第 1 节`
        : `查看《${content.title}》课程详情`
      : hasTrial
        ? `Start free preview of ${content.title}`
        : `See course details for ${content.title}`;

  return (
    <aside
      className="not-prose my-6 overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950"
      data-course-intent-card={courseSlug}
      data-placement={placement}
      aria-label={locale === "zh" ? "相关课程" : "Related course"}
    >
      <div className={`h-0.5 w-full bg-gradient-to-r ${accentClass(course.accent)}`} aria-hidden="true" />

      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4 sm:px-5 sm:py-4">
        <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
          <IconBadge
            icon={course.icon}
            accent={course.accent}
            className="h-9 w-9 shrink-0 sm:h-10 sm:w-10"
          />

          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500 dark:text-gray-400">
              <CourseIcon name={course.icon} className="h-3 w-3" />
              {copy.eyebrow}
            </p>

            <p className="mt-1 text-[15px] font-semibold leading-snug tracking-tight text-gray-900 dark:text-gray-50">
              {copy.heading}
            </p>

            <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">{meta}</p>
          </div>
        </div>

        <div className="shrink-0 sm:w-auto">
          <CourseCtaLink
            href={hasTrial ? trialHref : detailHref}
            label={hasTrial ? copy.trialLabel : copy.detailsLabel}
            course={courseSlug}
            placement={placement}
            locale={locale}
            cta={hasTrial ? "trial" : "course"}
            emphasis
            className="min-h-[46px] w-full sm:w-auto sm:min-h-[44px]"
            aria-label={ariaLabel}
          />
        </div>
      </div>
    </aside>
  );
}
