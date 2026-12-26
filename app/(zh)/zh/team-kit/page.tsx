import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  FileText,
  GraduationCap,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";

import { TeamKitInterestForm } from "@/components/team-kit/team-kit-interest-form";
import {
  TEAM_KIT_CONSENT_VERSION,
  TEAM_KIT_CONTACT_EMAIL,
  TEAM_KIT_OFFICIAL_SOURCES,
  TEAM_KIT_PRICE_EARLY_BIRD_CNY,
  TEAM_KIT_PRICE_STANDARD_PLANNED_CNY,
  TEAM_KIT_SAMPLE_BUDGET_PATH,
  TEAM_KIT_SAMPLE_PERMISSIONS_PATH,
} from "@/lib/team-kit";

const PAGE_PATH = "/zh/team-kit";

export const metadata: Metadata = {
  title: {
    absolute: "OpenCode 团队安全落地包：中文预售与候补意向登记 | OpenCode 中文指南",
  },
  description:
    "面向 5–30 人工程团队的 OpenCode 安全采用工具包，规划 Console 预算与模型/工具/MCP 策略、权限拒绝基线、审批采购模板、CI 检查与新人内训。当前仅做需求验证，早鸟意向价 ¥399/团队，不收款。",
  keywords: [
    "OpenCode 团队版",
    "OpenCode Console 策略",
    "OpenCode 权限",
    "OpenCode 企业落地",
    "AI 编程团队安全",
  ],
  alternates: {
    canonical: PAGE_PATH,
    languages: { "zh-CN": PAGE_PATH },
  },
  openGraph: {
    title: "OpenCode 团队安全落地包｜预售与候补意向登记",
    description:
      "把官方已有的预算、模型、工具、MCP 与权限能力，整理成 5–30 人团队能落地、能审批、能验收的流程与模板。当前仅登记意向，不收款。",
    url: PAGE_PATH,
    type: "website",
    locale: "zh_CN",
  },
  robots: { index: true, follow: true },
};

const OFFICIAL_FACTS = [
  {
    title: "预算按成员 / 分组 / 服务账号设限",
    text: "官方 Console 支持工作区总预算、每位成员额度与共享或独立额度，也覆盖服务账号的全部密钥；达到额度后的新请求会被拒绝。",
    href: "https://opencode.ai/docs/console/budgets/",
  },
  {
    title: "模型、提供商、工具、集成可分项管控",
    text: "Policies 可在 Controls 中按成员/分组设置模型与提供商白名单、工具红线与 MCP/插件/Skills 准入；部分规则要求连接工作区的 OpenCode v2 客户端。",
    href: "https://dev.opencode.ai/console/changelog/budgets-in-policies",
  },
  {
    title: "开源版本就有 permissions 与 policies",
    text: "OpenCode v2 文档已定义 allow / ask / deny 规则、硬拒绝 policies、外目录边界和 MCP 权限动作，不必先买第三方包才能使用这些能力。",
    href: "https://opencode.ai/docs/permissions/",
  },
  {
    title: "Console 本身不收席位费，但用量另计",
    text: "官方 Billing 写明 Console 对任意团队规模不收入座费，费用来自实际用量或可选 Go 订阅；自带你自己的提供商 Key 时由提供商计费。",
    href: "https://opencode.ai/docs/console/billing/",
  },
] as const;

