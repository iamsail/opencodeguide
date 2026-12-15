import assert from "node:assert/strict";
import test from "node:test";

import { processEvent } from "../src/handlers.js";
import { createStore } from "../src/store.js";
import { checkoutEvent, createFakeD1, createFakeMailer, createTestEnv, refundEvent } from "./fakes.js";

function setup({ envOverrides = {}, mailerOptions, analytics } = {}) {
  const db = createFakeD1();
  const store = createStore(db);
  const mailer = createFakeMailer(mailerOptions);
  const env = createTestEnv({ db, overrides: envOverrides });
  return {
    db,
    store,
    mailer,
    env,
    deps: { store, mailer, env, ...(analytics ? { analytics } : {}) },
  };
}

test("付款成功：落单并发送含观看链接的开通邮件", async () => {
  const { db, mailer, deps } = setup();

  const result = await processEvent(checkoutEvent(), deps);

  assert.equal(result.outcome, "granted");
  assert.equal(mailer.sent.length, 1);

  const mail = mailer.sent[0];
  assert.equal(mail.to, "buyer@example.com");
  assert.match(mail.subject, /AI Coding Workflow|已开通/);
  assert.match(mail.html, /https:\/\/stream\.example\.com\/ai-coding/);
  assert.match(mail.html, /github\.com\/example\/course\/invitations/);

  const order = [...db._orders.values()][0];
  assert.equal(order.status, "paid");
  assert.equal(order.email_status, "sent");
  assert.equal(order.amount_cents, 7900);
  assert.equal(order.course_slug, "ai-coding-workflow");
  assert.equal(order.plan_id, "single");
});

test("同一 session 的第二次事件不会重复发货", async () => {
  const { mailer, deps } = setup();

  const first = await processEvent(checkoutEvent(), deps);
  const second = await processEvent(
    checkoutEvent({ sessionId: "cs_test_123" }, "evt_checkout_2"),
    deps,
  );

  assert.equal(first.outcome, "granted");
  assert.equal(second.outcome, "duplicate");
  assert.equal(mailer.sent.length, 1);
});

test("client_reference_id 缺失时回退到 Payment Link metadata", async () => {
  const { mailer, deps } = setup();

  const event = checkoutEvent({
    reference: null,
    metadata: { course_slug: "ai-coding-workflow", plan_id: "pro" },
  });
  const result = await processEvent(event, deps);

  assert.equal(result.outcome, "granted");
  assert.match(mailer.sent[0].html, /Pro/);
});

test("没有邮箱：不发信，记录 needs_manual_delivery 并告警运营", async () => {
  const { db, mailer, deps } = setup();

  const event = checkoutEvent({ email: null });
  const result = await processEvent(event, deps);

  assert.equal(result.outcome, "needs_manual_delivery");
  assert.equal(result.reason, "missing_customer_email");
  // 唯一一封邮件是给运营的告警，不是给买家的
  assert.equal(mailer.sent.length, 1);
  assert.equal(mailer.sent[0].to, "ops@example.com");

  const order = [...db._orders.values()][0];
  assert.equal(order.email_status, "needs_manual_delivery");
  assert.equal(order.delivery_note, "missing_customer_email");
});

test("交付链接没配置：仍发开通邮件，入口回退到成员站账户页", async () => {
  const { mailer, deps } = setup({ envOverrides: { COURSE_DELIVERY: "{}" } });

  const result = await processEvent(checkoutEvent(), deps);

  // 交付主入口在站内（/account），邮件只是通知：没有交付链接也要发出去
  assert.equal(result.outcome, "granted");
  assert.equal(mailer.sent.length, 1);
  assert.equal(mailer.sent[0].to, "buyer@example.com");
  assert.match(mailer.sent[0].html, /https:\/\/learn\.example\.com\/account/);
  assert.match(mailer.sent[0].text, /Google 账号登录后即可阅读/);
});

test("COURSE_DELIVERY 不是合法 JSON：不阻塞交付，回退账户页并记录配置错误", async () => {
  const warnings = [];
  const { mailer, deps } = setup({ envOverrides: { COURSE_DELIVERY: "{not json" } });

  const result = await processEvent(checkoutEvent(), {
    ...deps,
    logger: { info() {}, warn: (message) => warnings.push(String(message)), error() {} },
  });

  assert.equal(result.outcome, "granted");
  assert.equal(mailer.sent[0].to, "buyer@example.com");
  assert.ok(warnings.some((line) => line.includes("不是合法 JSON")));
});

