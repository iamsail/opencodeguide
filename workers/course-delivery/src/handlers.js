/**
 * 事件处理：付款成功 → 落单 → 发开通信；退款 → 改状态 → 发通知。
 *
 * 依赖通过 deps 注入（store / mailer / env），因此可以脱离 D1 和
 * Resend 在 `node --test` 里跑完整逻辑（见 test/handlers.test.js）。
 *
 * 错误处理约定：
 *   - 基础设施错误（D1 写失败）向上抛 → 由 index.js 返回 500，让 Stripe 重试；
 *   - 业务不完整（没邮箱、识别不出课程、交付物没配）不抛错 → 记 needs_manual_delivery
 *     并发运营告警，因为重试一万次也不会自动变好；
 *   - 邮件发送失败不抛错 → 订单已落库，用 /admin/resend 补发。
 */

import {
  formatMoney,
  getSettings,
  planLabel,
  courseTitle,
  resolveEmailDelivery,
  resolveLocale,
  resolvePurchase,
} from "./config.js";
import { buildGrantEmail, buildOpsAlert, buildRefundEmail } from "./templates.js";
import { grantEntitlements, normalizeEmail, revokeEntitlements } from "./entitlements.js";
import { sendPurchaseEvent } from "./ga4.js";

const DELIVERABLE_EVENTS = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
]);

function idOf(value) {
  if (!value) return null;
  if (typeof value === "string") return value;
  if (typeof value === "object" && typeof value.id === "string") return value.id;
  return null;
}

/**
 * 从 Checkout Session 组装 GA4 purchase 需要的字段。
 * `placement` / `cta` 只有下单链路透传时才有；缺失时由 ga4.js 用 course_page / course 兜底。
 */
function purchaseFromSession({ orderId, session, courseSlug, planId, locale }) {
  const metadata = session?.metadata || {};
  const reference =
    typeof session?.client_reference_id === "string" && session.client_reference_id.trim()
      ? session.client_reference_id.trim()
      : courseSlug && planId
        ? `${courseSlug}:${planId}`
        : null;

  return {
    id: orderId,
    courseSlug,
    planId,
    amountCents: Number(session?.amount_total ?? 0),
    currency: session?.currency || "usd",
    locale,
    clientReferenceId: reference,
    clientId: metadata.ga_client_id || session?.id || orderId,
    placement: metadata.placement || null,
    cta: metadata.cta || null,
  };
}

/**
 * 服务端回传 purchase（best-effort）。
 * 没有解析出课程/计划时不发：事件的价值就是按课程归因，D1 仍是唯一订单口径。
 */
async function trackPurchase(context, order, analytics) {
  if (!order.courseSlug || !order.planId) return { sent: false, skipped: true };

  const { settings, logger } = context;
  const send = analytics ?? sendPurchaseEvent;

  try {
    const result = await send({ settings, order, logger });
    if (result?.sent) {
      logger.info(`[ga4] purchase 已回传：${order.id} (${order.courseSlug})`);
    } else if (!result?.skipped) {
      // 不回传给 Stripe 重试：重试只会重复发信，GA4 不会因此变得更可靠
      logger.warn(`[ga4] purchase 回传失败（不重试）：${order.id} · ${result?.reason ?? "unknown"}`);
    }
    return result;
  } catch (error) {
    logger.warn(`[ga4] purchase 回传异常（忽略）：${error?.message ?? error}`);
    return { sent: false, reason: "exception" };
  }
}

async function notifyOps(mailer, settings, { title, lines }, logger) {
  if (!settings.supportEmail) {
    logger.warn(`[ops-alert] SUPPORT_EMAIL 未配置，告警仅打日志：${title}`);
    logger.warn(`[ops-alert] ${lines.join(" | ")}`);
    return;
  }
  const alert = buildOpsAlert({ subject: title, lines });
  try {
    await mailer.send({ to: settings.supportEmail, ...alert });
  } catch (error) {
    logger.error(`[ops-alert] 告警邮件发送失败：${error?.message ?? error}`);
  }
}

