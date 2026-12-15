import assert from "node:assert/strict";
import test from "node:test";

import { buildPurchasePayload, ga4Configured, sendPurchaseEvent } from "../src/ga4.js";

const SETTINGS = {
  ga4MeasurementId: "G-TEST123",
  ga4ApiSecret: "test_secret",
  ga4Debug: false,
};

const ORDER = {
  id: "order-1",
  courseSlug: "ai-coding-workflow",
  planId: "single",
  amountCents: 7900,
  currency: "usd",
  locale: "zh",
  clientReferenceId: "ai-coding-workflow:single",
  clientId: "123456789.1700000000",
  placement: "tutorial-zh",
  cta: "course",
};

test("未配置 Measurement ID / API secret 时跳过，不发起网络请求", async () => {
  let called = 0;
  const result = await sendPurchaseEvent({
    settings: {},
    order: ORDER,
    fetchImpl: async () => {
      called += 1;
      return new Response(null, { status: 204 });
    },
  });

  assert.equal(result.skipped, true);
  assert.equal(result.sent, false);
  assert.equal(called, 0);
  assert.equal(ga4Configured({ ga4MeasurementId: "G-1" }), false);
  assert.equal(ga4Configured(SETTINGS), true);
});

test("purchase payload：金额/币种/课程/四维度命名与 D1 对账主键", () => {
  const payload = buildPurchasePayload(ORDER);
  const event = payload.events[0];
  const params = event.params;

  assert.equal(event.name, "purchase");
  assert.equal(payload.client_id, "123456789.1700000000");
  assert.equal(params.transaction_id, "order-1");
  assert.equal(params.value, 79);
  assert.equal(params.currency, "USD");
  assert.equal(params.course, "ai-coding-workflow");
  assert.equal(params.plan, "single");
  assert.equal(params.locale, "zh");
  assert.equal(params.placement, "tutorial-zh");
  assert.equal(params.cta, "course");
  assert.equal(params.client_reference_id, "ai-coding-workflow:single");
  assert.deepEqual(params.items, [
    {
      item_id: "ai-coding-workflow",
      item_name: "ai-coding-workflow",
      item_variant: "single",
      price: 79,
      quantity: 1,
    },
  ]);
});

test("purchase payload：缺失维度与非法 client_id 有安全兜底", () => {
  const payload = buildPurchasePayload({
    id: "order-2",
    courseSlug: "global-site-seo",
    planId: "pro",
    amountCents: 12900,
    currency: "usd",
    locale: "en",
    clientId: "<script>alert(1)</script>",
  });
  const params = payload.events[0].params;

  assert.equal(params.placement, "course_page");
  assert.equal(params.cta, "course");
  assert.equal(params.locale, "en");
  assert.equal(params.client_reference_id, "global-site-seo:pro");
  assert.equal(payload.client_id, "order-2");
});

test("已配置：POST 到 Measurement Protocol，返回 sent=true", async () => {
  const calls = [];
  const result = await sendPurchaseEvent({
    settings: SETTINGS,
    order: ORDER,
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return new Response(null, { status: 204 });
    },
  });

  assert.equal(result.sent, true);
  assert.equal(calls.length, 1);
  const url = new URL(calls[0].url);
  assert.equal(url.origin + url.pathname, "https://www.google-analytics.com/mp/collect");
  assert.equal(url.searchParams.get("measurement_id"), "G-TEST123");
  assert.equal(url.searchParams.get("api_secret"), "test_secret");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(JSON.parse(calls[0].init.body).events[0].name, "purchase");
});

test("GA4_DEBUG：走 debug 端点并把校验告警打到日志", async () => {
  const warnings = [];
  const fetched = [];
  const result = await sendPurchaseEvent({
    settings: { ...SETTINGS, ga4Debug: true },
    order: ORDER,
    fetchImpl: async (url) => {
      fetched.push(url);
      return new Response(
        JSON.stringify({ validationMessages: [{ description: "missing session_id" }] }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    },
    logger: { info() {}, warn: (line) => warnings.push(String(line)), error() {} },
  });

  assert.equal(result.sent, true);
  assert.match(fetched[0], /\/debug\/mp\/collect/);
  assert.ok(warnings.some((line) => line.includes("missing session_id")));
});

test("HTTP 失败不抛错，返回原因", async () => {
  const result = await sendPurchaseEvent({
    settings: SETTINGS,
    order: ORDER,
    fetchImpl: async () => new Response("nope", { status: 500 }),
  });

  assert.equal(result.sent, false);
  assert.equal(result.status, 500);
  assert.equal(result.reason, "http_500");
});

test("网络异常不抛错，返回 network_error", async () => {
  const result = await sendPurchaseEvent({
    settings: SETTINGS,
    order: ORDER,
    fetchImpl: async () => {
      throw new Error("boom");
    },
  });

  assert.equal(result.sent, false);
  assert.equal(result.reason, "network_error");
});

test("超时会中断请求，返回 timeout", async () => {
  const result = await sendPurchaseEvent({
    settings: SETTINGS,
    order: ORDER,
    timeoutMs: 10,
    fetchImpl: (url, init) =>
      new Promise((resolve, reject) => {
        init.signal.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        });
      }),
  });

  assert.equal(result.sent, false);
  assert.equal(result.reason, "timeout");
});
