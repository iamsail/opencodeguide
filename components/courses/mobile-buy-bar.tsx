"use client";

import { useEffect, useState } from "react";
import { PlayCircle } from "lucide-react";

import { BuyButton } from "@/components/courses/buy-button";

interface MobileBuyBarProps {
  locale: "zh" | "en";
  courseSlug: string;
  planId: string;
  priceUSD: number;
  priceLabel: string;
  priceSuffix?: string;
  buyLabel: string;
  href: string | null;
  fallbackHref: string;
  fallbackLabel: string;
  newTab?: boolean;
  trialHref: string | null;
  trialLabel: string;
  /** 滚到购买区后隐藏底栏，避免重复遮挡正文 */
  hideAnchorId?: string;
}

/**
 * 375–1023px 首屏固定购买栏（L1-b）。
 * - `lg` 及以上隐藏，桌面用右侧价格卡。
 * - 主 Buy 占满可用宽度、高 ≥44px，并留出 iOS 安全区。
 * - 一旦滚到 #pricing（真实价格卡），底栏永久隐藏，不与正文重复遮挡。
 */
export function MobileBuyBar({
  locale,
  courseSlug,
  planId,
  priceUSD,
  priceLabel,
  priceSuffix,
  buyLabel,
  href,
  fallbackHref,
  fallbackLabel,
  newTab = false,
  trialHref,
  trialLabel,
  hideAnchorId = "pricing",
}: MobileBuyBarProps) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const target = document.getElementById(hideAnchorId);
    if (!target || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setHidden(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [hideAnchorId]);

  if (hidden) return null;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white/95 backdrop-blur dark:border-gray-800 dark:bg-gray-950/95 lg:hidden"
      data-mobile-buy-bar="true"
    >
      <div className="mx-auto w-full max-w-6xl px-4 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-sm text-gray-700 dark:text-gray-300">
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {locale === "zh" ? "价格" : "Price"}
            </span>{" "}
            <span className="font-semibold text-gray-900 dark:text-gray-50">{priceLabel}</span>
            {priceSuffix ? <span className="text-xs text-gray-500">{priceSuffix}</span> : null}
          </p>
          {trialHref && (
            <a
              href={trialHref}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border border-gray-300 px-3 text-xs font-semibold text-gray-900 dark:border-gray-700 dark:text-gray-100"
            >
              <PlayCircle className="h-4 w-4" />
              {trialLabel}
            </a>
          )}
        </div>
        <div className="mt-1">
          <BuyButton
            href={href}
            label={buyLabel}
            courseSlug={courseSlug}
            planId={planId}
            priceUSD={priceUSD}
            locale={locale}
            fallbackHref={fallbackHref}
            fallbackLabel={fallbackLabel}
            emphasis
            newTab={newTab}
          />
        </div>
      </div>
    </div>
  );
}
