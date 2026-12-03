/**
 * Google Search Console API 最小客户端（零依赖）
 * ---------------------------------------------------------------------------
 * 只做两件事：用 service account 换 access token，调 searchAnalytics/query 拉数。
 * 不引入 googleapis，因为仓库里其他脚本都是「纯 Node + fetch」，多一个几十 MB 的
 * 依赖只为两个 HTTP 请求不值得。
 *
 * 凭据来源（按优先级）：
 *   1. GSC_SERVICE_ACCOUNT_JSON      —— 整个 JSON 字符串（GitHub Actions secret 用这个）
 *   2. GOOGLE_APPLICATION_CREDENTIALS —— JSON 文件路径（本地用这个）
 *
 * 国内网络注意：oauth2.googleapis.com 直连会一直挂到超时。Node 24 可以
 * `NODE_USE_ENV_PROXY=1 HTTPS_PROXY=http://127.0.0.1:7890` 让 fetch 走代理；
 * 更稳的做法是交给 GitHub Actions（境外 runner）跑。
 */

import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
export const API_BASE = "https://searchconsole.googleapis.com/webmasters/v3";
export const READONLY_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";

const REQUEST_TIMEOUT_MS = 30_000;
const MAX_ATTEMPTS = 3;
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const ROW_LIMIT = 25_000;

export class GscError extends Error {
  constructor(message, { status = 0, body = "", hint = "" } = {}) {
    super(hint ? `${message}\n提示：${hint}` : message);
    this.name = "GscError";
    this.status = status;
    this.body = body;
    this.hint = hint;
  }
}

function base64url(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=+$/u, "")
    .replace(/\+/gu, "-")
    .replace(/\//gu, "_");
}

/** 把 env / 文件里的 service account JSON 解析成对象，并补齐 private_key 的换行 */
export function parseServiceAccount(raw, source = "GSC_SERVICE_ACCOUNT_JSON") {
  if (typeof raw !== "string" || raw.trim() === "") {
    throw new GscError(`${source} 是空的`);
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new GscError(`${source} 不是合法 JSON：${error.message}`);
  }

  if (!parsed?.client_email || !parsed?.private_key) {
    throw new GscError(
      `${source} 缺字段：需要 client_email 与 private_key（确认它下的是「服务账号密钥」而不是 OAuth 客户端）`,
    );
  }

  return {
    client_email: parsed.client_email,
    private_key: String(parsed.private_key).replace(/\\n/gu, "\n"),
    private_key_id: parsed.private_key_id,
    project_id: parsed.project_id,
    client_id: parsed.client_id,
  };
}

/**
 * 密钥文件位置的硬护栏：仓库是公开的，密钥一旦进来就可能被提交。
 * 同时检查权限位，提醒 chmod 600（Windows 上跳过，mode 没有意义）。
 */
export function assertCredentialPathSafe(file, { cwd = process.cwd(), warn = console.warn } = {}) {
  const expanded = String(file).startsWith("~/") ? path.join(os.homedir(), String(file).slice(2)) : file;
  const resolved = path.resolve(cwd, expanded);
  const rel = path.relative(cwd, resolved);
  const insideRepo = rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));

  if (insideRepo) {
    throw new GscError(`密钥文件不能放在仓库目录内：${file}`, {
      hint: "移到仓库外，例如 ~/.config/gsc/service-account.json；公开仓库一旦提交就无法收回。",
    });
  }

  if (process.platform !== "win32" && fs.existsSync(resolved)) {
    const mode = fs.statSync(resolved).mode & 0o777;
    if ((mode & 0o077) !== 0) {
      warn(`⚠️ 密钥文件权限过宽（${mode.toString(8)}），建议 chmod 600 ${file}`);
    }
  }

  return resolved;
}