test("邮件服务挂掉：订单仍落库，标记失败并告警，不抛错", async () => {
  const { db, mailer, deps } = setup({
    mailerOptions: {
      onSend: (message) => {
        if (message.to === "buyer@example.com") throw new Error("resend 502");
      },
    },
  });

  const result = await processEvent(checkoutEvent(), deps);

  assert.equal(result.outcome, "email_failed");
  const order = [...db._orders.values()][0];
  assert.equal(order.status, "paid");
  assert.equal(order.email_status, "failed");
  assert.match(order.delivery_note, /email_failed/);
  assert.equal(mailer.sent[0].to, "ops@example.com");
});

test("未付清（async 待支付）不发货", async () => {
  const { mailer, deps } = setup();

  const result = await processEvent(checkoutEvent({ paymentStatus: "unpaid" }), deps);

  assert.equal(result.outcome, "ignored");
  assert.equal(mailer.sent.length, 0);
});

test("订阅模式事件被忽略（P3 之前不处理）", async () => {
  const { deps } = setup();
  const result = await processEvent(checkoutEvent({ mode: "subscription" }), deps);
  assert.equal(result.outcome, "ignored");
});

test("全额退款：状态变 refunded、权益回收、发退款通知", async () => {
  const { db, mailer, deps } = setup();
  await processEvent(checkoutEvent(), deps);
  mailer.sent.length = 0;

  const result = await processEvent(refundEvent(), deps);

  assert.equal(result.outcome, "refunded");
  const order = [...db._orders.values()][0];
  assert.equal(order.status, "refunded");
  assert.ok(order.revoked_at, "应记录权益回收时间");
  assert.equal(mailer.sent.length, 1);
  assert.equal(mailer.sent[0].to, "buyer@example.com");
  assert.match(mailer.sent[0].text, /退款/);
});

test("部分退款：状态 partial，不回收权益", async () => {
  const { db, deps } = setup();
  await processEvent(checkoutEvent({ amount: 14900 }), deps);

  const result = await processEvent(
    refundEvent({ amount: 14900, amountRefunded: 5000 }),
    deps,
  );

  assert.equal(result.outcome, "partially_refunded");
  const order = [...db._orders.values()][0];
  assert.equal(order.status, "partially_refunded");
  assert.equal(order.revoked_at, null);
});

test("找不到订单的退款：告警运营而不是静默丢弃", async () => {
  const { mailer, deps } = setup();

  const result = await processEvent(refundEvent({ paymentIntent: "pi_unknown" }), deps);

  assert.equal(result.outcome, "unmatched");
  assert.equal(mailer.sent[0].to, "ops@example.com");
  assert.match(mailer.sent[0].subject, /退款找不到对应订单/);
});

test("拒付：状态变 disputed 并提示举证", async () => {
  const { db, mailer, deps } = setup();
  await processEvent(checkoutEvent(), deps);
  mailer.sent.length = 0;

  const result = await processEvent(
    {
      id: "evt_dispute_1",
      type: "charge.dispute.created",
      data: {
        object: { id: "dp_1", payment_intent: "pi_test_123", amount: 7900, currency: "usd" },
      },
    },
    deps,
  );

  assert.equal(result.outcome, "disputed");
  assert.equal([...db._orders.values()][0].status, "disputed");
  assert.match(mailer.sent[0].text, /举证/);
});

test("未知事件类型安全忽略", async () => {
  const { deps } = setup();
  const result = await processEvent({ id: "evt_x", type: "customer.created" }, deps);
  assert.equal(result.outcome, "ignored");
});

/* ------------------------------------------------------------------ */
/* L3 埋点：Stripe 成功后回传 GA4 purchase                             */
/* ------------------------------------------------------------------ */

