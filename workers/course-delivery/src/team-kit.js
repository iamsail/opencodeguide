/**
 * OpenCode 团队安全落地包：候补 / 预购意向登记。
 *
 * 复用 course-delivery Worker 与 D1，不新增服务或第三方表单。
 * 本接口只收需求验证线索，不收款、不创建 Stripe 会话、不发邮件。
 *
 * 数据最小化：只保存表单字段与同意版本，不落原始 IP、UA 或请求头。
 */

const CONSENT_VERSION = "2026-12-26-v1";
const TEAM_SIZES = new Set(["5-10", "11-20", "21-30"]);
const ROLES = new Set(["engineering_lead", "tech_lead", "founder", "platform_security", "other"]);
const INTENTS = new Set(["waitlist", "preorder"]);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_BODY_BYTES = 8192;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 8;
const DEFAULT_ALLOWED_ORIGINS = [
  "https://opencodeguide.com",
  "https://www.opencodeguide.com",
  "http://localhost:3012",
  "http://127.0.0.1:3012",
];

const rateBuckets = new Map();

/** 仅测试用：清空内存限流窗口。 */
export function resetTeamKitRateLimitForTests() {
  rateBuckets.clear();
}

export function allowedOrigins(env = {}) {
  const extra = String(env.TEAM_KIT_ALLOWED_ORIGINS || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra]);
}

function responseHeaders(origin, env, extra = {}) {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    vary: "Origin",
    ...extra,
  };
  if (origin && allowedOrigins(env).has(origin)) {
    headers["access-control-allow-origin"] = origin;
  }
  return headers;
}

function json(payload, status, origin, env, extra) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: responseHeaders(origin, env, extra),
  });
}

function cleanText(value, maxLength) {
  if (value == null) return "";
  if (typeof value !== "string") return null;
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim()
    .slice(0, maxLength);
}

function clientKey(request) {
  return (
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

function checkRateLimit(request, now) {
  const key = clientKey(request);
  const cutoff = now - RATE_WINDOW_MS;
  const timestamps = (rateBuckets.get(key) || []).filter((time) => time > cutoff);
  if (timestamps.length >= RATE_MAX) {
    rateBuckets.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  rateBuckets.set(key, timestamps);

  // 内存占用封顶；Worker 重启后窗口清空，D1 的唯一邮箱仍阻止重复记录。
  if (rateBuckets.size > 5000) {
    for (const [bucketKey, bucket] of rateBuckets) {
      if (bucket.every((time) => time <= cutoff)) rateBuckets.delete(bucketKey);
    }
  }
  return true;
}

function normalizeOrigin(request) {
  return request.headers.get("origin") || "";
}

/**
 * POST /team-kit/interest
 * OPTIONS /team-kit/interest
 */
export async function handleTeamKitInterest(request, env = {}) {
  const origin = normalizeOrigin(request);
  const url = new URL(request.url);

  if (request.method === "OPTIONS") {
    if (!origin || !allowedOrigins(env).has(origin)) {
      return new Response(null, { status: 204, headers: responseHeaders("", env) });
    }
    return new Response(null, {
      status: 204,
      headers: responseHeaders(origin, env, {
        "access-control-allow-methods": "POST, OPTIONS",
        "access-control-allow-headers": "Content-Type",
        "access-control-max-age": "86400",
      }),
    });
  }

  if (request.method !== "POST") {
    return json({ ok: false, error: "method_not_allowed" }, 405, origin, env, { allow: "POST, OPTIONS" });
  }

  if (!origin || !allowedOrigins(env).has(origin)) {
    return json({ ok: false, error: "origin_not_allowed" }, 403, origin, env);
  }

  const contentType = (request.headers.get("content-type") || "").toLowerCase();
  if (!contentType.startsWith("application/json")) {
    return json({ ok: false, error: "unsupported_media_type" }, 415, origin, env);
  }

  let raw;
  try {
    raw = await request.text();
  } catch {
    return json({ ok: false, error: "invalid_body" }, 400, origin, env);
  }
  if (raw.length > MAX_BODY_BYTES) {
    return json({ ok: false, error: "payload_too_large" }, 413, origin, env);
  }

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: "invalid_json" }, 400, origin, env);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ ok: false, error: "invalid_body" }, 400, origin, env);
  }

  // Honeypot：对机器人返回与成功相同的响应，不落库。
  const honeypot = cleanText(body.website, 200);
  if (honeypot) {
    return json({ ok: true, recorded: true }, 200, origin, env);
  }

  if (!checkRateLimit(request, Date.now())) {
    return json(
      { ok: false, error: "rate_limited" },
      429,
      origin,
      env,
      { "retry-after": String(RATE_WINDOW_MS / 1000) },
    );
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (email.length < 3 || email.length > 254 || !EMAIL_RE.test(email)) {
    return json({ ok: false, error: "invalid_email" }, 400, origin, env);
  }
  if (!TEAM_SIZES.has(body.teamSize)) {
    return json({ ok: false, error: "invalid_team_size" }, 400, origin, env);
  }
  if (!ROLES.has(body.role)) {
    return json({ ok: false, error: "invalid_role" }, 400, origin, env);
  }
  if (!INTENTS.has(body.intent)) {
    return json({ ok: false, error: "invalid_intent" }, 400, origin, env);
  }
  if (body.consent !== true || body.consentVersion !== CONSENT_VERSION) {
    return json({ ok: false, error: "consent_required" }, 400, origin, env);
  }

  const teamName = cleanText(body.teamName, 100);
  if (teamName === null) {
    return json({ ok: false, error: "invalid_team_name" }, 400, origin, env);
  }
  const pain = cleanText(body.pain, 500);
  if (pain === null) {
    return json({ ok: false, error: "invalid_pain" }, 400, origin, env);
  }

  if (!env.DB) {
    return json({ ok: false, error: "storage_unavailable" }, 503, origin, env);
  }

  const now = new Date().toISOString();
  try {
    await env.DB.prepare(
      `insert or ignore into team_kit_interest
        (id, email, team_size, role, team_name, intent, pain, consent_version, locale, source, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        crypto.randomUUID(),
        email,
        body.teamSize,
        body.role,
        teamName || null,
        body.intent,
        pain || null,
        CONSENT_VERSION,
        url.searchParams.get("lang") === "en" ? "en" : "zh",
        "team-kit-page",
        now,
        now,
      )
      .run();
  } catch (error) {
    console.error("[team-kit] 登记写入失败：", error?.message || String(error));
    return json({ ok: false, error: "storage_error" }, 500, origin, env);
  }

  // 不区分新登记与已登记，避免借此查询邮箱是否在库。
  return json({ ok: true, recorded: true }, 200, origin, env);
}
