"use client";

import { useCallback, type MouseEvent } from "react";
import { ArrowRight, CreditCard, Mail } from "lucide-react";

interface BuyButtonProps {
  /** 购买入口地址：成员站 `/buy/...`（需登录）或 Stripe Payment Link；未配置时为 null */
  href: string | null;
  label: string;
  courseSlug: string;
  planId: string;
  priceUSD: number;
  locale: "zh" | "en";
  /** 未开通支付时的替代动作（等待名单 / 联系页） */
  fallbackHref: string;
  fallbackLabel: string;
  emphasis?: boolean;
  /** 是否在新标签页打开：直连 Stripe 收银台时用 true，同站成员站入口用 false */
  newTab?: boolean;
}

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

const SAFE_PLACEMENT = /^[a-z0-9_-]{1,64}$/i;
const SAFE_GA_CLIENT_ID = /^\d+\.\d+$/;

/** 从 `_ga` cookie 取 GA4 client_id（形如 123456789.1700000000） */
function readGaClientId(): string | null {
  try {
    const match = document.cookie.match(/(?:^|;\s*)_ga=GA\d+\.\d+\.(\d+\.\d+)/);
    if (!match) return null;
    return SAFE_GA_CLIENT_ID.test(match[1]) ? match[1] : null;
  } catch {
    return null;
  }
}

/**
 * 给成员站购买链接补上 GA4 透传参数：
 *   - `ga_client_id`：webhook 回传 purchase 时用它归因到同一个 GA4 会话；
 *   - `placement`：当前课程页 URL 上的 `utm_campaign`（来自文档 CTA），
 *     写入 Checkout metadata，purchase 事件才能按位点拆分。
 * 只处理 `/buy/` 站内链接，Payment Link 等外链保持原样。
 */
function withPurchaseTracking(href: string): string {
  try {
    const url = new URL(href, window.location.origin);
    if (!url.pathname.startsWith("/buy/")) return href;

    const clientId = readGaClientId();
    if (clientId) url.searchParams.set("ga_client_id", clientId);

    const placement = new URLSearchParams(window.location.search).get("utm_campaign");
    if (placement && SAFE_PLACEMENT.test(placement)) {
      url.searchParams.set("placement", placement);
    }
    return url.toString();
  } catch {
    return href;
  }
}

/**
 * 购买按钮。
 * 默认指向成员站 `/buy/<slug>/<plan>`（必须先 Google 登录，权益绑定登录邮箱）；
 * 应急回退模式下才直连 Stripe Payment Link（纯跳转，与 output: 'export' 兼容）。
 * 点击时上报 GA4 begin_checkout（含课程与计划），便于和 Stripe 收款记录对账。
 */
export function BuyButton({
  href,
  label,
  courseSlug,
  planId,
  priceUSD,
  locale,
  fallbackHref,
  fallbackLabel,
  emphasis = false,
  newTab = false,
}: BuyButtonProps) {
  const track = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      try {
        window.gtag?.("event", "begin_checkout", {
          currency: "USD",
          value: priceUSD,
          items: [
            {
              item_id: courseSlug,
              item_name: courseSlug,
              item_variant: planId,
            },
          ],
          course: courseSlug,
          plan: planId,
          locale,
        });
      } catch {
        /* analytics must never block checkout */
      }

      // 在默认跳转前把归因参数挂到链接上；失败也要保证用户还能去支付
      try {
        const anchor = event.currentTarget;
        const next = withPurchaseTracking(anchor.href);
        if (next !== anchor.href) anchor.href = next;
      } catch {
        /* best-effort */
      }
    },
    [courseSlug, planId, priceUSD, locale],
  );

  if (!href) {
    return (
      <a
        href={fallbackHref}
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:hover:bg-gray-800"
      >
        <Mail className="h-4 w-4" />
        {fallbackLabel}
      </a>
    );
  }

  return (
    <a
      href={href}
      target={newTab ? "_blank" : undefined}
      rel={newTab ? "noopener noreferrer" : undefined}
      onClick={track}
      className={
        emphasis
          ? "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gray-900 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-gray-700 dark:bg-gray-50 dark:text-gray-900 dark:hover:bg-gray-200"
          : "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-gray-900 px-4 py-3 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-100 dark:border-gray-100 dark:text-gray-100 dark:hover:bg-gray-800"
      }
    >
      <CreditCard className="h-4 w-4" />
      {label}
      <ArrowRight className="h-4 w-4" />
    </a>
  );
}