test("付款成功：回传 purchase，字段与 D1 订单对账口径一致", async () => {
  const calls = [];
  const analytics = async (args) => {
    calls.push(args);
    return { sent: true };
  };
  const { deps } = setup({ analytics });

  const result = await processEvent(checkoutEvent({ sessionId: "cs_ga4_1" }), deps);

  assert.equal(result.outcome, "granted");
  assert.equal(calls.length, 1);
  const order = calls[0].order;
  assert.equal(order.id, result.orderId);
  assert.equal(order.courseSlug, "ai-coding-workflow");
  assert.equal(order.planId, "single");
  assert.equal(order.amountCents, 7900);
  assert.equal(order.currency, "usd");
  assert.equal(order.locale, "zh");
  assert.equal(order.clientReferenceId, "ai-coding-workflow:single");
  assert.equal(order.clientId, "cs_ga4_1");
});

test("purchase 透传下单链路的 placement / cta / GA client_id", async () => {
  const calls = [];
  const analytics = async (args) => {
    calls.push(args);
    return { sent: true };
  };
  const { deps } = setup({ analytics });

  await processEvent(
    checkoutEvent({
      reference: null,
      metadata: {
        course_slug: "ai-coding-workflow",
        plan_id: "single",
        placement: "tutorial-zh",
        cta: "trial",
        ga_client_id: "987654321.1700000000",
      },
    }),
    deps,
  );

  const order = calls[0].order;
  assert.equal(order.placement, "tutorial-zh");
  assert.equal(order.cta, "trial");
  assert.equal(order.clientId, "987654321.1700000000");
  assert.equal(order.clientReferenceId, "ai-coding-workflow:single");
});

test("GA4 回传失败/异常不影响订单、权益与邮件", async () => {
  const analytics = async () => {
    throw new Error("GA4 down");
  };
  const { db, mailer, deps } = setup({ analytics });

  const result = await processEvent(checkoutEvent({ sessionId: "cs_ga4_fail" }), deps);

  assert.equal(result.outcome, "granted");
  assert.equal(db._orders.size, 1);
  assert.equal(db._entitlements.size, 1);
  assert.equal(mailer.sent.length, 1);
});

test("识别不出课程：不伪造 purchase（D1 仍记录订单并转人工）", async () => {
  const calls = [];
  const analytics = async (args) => {
    calls.push(args);
    return { sent: true };
  };
  const { db, deps } = setup({ analytics });

  const result = await processEvent(checkoutEvent({ reference: null, metadata: {} }), deps);

  assert.equal(result.outcome, "needs_manual_delivery");
  assert.equal(calls.length, 0);
  assert.equal(db._orders.size, 1);
});

/* ------------------------------------------------------------------ */
/* P2.1 权益：付款写入、退款回收、拒付策略                              */
/* ------------------------------------------------------------------ */

test("付款成功即写入权益（单课一条，含规范化邮箱）", async () => {
  const { db, deps } = setup();

  const result = await processEvent(checkoutEvent({ email: "Buyer@Example.COM " }), deps);

  assert.equal(result.outcome, "granted");
  assert.equal(result.entitlements, 1);
  assert.equal(db._entitlements.size, 1);

  const row = [...db._entitlements.values()][0];
  assert.equal(row.email, "buyer@example.com");
  assert.equal(row.course_slug, "ai-coding-workflow");
  assert.equal(row.plan_id, "single");
  assert.equal(row.revoked_at, null);
});

test("全站通展开成 4 门课 + bundle 自身", async () => {
  const { db, deps } = setup({
    envOverrides: {
      COURSE_DELIVERY: JSON.stringify({ "all-access:*": { watch: "https://learn.example.com" } }),
    },
  });

  const result = await processEvent(
    checkoutEvent({
      reference: "all-access:all-access",
      metadata: { course_slug: "all-access", plan_id: "all-access" },
      amount: 19900,
    }),
    deps,
  );

  assert.equal(result.outcome, "granted");
  assert.equal(result.entitlements, 5);

  const slugs = [...db._entitlements.values()].map((row) => row.course_slug).sort();
  assert.deepEqual(slugs, [
    "ai-coding-workflow",
    "all-access",
    "cross-border-store",
    "global-site-seo",
    "indie-saas-launch",
  ]);
});

test("重复事件不会重复写权益", async () => {
  const { db, deps } = setup();

  await processEvent(checkoutEvent(), deps);
  await processEvent(checkoutEvent({ sessionId: "cs_test_123" }, "evt_checkout_2"), deps);

  assert.equal(db._entitlements.size, 1);
});

