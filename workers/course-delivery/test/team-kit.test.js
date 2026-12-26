import assert from "node:assert/strict";
import test from "node:test";

import worker from "../src/index.js";
import {
  handleTeamKitInterest,
  resetTeamKitRateLimitForTests,
} from "../src/team-kit.js";
import { createFakeD1, createTestEnv } from "./fakes.js";

const ORIGIN = "https://opencodeguide.com";
const ENDPOINT = "https://learn.opencodeguide.com/team-kit/interest";

function payload(overrides = {}) {
  return {
    email: "Lead@Example.com",
    teamSize: "11-20",
    role: "engineering_lead",
    teamName: "Example Engineering",
    intent: "preorder",
    pain: "想把模型预算和 MCP 接入收到一个可审计的基线里",
    consent: true,
    consentVersion: "2026-12-26-v1",
    ...overrides,
  };
}

function postRequest(body = payload(), { origin = ORIGIN, ip = "203.0.113.10", raw = null } = {}) {
  return new Request(ENDPOINT, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin,
      "cf-connecting-ip": ip,
    },
    body: raw ?? JSON.stringify(body),
  });
}

function makeEnv(overrides = {}) {
  return createTestEnv({ db: createFakeD1(), overrides });
}

test.beforeEach(() => resetTeamKitRateLimitForTests());

test("OPTIONS 返回允许来源的 CORS 预检头", async () => {
  const env = makeEnv();
  const res = await handleTeamKitInterest(
    new Request(ENDPOINT, {
      method: "OPTIONS",
      headers: { origin: ORIGIN, "access-control-request-method": "POST" },
    }),
    env,
  );
  assert.equal(res.status, 204);
  assert.equal(res.headers.get("access-control-allow-origin"), ORIGIN);
  assert.match(res.headers.get("access-control-allow-methods"), /POST/);
  assert.equal(res.headers.get("cache-control"), "no-store");
});

test("拒绝未授权来源", async () => {
  const env = makeEnv();
  const res = await handleTeamKitInterest(postRequest(payload(), { origin: "https://evil.example" }), env);
  assert.equal(res.status, 403);
  assert.equal((await res.json()).error, "origin_not_allowed");
  assert.equal(env.DB._teamKitInterest.size, 0);
});

test("有效预购意向写入 D1 并规范化邮箱", async () => {
  const env = makeEnv();
  const res = await worker.fetch(postRequest(), env);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("access-control-allow-origin"), ORIGIN);
  assert.deepEqual(await res.json(), { ok: true, recorded: true });

  const row = env.DB._teamKitInterest.get("lead@example.com");
  assert.ok(row);
  assert.equal(row.email, "lead@example.com");
  assert.equal(row.team_size, "11-20");
  assert.equal(row.role, "engineering_lead");
  assert.equal(row.team_name, "Example Engineering");
  assert.equal(row.intent, "preorder");
  assert.equal(row.consent_version, "2026-12-26-v1");
  assert.equal(row.locale, "zh");
  assert.equal(row.source, "team-kit-page");
});

test("候补意向与英文 locale 可记录", async () => {
  const env = makeEnv();
  const res = await handleTeamKitInterest(
    postRequest(payload({ email: "wait@example.com", intent: "waitlist", teamName: "", pain: "" })),
    env,
  );
  assert.equal(res.status, 200);
  const row = env.DB._teamKitInterest.get("wait@example.com");
  assert.equal(row.intent, "waitlist");
  assert.equal(row.team_name, null);
  assert.equal(row.pain, null);
});

test("同邮箱重复提交只留一条记录且响应不泄露重复", async () => {
  const env = makeEnv();
  const first = await handleTeamKitInterest(postRequest(payload({ email: "dup@example.com", intent: "waitlist" })), env);
  const second = await handleTeamKitInterest(postRequest(payload({ email: "DUP@example.com", intent: "preorder" })), env);
  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.deepEqual(await second.json(), { ok: true, recorded: true });
  assert.equal(env.DB._teamKitInterest.size, 1);
  // 首次有效提交为准，先候补后改口的重复提交不会覆盖记录。
  assert.equal(env.DB._teamKitInterest.get("dup@example.com").intent, "waitlist");
});

test("校验邮箱、团队规模、角色、意向与同意版本", async () => {
  const env = makeEnv();
  const cases = [
    [{ email: "not-an-email" }, "invalid_email"],
    [{ teamSize: "31-50" }, "invalid_team_size"],
    [{ role: "student" }, "invalid_role"],
    [{ intent: "paid" }, "invalid_intent"],
    [{ consent: false }, "consent_required"],
    [{ consentVersion: "old" }, "consent_required"],
  ];
  for (const [patch, error] of cases) {
    resetTeamKitRateLimitForTests();
    const res = await handleTeamKitInterest(postRequest(payload(patch)), env);
    assert.equal(res.status, 400, error);
    assert.equal((await res.json()).error, error);
  }
  assert.equal(env.DB._teamKitInterest.size, 0);
});

test("拒绝错误 content-type、非法 JSON 与超大载荷", async () => {
  const env = makeEnv();
  const wrongType = new Request(ENDPOINT, {
    method: "POST",
    headers: { origin: ORIGIN, "content-type": "text/plain" },
    body: JSON.stringify(payload()),
  });
  assert.equal((await handleTeamKitInterest(wrongType, env)).status, 415);

  resetTeamKitRateLimitForTests();
  const invalidJson = await handleTeamKitInterest(postRequest(null, { raw: "{" }), env);
  assert.equal(invalidJson.status, 400);
  assert.equal((await invalidJson.json()).error, "invalid_json");

  resetTeamKitRateLimitForTests();
  const oversized = await handleTeamKitInterest(postRequest(null, { raw: JSON.stringify({ ...payload(), pain: "x".repeat(9000) }) }), env);
  assert.equal(oversized.status, 413);
  assert.equal(env.DB._teamKitInterest.size, 0);
});

test("蜜罐命中返回成功但不写库", async () => {
  const env = makeEnv();
  const res = await handleTeamKitInterest(postRequest(payload({ website: "https://spam.example" })), env);
  assert.equal(res.status, 200);
  assert.equal(env.DB._teamKitInterest.size, 0);
});

test("每 IP 10 分钟最多 8 次提交，超限返回 429 与 Retry-After", async () => {
  const env = makeEnv();
  for (let i = 0; i < 8; i += 1) {
    const res = await handleTeamKitInterest(postRequest(payload({ email: "bad" })), env);
    assert.equal(res.status, 400);
  }
  const limited = await handleTeamKitInterest(postRequest(payload({ email: "lead@example.com" })), env);
  assert.equal(limited.status, 429);
  assert.equal((await limited.json()).error, "rate_limited");
  assert.equal(limited.headers.get("retry-after"), "600");
  assert.equal(env.DB._teamKitInterest.size, 0);
});

test("D1 未配置时返回 503 而不是假装成功", async () => {
  const env = makeEnv();
  delete env.DB;
  const res = await handleTeamKitInterest(postRequest(), env);
  assert.equal(res.status, 503);
  assert.equal((await res.json()).error, "storage_unavailable");
});

test("团队包登记不会影响原有购买/首页路由", async () => {
  const env = makeEnv();
  const home = await worker.fetch(new Request("https://learn.opencodeguide.com/"), env);
  assert.equal(home.status, 302);
  assert.equal(home.headers.get("location"), "/account");
});
