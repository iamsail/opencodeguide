"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";

import {
  TEAM_KIT_CONSENT_VERSION,
  TEAM_KIT_CONTACT_EMAIL,
  TEAM_KIT_INTENTS,
  TEAM_KIT_PRICE_EARLY_BIRD_CNY,
  TEAM_KIT_PRIVACY_HREF,
  TEAM_KIT_ROLES,
  TEAM_KIT_TEAM_SIZES,
  TEAM_KIT_WAITLIST_ENDPOINT,
  type TeamKitIntent,
  type TeamKitRole,
  type TeamKitTeamSize,
} from "@/lib/team-kit";

interface FormState {
  email: string;
  teamSize: TeamKitTeamSize | "";
  role: TeamKitRole | "";
  teamName: string;
  intent: TeamKitIntent | "";
  pain: string;
  consent: boolean;
  website: string;
}

const INITIAL_STATE: FormState = {
  email: "",
  teamSize: "",
  role: "",
  teamName: "",
  intent: "",
  pain: "",
  consent: false,
  website: "",
};

const ERROR_COPY: Record<string, string> = {
  invalid_email: "请填写有效的工作邮箱。",
  invalid_team_size: "请选择 5–30 人的团队规模。",
  invalid_role: "请选择你在团队中的角色。",
  invalid_intent: "请选择候补或预购意向。",
  consent_required: "请先阅读隐私说明并勾选同意，我们才能记录登记。",
  rate_limited: "提交次数过多，请 10 分钟后再试，或直接发邮件联系我们。",
  payload_too_large: "填写内容过长，请精简团队名称或问题描述后重试。",
  origin_not_allowed: "当前页面来源未获允许，请从 opencodeguide.com 的团队包页面提交。",
  storage_unavailable: "登记系统暂未就绪，请稍后重试或发邮件联系。",
  storage_error: "登记暂时失败，请稍后重试或发邮件联系。",
  network_error: "网络连接失败，请检查网络后重试，或直接发邮件联系。",
  default: "提交未成功，请稍后重试，或直接发邮件联系我们。",
};