test("全额退款：权益被回收（revoked_at 非空）", async () => {
  const { db, deps } = setup();
  await processEvent(checkoutEvent(), deps);

  const result = await processEvent(refundEvent(), deps);

  assert.equal(result.outcome, "refunded");
  assert.equal(result.entitlementsRevoked, 1);
  const row = [...db._entitlements.values()][0];
  assert.ok(row.revoked_at, "权益应记录 revoked_at");
});

test("部分退款：权益保留", async () => {
  const { db, deps } = setup();
  await processEvent(checkoutEvent({ amount: 14900 }), deps);

  const result = await processEvent(refundEvent({ amount: 14900, amountRefunded: 5000 }), deps);

  assert.equal(result.outcome, "partially_refunded");
  assert.equal(result.entitlementsRevoked, 0);
  assert.equal([...db._entitlements.values()][0].revoked_at, null);
});

test("拒付：默认保留权益（只标记 disputed 并告警）", async () => {
  const { db, deps } = setup();
  await processEvent(checkoutEvent(), deps);

  const result = await processEvent(
    {
      id: "evt_dispute_keep",
      type: "charge.dispute.created",
      data: { object: { id: "dp_keep", payment_intent: "pi_test_123", amount: 7900, currency: "usd" } },
    },
    deps,
  );

  assert.equal(result.outcome, "disputed");
  assert.equal(result.entitlementsRevoked, 0);
  assert.equal([...db._entitlements.values()][0].revoked_at, null);
});

test("拒付：REVOKE_ON_DISPUTE=1 时立刻回收权益", async () => {
  const { db, deps } = setup({ envOverrides: { REVOKE_ON_DISPUTE: "1" } });
  await processEvent(checkoutEvent(), deps);

  const result = await processEvent(
    {
      id: "evt_dispute_revoke",
      type: "charge.dispute.created",
      data: { object: { id: "dp_revoke", payment_intent: "pi_test_123", amount: 7900, currency: "usd" } },
    },
    deps,
  );

  assert.equal(result.outcome, "disputed");
  assert.equal(result.entitlementsRevoked, 1);
  assert.ok([...db._entitlements.values()][0].revoked_at);
});

test("订单落库成功但写权益失败：事件重投时补齐权益，且不重复发信", async () => {
  const { db, store, mailer, deps } = setup();
  let failuresLeft = 1;
  const flakyStore = {
    ...store,
    async grantEntitlement(ent) {
      if (failuresLeft > 0) {
        failuresLeft -= 1;
        throw new Error("D1 write failed");
      }
      return store.grantEntitlement(ent);
    },
  };

  await assert.rejects(
    processEvent(checkoutEvent(), { ...deps, store: flakyStore }),
    /D1 write failed/,
  );
  assert.equal(db._entitlements.size, 0, "第一次写入失败，不应留下权益");
  assert.equal(db._orders.size, 1, "订单已经落库，重投时应能补权益");

  const retry = await processEvent(
    checkoutEvent({ sessionId: "cs_test_123" }, "evt_checkout_retry"),
    deps,
  );

  assert.equal(retry.outcome, "duplicate");
  assert.equal(db._entitlements.size, 1);
  assert.equal(
    mailer.sent.filter((mail) => mail.to === "buyer@example.com").length,
    0,
    "重投不应重发开通邮件",
  );
});

test("没有 RESEND_API_KEY：不发信、不告警，标记 skipped_no_resend，权益照常", async () => {
  const { db, mailer, deps } = setup({
    envOverrides: { RESEND_API_KEY: "", EMAIL_DRY_RUN: "0" },
  });

  const result = await processEvent(checkoutEvent(), deps);

  assert.equal(result.outcome, "granted");
  assert.equal(result.email, "skipped_no_resend");
  assert.equal(mailer.sent.length, 0, "没有邮件通道时不该产生任何邮件（含告警）");

  const order = [...db._orders.values()][0];
  assert.equal(order.email_status, "skipped_no_resend");
  assert.equal(order.delivery_note, "email_not_configured");

  // 交付不依赖邮件：权益必须照常写入
  assert.equal(db._entitlements.size, 1);
});
