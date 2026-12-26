-- OpenCode 团队安全落地包：预售/候补意向登记（2026-12-26）
-- 只存需求验证所需的最少字段；不存原始 IP、UA、支付信息。
-- 应用方式：npx wrangler d1 migrations apply course-delivery --remote

create table if not exists team_kit_interest (
  id              text primary key,
  email           text not null collate nocase unique,
  team_size       text not null check (team_size in ('5-10', '11-20', '21-30')),
  role            text not null,
  team_name       text,
  intent          text not null check (intent in ('waitlist', 'preorder')),
  pain            text,
  consent_version text not null,
  locale          text not null default 'zh',
  source          text not null default 'team-kit-page',
  created_at      text not null,
  updated_at      text not null
);

create index if not exists team_kit_interest_intent_idx on team_kit_interest (intent);
