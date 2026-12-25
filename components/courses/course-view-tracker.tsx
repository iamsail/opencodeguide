"use client";

import { useEffect, useRef } from "react";

import {
  trackCourseViewItem,
  type CourseViewItemContext,
} from "@/lib/analytics";

interface CourseViewTrackerProps {
  course: string;
  courseTitle: string;
  locale: "zh" | "en";
  context: CourseViewItemContext;
  lesson?: string;
}

/**
 * 课程漏斗上段：课程详情页 / 免费试听页加载后上报一次 GA4 `view_item`。
 *
 * 不渲染可见内容。GA 的 gtag 由 layout 里的 afterInteractive 脚本注入，
 * 可能晚于首屏 effect：这里短暂轮询等 window.gtag 就绪再上报（最多约 6 秒），
 * 未配置 GA（没有 NEXT_PUBLIC_GA_ID）时静默超时，不往 dataLayer 塞无效事件。
 * 用 ref 吸收 StrictMode 的重复 effect，不影响导航后的再次浏览。
 */
export function CourseViewTracker({
  course,
  courseTitle,
  locale,
  context,
  lesson,
}: CourseViewTrackerProps) {
  const lastTracked = useRef<string | null>(null);

  useEffect(() => {
    const key = [locale, context, course, lesson ?? ""].join("|");
    if (lastTracked.current === key) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;

    const sendWhenGtagReady = () => {
      if (cancelled) return;
      const win = window as Window & { gtag?: unknown };
      if (typeof win.gtag === "function") {
        lastTracked.current = key;
        trackCourseViewItem({ course, courseTitle, locale, context, lesson });
        return;
      }
      // GoogleAnalytics 的 afterInteractive 脚本最迟在 hydration 后注入；给足网络/调度余量。
      if (attempts < 30) {
        attempts += 1;
        timer = setTimeout(sendWhenGtagReady, 200);
      }
    };

    sendWhenGtagReady();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [course, courseTitle, locale, context, lesson]);

  return null;
}