export function TeamKitInterestForm({ endpoint = TEAM_KIT_WAITLIST_ENDPOINT }: { endpoint?: string }) {
  const [form, setForm] = useState<FormState>(INITIAL_STATE);
  const [state, setState] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [submittedIntent, setSubmittedIntent] = useState<TeamKitIntent | "">("");

  const update = <Key extends keyof FormState>(key: Key, value: FormState[Key]) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (state === "error") {
      setState("idle");
      setErrorMessage("");
    }
  };

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "loading") return;
    if (!form.teamSize || !form.role || !form.intent) {
      setState("error");
      setErrorMessage("请补全团队规模、你的角色和意向类型后再提交。");
      return;
    }
    if (!form.consent) {
      setState("error");
      setErrorMessage(ERROR_COPY.consent_required);
      return;
    }
    if (!endpoint) {
      setState("error");
      setErrorMessage(ERROR_COPY.storage_unavailable);
      return;
    }

    setState("loading");
    setErrorMessage("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          email: form.email.trim(),
          teamSize: form.teamSize,
          role: form.role,
          teamName: form.teamName.trim(),
          intent: form.intent,
          pain: form.pain.trim(),
          consent: form.consent,
          consentVersion: TEAM_KIT_CONSENT_VERSION,
          website: form.website,
        }),
      });
      let code = "";
      try {
        const data = (await response.json()) as { ok?: boolean; error?: string };
        code = data.error || "";
      } catch {
        // 非 JSON 错误页按通用失败处理。
      }
      if (!response.ok) {
        throw new Error(code || "default");
      }
      setSubmittedIntent(form.intent);
      setForm(INITIAL_STATE);
      setState("success");
    } catch (error) {
      const code = error instanceof Error ? error.message : "network_error";
      setState("error");
      setErrorMessage(ERROR_COPY[code] || ERROR_COPY.default);
    }
  }

  if (state === "success") {
    return (
      <div
        role="status"
        aria-live="polite"
        data-team-kit-form-state="success"
        data-submitted-intent={submittedIntent}
        className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 dark:border-emerald-900 dark:bg-emerald-950/30"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
          <div>
            <p className="font-semibold text-emerald-950 dark:text-emerald-100">登记已收到</p>
            <p className="mt-1 text-sm leading-relaxed text-emerald-900/80 dark:text-emerald-200/80">
              {submittedIntent === "preorder"
                ? `已记录你按早鸟价 ¥${TEAM_KIT_PRICE_EARLY_BIRD_CNY}/团队预购的非约束性意向。当前没有付款，也不会自动扣款；开放付款前我们会再次邮件确认。`
                : "已记录你的候补登记。我们只会就团队安全落地包的需求验证、预购确认或开售通知联系你，不会频繁群发。"}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-emerald-900/75 dark:text-emerald-200/70">
              同一邮箱只保留首次有效登记。如需更正意向或删除信息，请发邮件至{" "}
              <a href={`mailto:${TEAM_KIT_CONTACT_EMAIL}`} className="font-medium underline underline-offset-2">
                {TEAM_KIT_CONTACT_EMAIL}
              </a>
              。
            </p>
          </div>
        </div>
      </div>
    );
  }

  const errorId = "team-kit-form-error";
  const privacyId = "team-kit-form-privacy";

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5" data-team-kit-interest-form>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="team-kit-email" className="block text-sm font-semibold text-gray-900 dark:text-gray-100">
            工作邮箱 <span className="font-normal text-rose-600 dark:text-rose-400">*</span>
          </label>
          <input
            id="team-kit-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            maxLength={254}
            value={form.email}
            onChange={(event) => update("email", event.target.value)}
            placeholder="you@company.com"
            aria-describedby="team-kit-email-hint"
            className="mt-1.5 block w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 shadow-sm outline-none transition-colors placeholder:text-gray-400 focus:border-gray-900 focus:ring-1 focus:ring-gray-900 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:focus:border-gray-300 dark:focus:ring-gray-300"
          />
          <p id="team-kit-email-hint" className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            用于就本次团队包验证、预购确认与开售与你联系；不用于营销群发。
          </p>
        </div>

        <div>
          <label htmlFor="team-kit-team-size" className="block text-sm font-semibold text-gray-900 dark:text-gray-100">
            团队规模 <span className="font-normal text-rose-600 dark:text-rose-400">*</span>
          </label>
          <select
            id="team-kit-team-size"
            name="teamSize"
            required
            value={form.teamSize}
            onChange={(event) => update("teamSize", event.target.value as TeamKitTeamSize | "")}
            className="mt-1.5 block w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 shadow-sm outline-none transition-colors focus:border-gray-900 focus:ring-1 focus:ring-gray-900 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:focus:border-gray-300 dark:focus:ring-gray-300"
          >
            <option value="">请选择</option>
            {TEAM_KIT_TEAM_SIZES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="team-kit-role" className="block text-sm font-semibold text-gray-900 dark:text-gray-100">
            你的角色 <span className="font-normal text-rose-600 dark:text-rose-400">*</span>
          </label>
          <select
            id="team-kit-role"
            name="role"
            required
            value={form.role}
            onChange={(event) => update("role", event.target.value as TeamKitRole | "")}
            className="mt-1.5 block w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 shadow-sm outline-none transition-colors focus:border-gray-900 focus:ring-1 focus:ring-gray-900 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:focus:border-gray-300 dark:focus:ring-gray-300"
          >
            <option value="">请选择</option>
            {TEAM_KIT_ROLES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="team-kit-team-name" className="block text-sm font-semibold text-gray-900 dark:text-gray-100">
            团队或公司名称 <span className="font-normal text-gray-500 dark:text-gray-400">（选填）</span>
          </label>
          <input
            id="team-kit-team-name"
            name="teamName"
            type="text"
            autoComplete="organization"
            maxLength={100}
            value={form.teamName}
            onChange={(event) => update("teamName", event.target.value)}
            placeholder="例如：某某科技工程团队"
            className="mt-1.5 block w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 shadow-sm outline-none transition-colors placeholder:text-gray-400 focus:border-gray-900 focus:ring-1 focus:ring-gray-900 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:focus:border-gray-300 dark:focus:ring-gray-300"
          />
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">仅用于确认是否同一团队、避免重复计数；可不填。</p>
        </div>
      </div>

      <fieldset>
        <legend className="text-sm font-semibold text-gray-900 dark:text-gray-100">
          你的意向 <span className="font-normal text-rose-600 dark:text-rose-400">*</span>
        </legend>
        <div className="mt-2 grid gap-3">
          {TEAM_KIT_INTENTS.map((item) => {
            const id = `team-kit-intent-${item.value}`;
            const checked = form.intent === item.value;
            return (
              <label
                key={item.value}
                htmlFor={id}
                className={`flex cursor-pointer gap-3 rounded-xl border p-3.5 transition-colors ${
                  checked
                    ? "border-gray-900 bg-gray-50 dark:border-gray-200 dark:bg-gray-900"
                    : "border-gray-200 bg-white hover:border-gray-400 dark:border-gray-800 dark:bg-gray-950 dark:hover:border-gray-600"
                }`}
              >
                <input
                  id={id}
                  type="radio"
                  name="intent"
                  value={item.value}
                  checked={checked}
                  onChange={() => update("intent", item.value)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-gray-900 dark:accent-gray-100"
                />
                <span>
                  <span className="block text-sm font-semibold text-gray-900 dark:text-gray-100">{item.label}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-gray-500 dark:text-gray-400">{item.hint}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div>
        <label htmlFor="team-kit-pain" className="block text-sm font-semibold text-gray-900 dark:text-gray-100">
          最想先解决的一件事 <span className="font-normal text-gray-500 dark:text-gray-400">（选填）</span>
        </label>
        <textarea
          id="team-kit-pain"
          name="pain"
          rows={3}
          maxLength={500}
          value={form.pain}
          onChange={(event) => update("pain", event.target.value)}
          placeholder="例如：不知道怎么给不同成员分配模型预算，或 MCP 接入审批没有统一模板。"
          className="mt-1.5 block w-full resize-y rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-gray-900 shadow-sm outline-none transition-colors placeholder:text-gray-400 focus:border-gray-900 focus:ring-1 focus:ring-gray-900 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:focus:border-gray-300 dark:focus:ring-gray-300"
        />
      </div>

      {/* 蜜罐字段：正常用户看不到，机器人填写后会被丢弃。 */}
      <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0" aria-hidden="true">
        <label htmlFor="team-kit-website">网站（请勿填写）</label>
        <input
          id="team-kit-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={form.website}
          onChange={(event) => update("website", event.target.value)}
        />
      </div>

      <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-900/60">
        <label htmlFor="team-kit-consent" className="flex cursor-pointer items-start gap-3">
          <input
            id="team-kit-consent"
            name="consent"
            type="checkbox"
            required
            checked={form.consent}
            onChange={(event) => update("consent", event.target.checked)}
            aria-describedby={privacyId}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-400 accent-gray-900 dark:accent-gray-100"
          />
          <span className="text-xs leading-relaxed text-gray-600 dark:text-gray-300">
            我同意 OpenCode Guide 为本次团队包需求验证、预购确认与开售通知，按
            <Link href={`${TEAM_KIT_PRIVACY_HREF}#team-kit-interest`} className="mx-1 font-medium text-gray-900 underline underline-offset-2 dark:text-gray-100">
              隐私政策
            </Link>
            处理我提交的工作邮箱、团队规模、角色与选填信息。我了解：
            <strong className="font-semibold text-gray-900 dark:text-gray-100">当前不收款，登记不构成购买合同</strong>
            ，可随时发邮件要求更正或删除。
          </span>
        </label>
        <p id={privacyId} className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-gray-500 dark:text-gray-400">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          本表单不收集支付信息；服务端只保存上述登记字段与同意版本，不保存原始 IP 或浏览器 UA。
        </p>
      </div>

      {state === "error" && (
        <div
          id={errorId}
          role="alert"
          aria-live="assertive"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm leading-relaxed text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {errorMessage} 也可直接发邮件至{" "}
          <a href={`mailto:${TEAM_KIT_CONTACT_EMAIL}`} className="font-medium underline underline-offset-2">
            {TEAM_KIT_CONTACT_EMAIL}
          </a>
          。
        </div>
      )}

      <button
        type="submit"
        disabled={state === "loading"}
        className="inline-flex min-h-[46px] w-full items-center justify-center rounded-lg bg-gray-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto dark:bg-gray-50 dark:text-gray-900 dark:hover:bg-gray-200"
      >
        {state === "loading" ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            正在提交…
          </>
        ) : (
          <>
            提交意向登记（不付款）
            <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
          </>
        )}
      </button>
      <p className="text-xs text-gray-500 dark:text-gray-400">
        点击提交不会跳转支付，也不会生成订单。我们会在达到验证门槛并决定开售后，另行通知下一步。
      </p>
    </form>
  );
}