const PLANNED_MODULES = [
  {
    no: "01",
    title: "落地路线图与角色分工",
    text: "2 周试点、推广、复盘的阶段目标；Owner / Admin / Tech Lead / 成员的 RACI；新人与服务账号的纳管清单。",
    tag: "路线图",
  },
  {
    no: "02",
    title: "预算、模型、工具与 MCP 策略基线",
    text: "Console 五类规则的中文对照表、8 人与 20 人团队算例、v2 opencode.jsonc 片段、规则优先级与版本兼容注意。",
    tag: "配置清单",
  },
  {
    no: "03",
    title: "权限拒绝与例外台账",
    text: "哪些动作必须 deny、哪些保持 ask；.env / git push / sudo / 外目录 / MCP 的基线；保存的 Approval 清理与例外到期回收。",
    tag: "权限基线",
  },
  {
    no: "04",
    title: "审批与采购沟通模板",
    text: "一页试点立项、风险与补偿控制说明、常见安全/财务问询、预算估算表、拍板会议纪要与上线/不推进决策记录。",
    tag: "组织材料",
  },
  {
    no: "05",
    title: "CI 检查与变更门禁清单",
    text: "检查 JSONC 可解析、关键 deny 被删改、权限范围异常扩大与配置漂移的脚本思路/检查单；配合 PR 模板，不冒充完整安全扫描器。",
    tag: "工程护栏",
  },
  {
    no: "06",
    title: "新人 onboarding 与内训课件",
    text: "60 分钟内训大纲、讲师备注、3 个演练任务、测验与答案、常见误区卡；让新成员第一周就知道能做什么、哪里会拦、找谁审批。",
    tag: "培训",
  },
] as const;

const FAQS = [
  {
    q: "OpenCode 官方已经提供策略功能，为什么还要考虑买这份包？",
    a: "因为官方文档解决“功能是什么”，团队落地还要解决“我们 5–30 人具体怎么配、谁批准、怎么验收、新人怎么学会、出例外怎么收回”。本包只在这部分节省时间，不卖官方独占能力。若你们已有成熟的平台/安全负责人，愿意自己读官方文档、写配置并维护，官方资料可能已经够用，不必购买。",
  },
  {
    q: "这是 OpenCode 官方产品吗？",
    a: "不是。OpenCode Guide 是非官方独立社区指南，本工具包由我们独立规划和制作，与 OpenCode 官方不存在隶属、合作或背书关系。页面中的官方链接仅用于事实核对。",
  },
  {
    q: "现在提交会扣款吗？登记的是正式订单吗？",
    a: "不会扣款，也不是正式订单。当前只是需求验证：不收集支付信息、不跳转 Stripe、不创建扣款授权。选择“愿意按早鸟价预购”也只是非约束性意向；即使未来开放付款，也会先邮件确认，由你主动完成支付。",
  },
  {
    q: "什么时候能交付？如果一直没做出来怎么办？",
    a: "尚未承诺具体交付日期。只有先真实达到至少 3 个团队的明确预购/订金意向，并通过访谈确认需求，才会决定是否制作完整包并公布交付计划。若最终不制作，不会向你收费；任何已收预付款将全额退还。",
  },
  {
    q: "7 天退款如何执行？",
    a: "若未来正式开售并收款，完整包首次交付后 7 天内可无理由申请全额退款：用购买时的邮箱发邮件给联系我们，确认后按原支付路径退回；到账时间取决于支付渠道和发卡行。若最终未制作完整包，已收的订金或预付款全额退回。当前不收款，因此不存在需要退的款项。",
  },
  {
    q: "会收集哪些信息？可以删除吗？",
    a: "只收集工作邮箱、团队规模、你的角色、所选意向类型，以及你自愿填写的团队名称与最想解决的问题。用于本次需求验证、访谈与开售通知，不用于营销群发，不出售或提供给第三方。可随时发邮件要求更正或删除；同一邮箱只保留首次有效登记。",
  },
  {
    q: "我们不是 5–30 人团队，可以登记吗？",
    a: "本轮早鸟价和访谈优先面向 5–30 人工程团队；其他规模可以发邮件说明场景，但暂不纳入本轮早鸟范围，也不作为达标计数。",
  },
] as const;