/**
 * @param {object} event Stripe 事件（已通过签名校验）
 * @param {object} deps  { store, mailer, env, logger?, now?, idFactory? }
 * @returns {Promise<{outcome: string, orderId?: string, reason?: string}>}
 */
export async function processEvent(event, deps) {
  const {
    store,
    mailer,
    env = {},
    logger = console,
    now = () => new Date(),
    idFactory = () => crypto.randomUUID(),
    analytics,
  } = deps;

  const settings = getSettings(env);
  const context = { store, mailer, env, logger, now, idFactory, settings, analytics };

  if (DELIVERABLE_EVENTS.has(event?.type)) return onCheckoutCompleted(event, context);
  if (event?.type === "checkout.session.async_payment_failed") {
    return { outcome: "ignored", reason: "async payment failed, no delivery" };
  }
  if (event?.type === "charge.refunded") return onRefund(event, context);
  if (event?.type === "charge.dispute.created") return onDispute(event, context);

  return { outcome: "ignored", reason: `unhandled event type: ${event?.type}` };
}

async function onCheckoutCompleted(event, context) {
  const { store, mailer, settings, logger, now, idFactory, env, analytics } = context;
  const session = event?.data?.object ?? {};

  if (session.mode && session.mode !== "payment") {
    return { outcome: "ignored", reason: `not a one-off payment (mode=${session.mode})` };
  }

  const paid =
    session.payment_status === "paid" || session.payment_status === "no_payment_required";
  if (!paid) {
    return { outcome: "ignored", reason: `payment not settled (payment_status=${session.payment_status})` };
  }

  // 服务端创建的 Checkout Session 会把「登录邮箱」写进 metadata，优先用它：
  // 这样权益归属与登录身份始终一致，不受买家在 Stripe 页面改动的影响。
  const email =
    normalizeEmail(session.metadata?.email) ||
    normalizeEmail(session.customer_details?.email || session.customer_email);
  const { courseSlug, planId } = resolvePurchase(session);
  const locale = resolveLocale(session);
  const timestamp = new Date(now()).toISOString();

  if (!session.id) {
    throw new Error("checkout.session.completed 缺少 session.id，无法幂等");
  }

  const orderId = idFactory();
  // 交付主入口是成员站（登录即可读），邮件只是通知：没配 COURSE_DELIVERY 时
  // watch 会回退到 /account，所以它不再算「需要人工交付」。
  const delivery = courseSlug && planId ? resolveEmailDelivery(context.env, courseSlug, planId) : null;

  let deliveryNote = null;
  if (!email) deliveryNote = "missing_customer_email";
  else if (!courseSlug || !planId) deliveryNote = "unresolved_course_reference";

  if (delivery?.configError) {
    logger.warn(`[delivery] COURSE_DELIVERY 配置有误，邮件入口回退到账户页：${delivery.configError}`);
  }

  const inserted = await store.insertOrder({
    id: orderId,
    stripeSessionId: session.id,
    stripePaymentIntent: idOf(session.payment_intent),
    email: email || "",
    locale,
    courseSlug: courseSlug || "",
    planId: planId || "",
    amountCents: Number(session.amount_total ?? 0),
    currency: session.currency || "usd",
    status: "paid",
    emailStatus: deliveryNote ? "needs_manual_delivery" : "pending",
    deliveryNote,
    createdAt: timestamp,
    updatedAt: timestamp,
  });

  if (!inserted) {
    // session 已处理过：可能是同一笔付款的重复事件，直接跳过，避免重复发信。
    // 但上一轮可能「订单落库成功、写权益失败」（D1 抖动时 Stripe 会重投），
    // 这里就是唯一的补偿点：补一次幂等授权再返回。
    const existing = await store.findBySession(session.id);
    if (existing && !existing.revoked_at) {
      await grantEntitlements({ store, order: existing, env, logger, now });
      // 上一轮可能「订单落库成功、后续步骤失败」，Stripe 重投时走到这里。
      // GA4 以 transaction_id 去重，所以补发不会重复计数。
      if (existing.status === "paid" && existing.course_slug && existing.plan_id) {
        await trackPurchase(
          context,
          {
            id: existing.id,
            courseSlug: existing.course_slug,
            planId: existing.plan_id,
            amountCents: Number(existing.amount_cents ?? 0),
            currency: existing.currency || "usd",
            locale: existing.locale || "en",
            clientReferenceId: `${existing.course_slug}:${existing.plan_id}`,
            clientId: existing.stripe_session_id,
            placement: null,
            cta: null,
          },
          analytics,
        );
      }
    }
    return { outcome: "duplicate", reason: `session ${session.id} already recorded` };
  }

  // 权益先写：邮件发不出去可以补发，但「已付款却没有阅读权」必须让 Stripe 重试
  //（这里的异常会冒泡到 index.js，返回 500 并撤销幂等标记）。
  const entitlement = await grantEntitlements({
    store,
    order: { id: orderId, email, course_slug: courseSlug, plan_id: planId },
    env,
    logger,
    now,
  });

  // 权益写成功 = 这笔钱对应的课已经交付；此时回传 GA4 purchase。
  // 放在邮件之前：邮件失败不影响「这是一笔成交」的事实。
  await trackPurchase(
    context,
    purchaseFromSession({ orderId, session, courseSlug, planId, locale }),
    analytics,
  );

  if (deliveryNote) {
    const lines = [
      `订单：${session.id}`,
      `邮箱：${email || "（Stripe 未返回邮箱）"}`,
      `课程：${courseSlug || "（无法识别）"} · ${planId || "（无法识别）"}`,
      `金额：${formatMoney(session.amount_total, session.currency)}`,
      `原因：${deliveryNote}`,
    ];
    if (delivery?.configError) lines.push(`配置错误：${delivery.configError}`);
    await notifyOps(
      mailer,
      settings,
      { title: "有订单需要人工交付", lines },
      logger,
    );
    return {
      outcome: "needs_manual_delivery",
      orderId,
      reason: deliveryNote,
      entitlements: entitlement.granted.length,
    };
  }

  const title = courseTitle(session, courseSlug, locale);
  const template = buildGrantEmail({
    locale,
    order: {
      id: orderId,
      formattedAmount: formatMoney(session.amount_total, session.currency),
    },
    courseTitle: title,
    planLabel: planLabel(planId, locale),
    delivery,
    settings,
  });

  // 「没配邮件通道」和「邮件发失败」是两件事：前者不该每单都刷失败状态 + 运营
  // 告警（告警本身也发不出去）。买家登录 /account 就能读，不阻塞交付。
  if (!settings.dryRun && !settings.resendApiKey) {
    await store.updateOrder(orderId, {
      emailStatus: "skipped_no_resend",
      delivery_note: "email_not_configured",
      updatedAt: timestamp,
    });
    logger.info(`[delivery] 未配置 RESEND_API_KEY，订单 ${orderId} 跳过邮件；买家可在 /account 阅读`);
    return {
      outcome: "granted",
      orderId,
      entitlements: entitlement.granted.length,
      email: "skipped_no_resend",
    };
  }

  try {
    await mailer.send({
      to: email,
      subject: template.subject,
      html: template.html,
      text: template.text,
      idempotencyKey: `grant/${session.id}`,
    });
    await store.updateOrder(orderId, { emailStatus: "sent", updatedAt: timestamp });
    return { outcome: "granted", orderId, entitlements: entitlement.granted.length };
  } catch (error) {
    const message = error?.message ?? String(error);
    await store.updateOrder(orderId, {
      emailStatus: "failed",
      delivery_note: `email_failed: ${message}`.slice(0, 500),
      updatedAt: timestamp,
    });
    await notifyOps(
      mailer,
      settings,
      {
        title: "开通邮件发送失败，需要补发",
        lines: [
          `订单：${orderId}`,
          `session：${session.id}`,
          `邮箱：${email}`,
          `错误：${message}`,
          "补发：POST /admin/resend { sessionId }",
        ],
      },
      logger,
    );
    return { outcome: "email_failed", orderId, reason: message, entitlements: entitlement.granted.length };
  }
}