export function credentialsFromEnv(env = process.env) {
  if (env.GSC_SERVICE_ACCOUNT_JSON?.trim()) {
    return parseServiceAccount(env.GSC_SERVICE_ACCOUNT_JSON, "GSC_SERVICE_ACCOUNT_JSON");
  }

  if (env.GOOGLE_APPLICATION_CREDENTIALS?.trim()) {
    const file = assertCredentialPathSafe(env.GOOGLE_APPLICATION_CREDENTIALS);
    if (!fs.existsSync(file)) {
      throw new GscError(`GOOGLE_APPLICATION_CREDENTIALS 指向的文件不存在：${env.GOOGLE_APPLICATION_CREDENTIALS}`);
    }
    return parseServiceAccount(fs.readFileSync(file, "utf8"), file);
  }

  return null;
}

/** 构造并签名 JWT（RS256 用 node:crypto，不需要第三方库） */
export function buildSignedJwt(account, { now = Date.now(), lifetimeSeconds = 3600 } = {}) {
  const iat = Math.floor(now / 1000);
  const header = { alg: "RS256", typ: "JWT" };
  if (account.private_key_id) header.kid = account.private_key_id;

  const claims = {
    iss: account.client_email,
    scope: READONLY_SCOPE,
    aud: TOKEN_ENDPOINT,
    iat,
    exp: iat + lifetimeSeconds,
  };

  const signingInput = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(claims))}`;
  const signature = crypto.sign("RSA-SHA256", Buffer.from(signingInput), account.private_key);

  return { jwt: `${signingInput}.${base64url(signature)}`, claims, header };
}

function tokenErrorHint(status, body) {
  if (body.includes("invalid_grant")) {
    return [
      "invalid_grant 常见原因（按概率排序）：",
      "1) 密钥已被删除/轮换 —— 重新下载 JSON；",
      "2) 本机时钟偏差超过 5 分钟 —— 校准时间；",
      "3) service account 被停用，或项目未启用 Search Console API；",
      "4) 密钥属于别的项目，且该项目已关闭 Search Console API。",
    ].join(" ");
  }
  if (status === 400) return "检查 GSC_SERVICE_ACCOUNT_JSON 是否完整（含 private_key 的换行）。";
  if (status === 403) return "服务账号没有权限：去 GCP 控制台确认已启用 Search Console API。";
  return "";
}

async function readBody(response) {
  try {
    return await response.text();
  } catch {
    return "";
  }
}

/** 用 JWT assertion 换 access token */
export async function getAccessToken(account, { fetchImpl = fetch, now = Date.now() } = {}) {
  const { jwt } = buildSignedJwt(account, { now });

  let response;
  try {
    response = await fetchImpl(TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: jwt,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    throw new GscError(
      `连不上 oauth2.googleapis.com：${error.message}`,
      { hint: "国内网络需要代理：NODE_USE_ENV_PROXY=1 HTTPS_PROXY=http://127.0.0.1:7890，或交给 GitHub Actions 跑。" },
    );
  }

  const body = await readBody(response);

  if (!response.ok) {
    let detail = body.slice(0, 300);
    try {
      const parsed = JSON.parse(body);
      detail = parsed.error_description || parsed.error || detail;
    } catch {
      // 保留原始片段
    }
    throw new GscError(`换取 access token 失败（HTTP ${response.status}）：${detail}`, {
      status: response.status,
      body,
      hint: tokenErrorHint(response.status, body),
    });
  }

  let data;
  try {
    data = JSON.parse(body);
  } catch {
    throw new GscError("token 接口返回的不是 JSON", { body });
  }

  if (!data.access_token) {
    throw new GscError("token 接口没有返回 access_token", { body });
  }

  return { token: data.access_token, expiresIn: data.expires_in ?? 3600, scopes: data.scope };
}

/** 列出当前 service account 能看到的 GSC 属性（诊断用） */
export async function listSites(token, { fetchImpl = fetch } = {}) {
  const response = await fetchImpl(`${API_BASE}/sites`, {
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const body = await readBody(response);

  if (!response.ok) {
    throw new GscError(`列出 GSC 属性失败（HTTP ${response.status}）：${body.slice(0, 300)}`, {
      status: response.status,
      body,
    });
  }

  const data = JSON.parse(body);
  return (data.siteEntry ?? []).map((entry) => ({
    siteUrl: entry.siteUrl,
    permissionLevel: entry.permissionLevel,
  }));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 拉一段区间的数据。
 * dims 为空时返回站点级汇总（一行）。
 * 超过 25k 行会自动翻页，最多 4 页（10 万行），超过则标记 truncated。
 */
export async function querySearchAnalytics(
  token,
  { siteUrl, dimensions = [], startDate, endDate, rowLimit = ROW_LIMIT, maxPages = 4, filters = null, fetchImpl = fetch },
) {
  if (!siteUrl) throw new GscError("缺少 siteUrl");

  const endpoint = `${API_BASE}/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`;
  const rows = [];
  let truncated = false;

  for (let page = 0; page < maxPages; page += 1) {
    const payload = {
      startDate,
      endDate,
      rowLimit,
      startRow: page * rowLimit,
      dataState: "final",
      ...(dimensions.length > 0 ? { dimensions, type: "web" } : {}),
      ...(filters ? { dimensionFilterGroups: [{ filters }] } : {}),
    };

    let body = "";
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      let response;
      try {
        response = await fetchImpl(endpoint, {
          method: "POST",
          headers: {
            authorization: `Bearer ${token}`,
            "content-type": "application/json",
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
      } catch (error) {
        throw new GscError(`请求 searchAnalytics 失败：${error.message}`);
      }

      body = await readBody(response);

      if (response.ok) break;

      if (RETRYABLE_STATUS.has(response.status) && attempt < MAX_ATTEMPTS) {
        await sleep(attempt * 1_000);
        continue;
      }

      const hint =
        response.status === 403
          ? "403 通常是 service account 没被加入这个属性，或 siteUrl 写法不对（域名属性要写 sc-domain:example.com）。"
          : response.status === 404
            ? "404 表示该账号下找不到这个属性；先跑 --check 看它到底能看到哪些 siteUrl。"
            : "";
      throw new GscError(
        `searchAnalytics 返回 HTTP ${response.status}：${body.slice(0, 300)}`,
        { status: response.status, body, hint },
      );
    }

    let data;
    try {
      data = JSON.parse(body);
    } catch {
      throw new GscError("searchAnalytics 返回的不是 JSON", { body });
    }

    const batch = (data.rows ?? []).map((row) => ({
      keys: row.keys ?? [],
      clicks: row.clicks ?? 0,
      impressions: row.impressions ?? 0,
      ctr: row.ctr ?? 0,
      position: row.position ?? 0,
    }));

    rows.push(...batch);

    if (batch.length < rowLimit) break;
    if (page === maxPages - 1) truncated = true;
  }

  return { rows, truncated };
}

/** 建一个带 token 缓存的客户端，一次运行只换一次 token */
export function createClient(account, { fetchImpl = fetch } = {}) {
  let tokenPromise = null;

  const getToken = () => {
    if (!tokenPromise) tokenPromise = getAccessToken(account, { fetchImpl }).then((r) => r.token);
    return tokenPromise;
  };

  return {
    async sites() {
      return listSites(await getToken(), { fetchImpl });
    },
    async query(options) {
      return querySearchAnalytics(await getToken(), { ...options, fetchImpl });
    },
  };
}

/** 站点属性写法纠正：URL 前缀属性必须以 / 结尾，域名属性必须带 sc-domain: */
export function normalizeSiteUrl(siteUrl) {
  const value = String(siteUrl ?? "").trim();
  if (!value) throw new GscError("缺少 GSC 属性（--site 或 GSC_SITE）");
  if (value.startsWith("sc-domain:")) {
    const domain = value.slice("sc-domain:".length).trim();
    if (!domain) throw new GscError(`sc-domain: 后面没有域名：${value}`);
    return `sc-domain:${domain}`;
  }
  return value.endsWith("/") ? value : `${value}/`;
}
