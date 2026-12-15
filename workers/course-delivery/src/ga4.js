/**
 * GA4 Measurement Protocol：把「服务端确认的付款」回传给 Google Analytics。
 *
 * 为什么放在 webhook 而不是感谢页：
 *   - 感谢页会丢（用户关页面、广告拦截、跨域回跳），而 webhook 是收款事实；
 *   - 以 D1 `orders` 为唯一订单口径：GA4 只做归因与看板，订单数量永远回 D1 对。
 *
 * 设计约束：
 *   - 未配置 GA4_MEASUREMENT_ID / GA4_API_SECRET 时静默跳过，不影响交付；
 *   - 任何网络 / HTTP 错误都吞掉并返回 { sent: false }，绝不让 GA4 阻塞或触发
 *     Stripe 重试（重试只会重复发信，不会让 GA4 更可靠）；
 *   - `transaction_id` 用 D1 order id：同一订单重复发送时 GA4 会按它去重。
 */

const COLLECT_ENDPOINT = "https://www.google-analytics.com/mp/collect";
const DEBUG_ENDPOINT = "https://www.google-analytics.com/debug/mp/collect";
const DEFAULT_TIMEOUT_MS = 2000;

/** GA4 自定义维度只接受短标识；超长 / 特殊字符会让事件被整条丢弃 */
const SAFE_DIMENSION = /^[a-z0-9_-]{1,64}$/i;
/** `_ga` cookie 里的 client_id 形如 123456789.1700000000 */
const SAFE_CLIENT_ID = /^[A-Za-z0-9._-]{1,128}$/;

function safeDimension(value, fallback) {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return SAFE_DIMENSION.test(trimmed) ? trimmed : fallback;
}

function safeClientId(value, fallback) {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return SAFE_CLIENT_ID.test(trimmed) ? trimmed : fallback;
}

export function ga4Configured(settings = {}) {
  return Boolean(settings.ga4MeasurementId && settings.ga4ApiSecret);
}

/**
 * @param {object} order 见 handlers.js 组装：id / courseSlug / planId / amountCents /
 *   currency / locale / clientReferenceId / clientId / placement / cta
 */
export function buildPurchasePayload(order = {}) {
  const orderId = String(order.id ?? "");
  const courseSlug = safeDimension(order.courseSlug, "unknown");
  const planId = safeDimension(order.planId, "unknown");
  const locale = order.locale === "zh" ? "zh" : "en";
  const currency = String(order.currency || "usd").toUpperCase();
  const amountCents = Number.isFinite(order.amountCents) ? order.amountCents : 0;
  const value = Math.round(amountCents) / 100;

  const clientReferenceId =
    typeof order.clientReferenceId === "string" && order.clientReferenceId.trim()
      ? order.clientReferenceId.trim().slice(0, 256)
      : `${courseSlug}:${planId}`;

  const params = {
    // 对账主键：与 D1 orders.id 一致；GA4 按它去重
    transaction_id: orderId,
    value,
    currency,
    // 以下四个自定义维度与 L3-ops 注册的命名保持一致：
    // placement / course / cta / locale
    course: courseSlug,
    placement: safeDimension(order.placement, "course_page"),
    cta: safeDimension(order.cta, "course"),
    locale,
    // 站点链接里带的 slug:plan，便于在 Stripe / GA4 之间交叉核对
    client_reference_id: clientReferenceId,
    plan: planId,
    items: [
      {
        item_id: courseSlug,
        item_name: courseSlug,
        item_variant: planId,
        price: value,
        quantity: 1,
      },
    ],
  };

  return {
    // 服务端没有浏览器会话，优先用公开站透传的 GA client_id；
    // 缺失时退到 Stripe session id（每个订单唯一，至少不会串号）。
    client_id: safeClientId(order.clientId, orderId || courseSlug),
    events: [{ name: "purchase", params }],
  };
}

/**
 * @returns {Promise<{sent: boolean, skipped?: boolean, reason?: string, status?: number}>}
 *   永不抛错：调用方不需要 try/catch，也不应该因为 GA4 失败改变交付结果。
 */
export async function sendPurchaseEvent({
  settings = {},
  order = {},
  fetchImpl = globalThis.fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  logger = console,
} = {}) {
  if (!ga4Configured(settings)) {
    return { sent: false, skipped: true, reason: "ga4_not_configured" };
  }

  const endpoint = settings.ga4Debug ? DEBUG_ENDPOINT : COLLECT_ENDPOINT;
  const url = `${endpoint}?measurement_id=${encodeURIComponent(
    settings.ga4MeasurementId,
  )}&api_secret=${encodeURIComponent(settings.ga4ApiSecret)}`;
  const payload = buildPurchasePayload(order);

  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller?.signal,
    });

    // 调试端点永远返回 200 + JSON 校验结果，真正要看的是 validationMessages
    if (settings.ga4Debug && response.ok) {
      const detail = await response.json().catch(() => null);
      const messages = detail?.validationMessages ?? [];
      if (messages.length > 0) {
        logger.warn(`[ga4] debug 校验有告警：${JSON.stringify(messages).slice(0, 500)}`);
      }
    }

    if (!response.ok) {
      return { sent: false, reason: `http_${response.status}`, status: response.status };
    }
    return { sent: true, status: response.status };
  } catch (error) {
    return { sent: false, reason: error?.name === "AbortError" ? "timeout" : "network_error" };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