async function onRefund(event, context) {
  const { store, mailer, settings, logger, now } = context;
  const charge = event?.data?.object ?? {};
  const paymentIntent = idOf(charge.payment_intent);

  if (!paymentIntent) {
    return { outcome: "ignored", reason: "charge.refunded without payment_intent" };
  }

  const order = await store.findByPaymentIntent(paymentIntent);
  if (!order) {
    await notifyOps(
      mailer,
      settings,
      {
        title: "退款找不到对应订单",
        lines: [
          `payment_intent：${paymentIntent}`,
          `退款金额：${formatMoney(charge.amount_refunded, charge.currency)}`,
          "可能是在 Stripe 后台手动退的款，或订单表缺记录",
        ],
      },
      logger,
    );
    return { outcome: "unmatched", reason: `no order for payment_intent ${paymentIntent}` };
  }

  const refunded = Number(charge.amount_refunded ?? 0);
  const total = Number(charge.amount ?? order.amount_cents ?? 0);
  const full = total > 0 && refunded >= total;
  const timestamp = new Date(now()).toISOString();

  await store.updateOrder(order.id, {
    status: full ? "refunded" : "partially_refunded",
    refunded_at: timestamp,
    ...(full ? { revoked_at: timestamp } : {}),
    updated_at: timestamp,
  });

  // 订单上的 revoked_at 只是给人看的标记；真正的门禁查 entitlements，所以必须同步回收。
  // 部分退款保留访问（与既有「部分退款不回收」策略一致）。
  let entitlementsRevoked = 0;
  if (full) {
    const revoked = await revokeEntitlements({ store, order, now });
    entitlementsRevoked = revoked.revoked;
  }

  if (order.email) {
    const template = buildRefundEmail({
      locale: order.locale || "en",
      order: {
        id: order.id,
        formattedAmount: formatMoney(refunded, charge.currency || order.currency),
      },
      courseTitle: courseTitle({}, order.course_slug, order.locale || "en"),
      planLabel: planLabel(order.plan_id, order.locale || "en"),
      settings,
      partial: !full,
    });
    try {
      await mailer.send({
        to: order.email,
        subject: template.subject,
        html: template.html,
        text: template.text,
      });
    } catch (error) {
      logger.error(`[refund] 退款通知发送失败（订单 ${order.id}）：${error?.message ?? error}`);
    }
  }

  return {
    outcome: full ? "refunded" : "partially_refunded",
    orderId: order.id,
    entitlementsRevoked,
  };
}