export default function TeamKitPage() {
  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-gray-200 bg-gradient-to-b from-gray-50 to-white dark:border-gray-800 dark:from-gray-900 dark:to-gray-950">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:py-20 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-gray-300 bg-white px-3 py-1 text-xs font-semibold text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
                第三方独立数字工具包
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                <CircleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                需求验证中 · 尚未开售 · 不收款
              </span>
            </div>

            <h1 className="mt-5 max-w-3xl text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl dark:text-gray-50">
              OpenCode 团队安全落地包
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-gray-600 dark:text-gray-300">
              官方已经提供预算、模型、工具、MCP 与权限能力；我们想验证的是：
              <strong className="font-semibold text-gray-900 dark:text-gray-100">
                有没有 5–30 人的工程团队，愿意为“把它配成能执行、能审批、能验收、能教会新人的一套落地方案”付费。
              </strong>
            </p>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-gray-600 dark:text-gray-300">
              不卖独家功能，不冒充官方，不先写全套。本轮只准备 1 个中文意向登记页和 2 份可读样例；达到真实验证门槛才考虑制作完整包。
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="#interest"
                className="inline-flex min-h-[48px] items-center justify-center rounded-lg bg-gray-900 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-gray-700 dark:bg-gray-50 dark:text-gray-900 dark:hover:bg-gray-200"
              >
                登记意向 / 参加访谈（不付款）
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="#samples"
                className="inline-flex min-h-[48px] items-center justify-center rounded-lg border border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:hover:bg-gray-900"
              >
                先读 2 份免费样例
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-gray-500 dark:text-gray-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                目标客群：5–30 人工程团队 Lead
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                目前无需付款、无需绑卡
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                事实核对截至 2026-12-26
              </span>
            </div>
          </div>

          <aside
            aria-label="早鸟意向价格与验证规则"
            className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950"
          >
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
              预售意向 · 非卖场
            </p>
            <div className="mt-3 flex flex-wrap items-end gap-x-3 gap-y-1">
              <span className="text-4xl font-bold tracking-tight text-gray-900 dark:text-gray-50">
                ¥{TEAM_KIT_PRICE_EARLY_BIRD_CNY}
              </span>
              <span className="pb-1 text-sm text-gray-600 dark:text-gray-300">/ 团队 · 早鸟意向价（一次性）</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              面向 5–30 人团队，正式版拟按团队授权买断。常规价拟为{" "}
              <strong className="font-semibold text-gray-900 dark:text-gray-100">¥{TEAM_KIT_PRICE_STANDARD_PLANNED_CNY}/团队</strong>
              ；尚未开售，不设划线原价，也不表示已经按更高价格成交过。
            </p>

            <dl className="mt-5 space-y-3 border-t border-gray-200 pt-5 text-sm dark:border-gray-800">
              <div className="flex gap-2.5">
                <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
                <div>
                  <dt className="font-semibold text-gray-900 dark:text-gray-100">现在不收款</dt>
                  <dd className="mt-0.5 leading-relaxed text-gray-600 dark:text-gray-400">
                    只记录候补或非约束性预购意向，不生成订单、不发起支付。
                  </dd>
                </div>
              </div>
              <div className="flex gap-2.5">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
                <div>
                  <dt className="font-semibold text-gray-900 dark:text-gray-100">验证门槛：≥ 3 个团队</dt>
                  <dd className="mt-0.5 leading-relaxed text-gray-600 dark:text-gray-400">
                    只有真实达到至少 3 个团队明确愿意付订金/按早鸟价预购，才建议进入完整包制作。未达标不收费、不制作完整包。
                  </dd>
                </div>
              </div>
              <div className="flex gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
                <div>
                  <dt className="font-semibold text-gray-900 dark:text-gray-100">若开售：交付后 7 天无理由退款</dt>
                  <dd className="mt-0.5 leading-relaxed text-gray-600 dark:text-gray-400">
                    完整包首次交付后 7 天内，从购买邮箱发邮件即可申请全额原路退回。未制作则已收预付款全退。
                  </dd>
                </div>
              </div>
            </dl>

            <Link
              href="#interest"
              className="mt-6 inline-flex min-h-[46px] w-full items-center justify-center rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-gray-700 dark:bg-gray-50 dark:text-gray-900 dark:hover:bg-gray-200"
            >
              填 1 分钟意向登记
              <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
            </Link>
            <p className="mt-3 text-center text-[11px] leading-relaxed text-gray-500 dark:text-gray-400">
              不收款。达到门槛后会先联系访谈确认，再决定是否开放付款。
            </p>
          </aside>
        </div>
      </section>

      {/* Honest positioning */}
      <section className="mx-auto w-full max-w-6xl px-4 py-16">
        <div className="max-w-3xl">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
            先讲清楚边界
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-50">
            官方已经能做的，我们不重复卖
          </h2>
          <p className="mt-3 text-base leading-relaxed text-gray-600 dark:text-gray-300">
            “官方有策略功能”既是事实，也是这个点子最大的反证。下面四项均来自 OpenCode 官方公开文档，我们没有把它们包装成付费独占。若你们只需要这些功能，直接使用官方即可。
          </p>
        </div>

        <div className="mt-7 grid gap-4 md:grid-cols-2">
          {OFFICIAL_FACTS.map((fact) => (
            <div key={fact.title} className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-950">
              <h3 className="text-base font-bold text-gray-900 dark:text-gray-50">{fact.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-300">{fact.text}</p>
              <a
                href={fact.href}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex text-xs font-semibold text-gray-700 underline underline-offset-2 dark:text-gray-300"
              >
                查官方原文
              </a>
            </div>
          ))}
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-gray-900/10 bg-gray-900 p-6 text-white dark:border-gray-800 dark:bg-gray-50 dark:text-gray-900">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-white/60 dark:text-gray-500">
              我们想验证的付费价值
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight">省下从“看懂官方文档”到“团队真的用稳”的时间</h2>
            <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-white/80 dark:text-gray-700">
              {[
                "把通用功能翻成 5–30 人团队的分工、流程、例会和责任边界。",
                "给出能带进评审会/采购会的模板，减少工程负责人独自写材料的成本。",
                "提供可直接演练的拒绝基线、验收用例与 CI 检查清单，避免“配了就以为有效”。",
                "用新人内训和常见误区材料，让成员不把审批随手点成“总是允许”。",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-950">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
              可能不需要买的情况
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-50">这些情况，建议直接用官方或内部方案</h2>
            <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              {[
                "你们已有成熟的平台/安全/合规团队，能自己读官方文档并维护配置和培训。",
                "你需要的是官方 SLA、企业合同、SSO/SCIM 支持或法律/审计意见——请找 OpenCode 官方或专业机构，本包不提供这些。",
                "你希望一套工具替你“保证安全”；任何配置基线都替代不了最小权限、代码审查、密钥管理和备份。",
                "你们需要的是完整企业平台，而不是模板、流程和培训材料。",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
              我们把反证写在购买之前：如果“团队落地缺口”不够痛，或公开样例已经够用，这个包就不该卖。
            </p>
          </div>
        </div>
      </section>

      {/* Planned modules */}
      <section className="border-y border-gray-200 bg-gray-50 py-16 dark:border-gray-800 dark:bg-gray-900/50">
        <div className="mx-auto w-full max-w-6xl px-4">
          <div className="max-w-3xl">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
              完整包计划目录 · 尚未制作
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-50">
              如果验证通过，完整包计划包含什么
            </h2>
            <p className="mt-3 text-base leading-relaxed text-gray-600 dark:text-gray-300">
              以下是拟制作目录，不是已交付清单。我们会根据访谈结果删改模块、定稿交付范围与更新期限；先确认需求与付费意愿，再投入完整制作。
            </p>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {PLANNED_MODULES.map((module) => (
              <article key={module.no} className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-950">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-gray-400">{module.no}</span>
                  <span className="rounded-full border border-gray-200 px-2 py-0.5 text-[10px] font-medium text-gray-500 dark:border-gray-700 dark:text-gray-400">
                    计划模块 · {module.tag}
                  </span>
                </div>
                <h3 className="mt-3 text-lg font-bold tracking-tight text-gray-900 dark:text-gray-50">{module.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-300">{module.text}</p>
              </article>
            ))}
          </div>
          <p className="mt-5 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
            计划形态：中文为主的可复用模板/手册（PDF/可编辑文档按最终交付定）+ 配置与检查清单 + 60 分钟内训材料。一次性买断，按团队授权；是否包含后续官方变更适配及期限，将在开售前明确，不在本轮作未定承诺。
          </p>
        </div>
      </section>

      {/* Samples */}
      <section id="samples" className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-16">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="max-w-3xl">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
              现在公开的 2 份免费样例
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-50">
              先看实物，再决定要不要留意向
            </h2>
            <p className="mt-3 text-base leading-relaxed text-gray-600 dark:text-gray-300">
              两份都是完整版候选模块的精编预览，具备可执行/可讨论的实质内容，但不是全套包。网页可读，也可下载打印版 PDF。
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <article className="flex flex-col rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-900">
                <Wallet className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="rounded-full border border-gray-200 px-2.5 py-0.5 text-[11px] font-semibold text-gray-600 dark:border-gray-700 dark:text-gray-300">
                样例 01 · 策略清单
              </span>
            </div>
            <h3 className="mt-4 text-xl font-bold tracking-tight text-gray-900 dark:text-gray-50">
              5–30 人团队预算与访问策略基线
            </h3>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              把 Console 的五类规则写成一张可拍板的清单：预算分层算例、模型/提供商白名单、工具红线、MCP 与技能准入、月度复核与 6 条放行检查。不是官方价格建议，是一份可讨论的起稿。
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href={TEAM_KIT_SAMPLE_BUDGET_PATH}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-gray-700 dark:bg-gray-50 dark:text-gray-900 dark:hover:bg-gray-200"
              >
                阅读样例 01
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="/team-kit/samples/team-kit-budget-policy-baseline.pdf"
                download
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-900 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-100 dark:hover:bg-gray-900"
              >
                下载 PDF
              </a>
            </div>
          </article>

          <article className="flex flex-col rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-900">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="rounded-full border border-gray-200 px-2.5 py-0.5 text-[11px] font-semibold text-gray-600 dark:border-gray-700 dark:text-gray-300">
                样例 02 · 权限基线
              </span>
            </div>
            <h3 className="mt-4 text-xl font-bold tracking-tight text-gray-900 dark:text-gray-50">
              OpenCode v2 权限拒绝基线与试点验收单
            </h3>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              一份可复制的 permissions + policies 起点示例：硬拒绝 git push、rm -rf、sudo 与 .env 访问，日常只读操作放行，其余动作审批；附 6 条试点用例、放行标准与例外到期字段。
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href={TEAM_KIT_SAMPLE_PERMISSIONS_PATH}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-gray-700 dark:bg-gray-50 dark:text-gray-900 dark:hover:bg-gray-200"
              >
                阅读样例 02
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="/team-kit/samples/team-kit-permission-deny-baseline.pdf"
                download
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-900 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-100 dark:hover:bg-gray-900"
              >
                下载 PDF
              </a>
            </div>
          </article>
        </div>
      </section>

      {/* Price & gates */}
      <section className="border-y border-gray-200 bg-gray-50 py-16 dark:border-gray-800 dark:bg-gray-900/50">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
              价格、门槛与退款
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-50">
              先验证值不值得做，再谈收款
            </h2>
            <p className="mt-3 text-base leading-relaxed text-gray-600 dark:text-gray-300">
              这不是“先收钱再想做什么”的预售。我们先用公开样例和访谈验证团队是否真有落地困难、是否愿意为已在规划中的交付物付费；没有真实强信号就停在这里。
            </p>
            <div className="mt-6 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-950">
              <h3 className="flex items-center gap-2 text-base font-bold text-gray-900 dark:text-gray-50">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                若正式开售的退款承诺
              </h3>
              <ul className="mt-3 space-y-2 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
                <li>• 完整包首次交付后 <strong className="font-semibold text-gray-900 dark:text-gray-100">7 天内无理由全额退款</strong>。</li>
                <li>• 用购买时邮箱发邮件给 {" "}<a href={`mailto:${TEAM_KIT_CONTACT_EMAIL}`} className="font-medium text-gray-900 underline underline-offset-2 dark:text-gray-100">{TEAM_KIT_CONTACT_EMAIL}</a>，无需填表或说明理由。</li>
                <li>• 确认后按原支付路径退回；到账时间取决于支付渠道与发卡行。</li>
                <li>• 若最终未制作完整包，已收的订金或预付款全额退还。</li>
                <li>• 当前阶段不收款，因此不发生付款或退款。</li>
              </ul>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400">
                  <th className="px-5 py-3 font-semibold">项目</th>
                  <th className="px-5 py-3 font-semibold">本轮口径</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 align-top text-gray-700 dark:divide-gray-800 dark:text-gray-300">
                <tr>
                  <td className="px-5 py-4 font-semibold text-gray-900 dark:text-gray-100">目标客户</td>
                  <td className="px-5 py-4 leading-relaxed">5–30 人工程团队的业务负责人/技术负责人/工程经理，正在引入或收缩 OpenCode 使用范围。</td>
                </tr>
                <tr>
                  <td className="px-5 py-4 font-semibold text-gray-900 dark:text-gray-100">早鸟意向价</td>
                  <td className="px-5 py-4 leading-relaxed">
                    <strong className="font-semibold text-gray-900 dark:text-gray-100">¥{TEAM_KIT_PRICE_EARLY_BIRD_CNY}/团队</strong>，一次性；按团队授权，拟限 5–30 人使用。当前只登记，不收款。
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-4 font-semibold text-gray-900 dark:text-gray-100">常规价</td>
                  <td className="px-5 py-4 leading-relaxed">拟为 ¥{TEAM_KIT_PRICE_STANDARD_PLANNED_CNY}/团队，尚未开售；没有已成交的更高价，所以不写划线原价，也不制造倒计时。</td>
                </tr>
                <tr>
                  <td className="px-5 py-4 font-semibold text-gray-900 dark:text-gray-100">什么算达标信号</td>
                  <td className="px-5 py-4 leading-relaxed">
                    至少 <strong className="font-semibold text-gray-900 dark:text-gray-100">3 个不同团队</strong>明确表示愿意按早鸟价预购或支付订金，并能说清决策角色与下一步；只在口头说“有意思”不计入。我们会通过访谈确认，不以页面点击或空泛夸赞替代。
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-4 font-semibold text-gray-900 dark:text-gray-100">未达标怎么办</td>
                  <td className="px-5 py-4 leading-relaxed">不建议制作完整包，不开启收款；保留样例或按访谈反馈调整方向。我们不会先收费再拖延交付。</td>
                </tr>
                <tr>
                  <td className="px-5 py-4 font-semibold text-gray-900 dark:text-gray-100">付款方式</td>
                  <td className="px-5 py-4 leading-relaxed">本轮未配置收款。若达到门槛并决定开售，会在正式购买页明确价格、交付物、授权人数、交付日期、收款主体、发票/税费与退款流程，再请团队主动付款。</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Interest form */}
      <section id="interest" className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-16">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
              候补 / 预购意向 / 访谈招募
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-50">
              1 分钟登记，不付款
            </h2>
            <p className="mt-3 text-base leading-relaxed text-gray-600 dark:text-gray-300">
              我们想访谈 5–10 位正在负责 OpenCode 或类似 AI 编程工具引入的团队 Lead，了解你们现在怎么做预算、权限与新人培训，以及这份包是否真的省事。
            </p>
            <ul className="mt-5 space-y-2.5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              {[
                "访谈约 20–30 分钟，可线上进行；不会要求提供真实密钥、客户数据或生产配置截图",
                "只填邮箱、团队规模、角色与意向即可；团队名称和问题描述选填",
                "如果你选“愿意按早鸟价预购”，我们会先确认团队与预算权限，再讨论下一步；绝不会自动扣款",
                "不想填表？也可以直接发邮件到 ",
              ].map((item, index) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gray-900 dark:text-gray-100" aria-hidden="true" />
                  <span>
                    {item}
                    {index === 3 && (
                      <a href={`mailto:${TEAM_KIT_CONTACT_EMAIL}?subject=OpenCode%20%E5%9B%A2%E9%98%9F%E5%AE%89%E5%85%A8%E8%90%BD%E5%9C%B0%E5%8C%85%E8%AE%BF%E8%B0%88`} className="font-semibold text-gray-900 underline underline-offset-2 dark:text-gray-100">
                        {TEAM_KIT_CONTACT_EMAIL}
                      </a>
                    )}
                    。
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-6 rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs leading-relaxed text-gray-600 dark:border-gray-800 dark:bg-gray-900/60 dark:text-gray-400">
              <p className="font-semibold text-gray-900 dark:text-gray-100">当前为什么不能直接付款？</p>
              <p className="mt-1.5">
                完整包尚未制作，本轮只做需求验证；按运营规则，真实收款需要单独的支付与上线批准。在此之前，任何“预购”都仅是非约束性意向登记，不产生付款义务。
              </p>
            </div>
          </div>

          <div className="self-start rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-950 sm:p-7">
            <h3 className="text-lg font-bold tracking-tight text-gray-900 dark:text-gray-50">OpenCode 团队安全落地包 · 意向登记</h3>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              以下所有字段仅用于本次需求验证。带 * 为必填；当前不收款。
            </p>
            <div className="mt-5">
              <TeamKitInterestForm />
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-gray-200 bg-gray-50 py-16 dark:border-gray-800 dark:bg-gray-900/50">
        <div className="mx-auto w-full max-w-4xl px-4">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
            常见问题
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-50">把可能的误解先说开</h2>
          <div className="mt-6 divide-y divide-gray-200 rounded-2xl border border-gray-200 bg-white dark:divide-gray-800 dark:border-gray-800 dark:bg-gray-950">
            {FAQS.map((item) => (
              <details key={item.q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-gray-900 dark:text-gray-100">
                  {item.q}
                  <span className="text-lg font-normal text-gray-400 transition-transform group-open:rotate-45" aria-hidden="true">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-gray-600 dark:text-gray-300">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Sources & privacy */}
      <section id="privacy" className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 py-14">
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900 dark:text-gray-50">
              <FileText className="h-4 w-4" aria-hidden="true" />
              官方事实来源（截至 2026-12-26）
            </h2>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed">
              {TEAM_KIT_OFFICIAL_SOURCES.map((source) => (
                <li key={source.href}>
                  <a
                    href={source.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-gray-900 underline underline-offset-2 dark:text-gray-100"
                  >
                    {source.label}
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
              官方产品与定价可能更新，本页不是对未来的承诺。我们不会使用 OpenCode 官方名义、Logo 或暗示合作/背书；页脚亦注明本站为非官方社区指南。
            </p>
            <p className="mt-2 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
              样例与官方文档不一致时，以官方最新文档和你团队的实测为准，并欢迎发邮件指出错误：{" "}
              <a href={`mailto:${TEAM_KIT_CONTACT_EMAIL}`} className="font-medium text-gray-900 underline underline-offset-2 dark:text-gray-100">
                {TEAM_KIT_CONTACT_EMAIL}
              </a>
              。
            </p>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-gray-50 p-5 dark:border-gray-800 dark:bg-gray-900/60">
            <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900 dark:text-gray-50">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              本页信息处理说明
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              提交登记即表示你同意我们为「团队安全落地包」的需求验证、访谈邀约与开售通知处理：工作邮箱（必填）、团队规模（必填）、角色（必填）、意向类型（必填）、团队/公司名称（选填）与最想解决的问题（选填），以及同意版本号{" "}
              <code className="rounded bg-gray-200 px-1 py-0.5 text-[11px] dark:bg-gray-800">{TEAM_KIT_CONSENT_VERSION}</code>。
            </p>
            <ul className="mt-3 space-y-1.5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              <li>• 存储于本项目 Cloudflare D1 登记表；不保存原始 IP、浏览器 UA 或支付信息。</li>
              <li>• 同一邮箱只保留首次有效登记；对该邮箱不作营销群发，不出售或共享给第三方。</li>
              <li>• 可随时通过上述邮箱要求更正或删除；我们会在核实后处理。</li>
              <li>• 更多通用说明见 <Link href="/privacy#team-kit-interest" className="font-medium text-gray-900 underline underline-offset-2 dark:text-gray-100">隐私政策</Link>。</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
