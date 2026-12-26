/**
 * OpenCode 团队安全落地包：页面与表单共享的常量。
 *
 * 本轮只做需求验证：不收款、不生成付款链接。
 * 字段枚举必须与 workers/course-delivery/src/team-kit.js 保持一致。
 */

export const TEAM_KIT_PATH = "/zh/team-kit";
export const TEAM_KIT_SAMPLE_BUDGET_PATH = "/zh/team-kit/samples/budget-policy-baseline";
export const TEAM_KIT_SAMPLE_PERMISSIONS_PATH = "/zh/team-kit/samples/permission-deny-baseline";

export const TEAM_KIT_PRICE_EARLY_BIRD_CNY = 399;
export const TEAM_KIT_PRICE_STANDARD_PLANNED_CNY = 699;
export const TEAM_KIT_CONSENT_VERSION = "2026-12-26-v1";

export const TEAM_KIT_TEAM_SIZES = [
  { value: "5-10", label: "5–10 人" },
  { value: "11-20", label: "11–20 人" },
  { value: "21-30", label: "21–30 人" },
] as const;

export const TEAM_KIT_ROLES = [
  { value: "engineering_lead", label: "工程负责人 / 研发经理" },
  { value: "tech_lead", label: "技术负责人 / Tech Lead" },
  { value: "founder", label: "创始人 / 合伙人" },
  { value: "platform_security", label: "平台 / 安全负责人" },
  { value: "other", label: "其他团队决策或推动者" },
] as const;

export const TEAM_KIT_INTENTS = [
  {
    value: "waitlist",
    label: "先加入候补，接收样例更新与开售通知",
    hint: "不构成预购，也不表示你已经决定购买。",
  },
  {
    value: "preorder",
    label: `愿意按早鸟价 ¥${TEAM_KIT_PRICE_EARLY_BIRD_CNY}/团队预购`,
    hint: "仅登记非约束性预购意向；现在不付款，开放付款前会再次邮件确认。",
  },
] as const;

export type TeamKitTeamSize = (typeof TEAM_KIT_TEAM_SIZES)[number]["value"];
export type TeamKitRole = (typeof TEAM_KIT_ROLES)[number]["value"];
export type TeamKitIntent = (typeof TEAM_KIT_INTENTS)[number]["value"];

export interface TeamKitInterestPayload {
  email: string;
  teamSize: TeamKitTeamSize;
  role: TeamKitRole;
  teamName?: string;
  intent: TeamKitIntent;
  pain?: string;
  consent: true;
  consentVersion: typeof TEAM_KIT_CONSENT_VERSION;
  website?: string;
}

export const TEAM_KIT_WAITLIST_ENDPOINT =
  process.env.NEXT_PUBLIC_TEAM_KIT_WAITLIST_ENDPOINT ||
  "https://learn.opencodeguide.com/team-kit/interest";

export const TEAM_KIT_PRIVACY_HREF = "/privacy";
export const TEAM_KIT_CONTACT_EMAIL = "hackerai465@gmail.com";

export const TEAM_KIT_OFFICIAL_SOURCES = [
  {
    label: "OpenCode Permissions（v2）",
    href: "https://opencode.ai/docs/permissions/",
  },
  {
    label: "OpenCode Policies（v2）",
    href: "https://opencode.ai/docs/policies/",
  },
  {
    label: "OpenCode Console：Budgets",
    href: "https://opencode.ai/docs/console/budgets/",
  },
  {
    label: "OpenCode Console：Billing",
    href: "https://opencode.ai/docs/console/billing/",
  },
  {
    label: "OpenCode Console Changelog：Control spending and access with Policies",
    href: "https://dev.opencode.ai/console/changelog/budgets-in-policies",
  },
] as const;