async function onDispute(event, context) {
  const { store, mailer, settings, logger, now } = context;
  const dispute = event?.data?.object ?? {};
  const paymentIntent = idOf(dispute.payment_intent);

  if (!paymentIntent) {
    return { outcome: "ignored", reason: "dispute without payment_intent" };
  }

  const order = await store.findByPaymentIntent(paymentIntent);
  if (!order) {
    await notifyOps(
      mailer,
      settings,
      {
        title: "拒付（dispute）找不到对应订单",
        lines: [`payment_intent：${paymentIntent}`, `金额：${formatMoney(dispute.amount, dispute.currency)}`],
      },
      logger,
    );
    return { outcome: "unmatched", reason: `no order for payment_intent ${paymentIntent}` };
  }

  const timestamp = new Date(now()).toISOString();
  await store.updateOrder(order.id, { status: "disputed", updated_at: timestamp });

  // 拒付意味着钱可能被撤回，但客户也可能申诉成功：默认只标记 + 告警，
  // 需要「立刻断访问」时把 REVOKE_ON_DISPUTE 设为 1。
  let entitlementsRevoked = 0;
  if (settings.revokeOnDispute) {
    const revoked = await revokeEntitlements({ store, order, now });
    entitlementsRevoked = revoked.revoked;
  }

  await notifyOps(
    mailer,
    settings,
    {
      title: "收到拒付，需要举证",
      lines: [
        `订单：${order.id}`,
        `邮箱：${order.email || "（无）"}`,
        `课程：${order.course_slug} · ${order.plan_id}`,
        "举证材料：本 Worker 的订单表记录 + 开通邮件发送记录（Resend 后台）",
        "Stripe 举证期限通常为 7–21 天，尽早处理",
      ],
    },
    logger,
  );

  return { outcome: "disputed", orderId: order.id, entitlementsRevoked };
}
