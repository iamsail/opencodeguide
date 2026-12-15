"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { trackCourseCtaClick } from "@/lib/analytics";

interface CourseCtaLinkProps {
  href: string;
  label: string;
  course: string;
  placement: string;
  locale: "zh" | "en";
  /** trial = 免费试听；course = 主入口课程/全站通详情；secondary = 次入口单课 */
  cta: "trial" | "course" | "secondary";
  emphasis?: boolean;
  /** 是否给站内链接加 UTM；免费试听页的二级 CTA 传 false，避免覆盖上游文档位点 */
  utm?: boolean;
  /** 追加类名，用于紧凑卡片等场景调整尺寸/宽度 */
  className?: string;
  /** 可见文案不足时补充无障碍名称，例如带上课程名 */
  "aria-label"?: string;
}

/**
 * 给站内课程链接带上 UTM，让 GA4 能把「课程页访问 / begin_checkout」归因到具体文档位点。
 * 点击事件本身用 placement 参数即时上报；UTM 负责点击之后的会话归因。
 */
function withCtaTracking(href: string, placement: string, locale: "zh" | "en"): string {
  if (!href.startsWith("/")) return href;
  try {
    const url = new URL(href, "https://opencodeguide.com");
    url.searchParams.set("utm_source", "opencodeguide");
    url.searchParams.set("utm_medium", "course_cta");
    url.searchParams.set("utm_campaign", placement);
    url.searchParams.set("utm_content", locale);
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return href;
  }
}

/**
 * 课程 CTA 的链接本体。
 * 单独拆成客户端组件，让外层的 CourseCTA 继续做服务端数据组装，
 * 同时把点击埋点限制在真正需要 hydration 的最小范围。
 */
export function CourseCtaLink({
  href,
  label,
  course,
  placement,
  locale,
  cta,
  emphasis = false,
  utm = true,
  className = "",
  "aria-label": ariaLabel,
}: CourseCtaLinkProps) {
  const trackedHref = utm ? withCtaTracking(href, placement, locale) : href;

  const track = () => {
    trackCourseCtaClick({ course, placement, locale, cta, destination: trackedHref });
  };

  return (
    <Link
      href={trackedHref}
      onClick={track}
      data-course-cta-link={cta}
      data-placement={placement}
      aria-label={ariaLabel}
      className={`${
        emphasis
          ? "inline-flex items-center justify-center gap-2 rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-gray-700 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-gray-200"
          : "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:text-gray-100 dark:hover:bg-gray-900"
      } ${className}`}
    >
      {label}
      <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </Link>
  );
}
