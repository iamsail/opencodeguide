import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, CircleAlert, CircleDollarSign, ShieldCheck, UserRoundCheck } from "lucide-react";

import { SampleShell } from "@/components/team-kit/sample-shell";
import {
  TEAM_KIT_OFFICIAL_SOURCES,
  TEAM_KIT_SAMPLE_PERMISSIONS_PATH,
} from "@/lib/team-kit";

const PAGE_PATH = "/zh/team-kit/samples/budget-policy-baseline";
const PDF_HREF = "/team-kit/samples/team-kit-budget-policy-baseline.pdf";

export const metadata: Metadata = {
  title: "样例：OpenCode 团队预算与访问策略基线",
  description:
    "免费样例：5–30 人工程团队的 OpenCode Console 预算、模型、提供商、工具与集成策略清单，含 8 人团队示例、复核节奏与验收检查单。",
  alternates: { canonical: PAGE_PATH, languages: { "zh-CN": PAGE_PATH } },
  openGraph: {
    title: "样例：OpenCode 团队预算与访问策略基线",
    description:
      "一份可直接讨论的团队策略清单样例：预算分层、模型与提供商白名单、工具红线、MCP/技能准入和月度复核，附官方来源与边界。",
    url: PAGE_PATH,
    type: "article",
    locale: "zh_CN",
  },
};

const BUDGET_ROWS = [
  ["整个工作区", "所有成员 + 服务账号的合计支出", "$600 / 月", "组织级总闸；任何个人或小组额度都不能突破它。"],
  ["工程组成员（8 人）", "每位成员各自额度", "$60 / 人 / 月", "新人加入并打上同一标签后自动纳入；按人独立计算。"],
  ["CI 审查服务账号", "该服务账号的全部密钥", "$25 / 月", "不与创始人的个人额度混用；轮换密钥不改变额度。"],
  ["高成本模型", "仅技术负责人可用", "纳入其个人额度", "不额外发一张无上限的卡；模型白名单与个人预算同时生效。"],
] as const;

const CONTROL_ROWS = [
  [
    "预算 Budget",
    "工作区 $600；工程组每人 $60；CI 服务账号 $25。默认统计全部支出（含托管联网搜索）。",
    "官方 Console 在每次请求开始时校验；达到额度后新请求被拒绝，已开始的请求可能让期末略有超出。",
  ],
  [
    "模型 Models",
    "默认成员只用已批准清单；高价模型仅技术负责人可用；CI 只用低成本评审模型。",
    "按名称或按价格/供应商动态筛选；只可收窄，不能启用工作区原本未开放的模型。",
  ],
  [
    "提供商 Providers",
    "仅允许工作区接入的官方提供商；确需本地模型时单独评审后放行 Ollama；不允许成员私接外部提供商。",
    "该规则约束连接工作区时的 OpenCode；成员在工作区外使用自己的个人 API Key 不在这条规则内。",
  ],
  [
    "工具 Tools",
    "阻断 rm -rf *、git push *、sudo * 等高风险整条命令，以及 .env 系列文件；其余写操作仍按 permissions 询问。",
    "按整条命令或文件路径匹配；不同 OpenCode v2 小版本的支持范围可能不同，上线前在测试仓验证。",
  ],
  [
    "集成 Integrations",
    "工程组：GitHub、Linear、托管联网搜索；CI：只读 GitHub。其余 MCP、插件、Skills 默认不允许，按需申请。",
    "策略里放行不会自动安装；阻断插件后其 hooks 也会停用。托管搜索与 Console MCP 由工作区校验，其他 MCP 由支持该规则的 OpenCode v2 客户端执行。",
  ],
] as const;

const CHECKLIST = [
  "在 Console 的 Preview 中确认：受 Tools / Integrations 规则约束的成员，实际使用支持这些规则的 OpenCode v2 版本。",
  "用低额度测试组跑一次：成员只看到被允许的模型；达到测试上限后的新请求被拒绝；月结前不得把“被拒绝”当成异常故障。",
  "在非生产仓验证 4 条红线：rm -rf、git push、读取或编辑 .env、连接未批准的 MCP。记录实际拒绝文案与截图。",
  "检查自带个人 Key 的成员：提醒其 Console 预算不会自动覆盖工作区外的个人计费；需要统一治理时改用工作区托管接入。",
  "新成员入职第一周只开默认清单；任何加白需有负责人、到期日与适用范围，不直接给全局 admin。",
  "每月复盘一次超限、被拒请求、异常高消费与例外到期；把变更同步到变更记录，并在下个版本复核官方文档。",
] as const;

export default function BudgetPolicyBaselineSamplePage() {
  return (
    <SampleShell
      title="样例｜5–30 人团队 OpenCode 预算与访问策略基线"
      subtitle="这份样例只做一件事：把「谁能花多少钱、能用什么模型与集成、哪些动作必须拦住、每多久复核一次」写成一页团队可以拍板、管理员可以执行、新成员能看懂的清单。它是官方能力的落地编排，不是官方功能的替代品。"
      pdfHref={PDF_HREF}
    >
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="team-kit-print-card rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-950">
          <CircleDollarSign className="h-5 w-5 text-gray-900 dark:text-gray-100" aria-hidden="true" />
          <h2 className="mt-3 text-sm font-bold text-gray-900 dark:text-gray-50">先承认官方已经有的</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
            OpenCode Console 已提供工作区、成员与分组预算、模型/提供商白名单、工具规则和集成规则；开源版也有自己的{" "}
            <code className="rounded bg-gray-100 px-1.5 py-0.5 text-xs dark:bg-gray-800">permissions</code> 与{" "}
            <code className="rounded bg-gray-100 px-1.5 py-0.5 text-xs dark:bg-gray-800">policies</code>。本包不把这些能力包装成独家功能。
          </p>
        </div>
        <div className="team-kit-print-card rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-950">
          <UserRoundCheck className="h-5 w-5 text-gray-900 dark:text-gray-100" aria-hidden="true" />
          <h2 className="mt-3 text-sm font-bold text-gray-900 dark:text-gray-50">样例假设</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
            8 人工程团队 + 1 个 CI 服务账号；已创建 Console 工作区；成员通过工作区使用 OpenCode v2；团队愿意按「试点 → 基线 → 月度复核」推进。
          </p>
        </div>
        <div className="team-kit-print-card rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-950">
          <ShieldCheck className="h-5 w-5 text-gray-900 dark:text-gray-100" aria-hidden="true" />
          <h2 className="mt-3 text-sm font-bold text-gray-900 dark:text-gray-50">这不是什么</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
            不是完整的内控审计意见，也不是沙箱。策略无法替代系统权限、最小凭证、代码审查与备份；实际字段与限制以官方文档和你团队的演练结果为准。
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-950">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
          01 · 责任与边界
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-50">谁对什么负责</h2>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:text-gray-400">
                <th className="py-2.5 pr-4 font-semibold">角色</th>
                <th className="py-2.5 pr-4 font-semibold">职责</th>
                <th className="py-2.5 font-semibold">不承担 / 需升级</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700 dark:divide-gray-800 dark:text-gray-300">
              <tr>
                <td className="py-3 pr-4 font-semibold text-gray-900 dark:text-gray-100">工程负责人（Owner）</td>
                <td className="py-3 pr-4">批准预算上限、模型分级与集成准入；每月看一次超限和例外。</td>
                <td className="py-3">不直接用全局 admin 处理日常请求，避免权限长期泛化。</td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-semibold text-gray-900 dark:text-gray-100">Console 管理员（Admin）</td>
                <td className="py-3 pr-4">维护成员、标签、服务账号、规则与变更记录；准备预览与回滚。</td>
                <td className="py-3">不为绕过策略给个人加白；重大变更回到 Owner 审批。</td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-semibold text-gray-900 dark:text-gray-100">Tech Lead</td>
                <td className="py-3 pr-4">批准高价模型用于具体任务；组织红队演练与结果验收。</td>
                <td className="py-3">不共享自己的账号或 API Key 给其他成员。</td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-semibold text-gray-900 dark:text-gray-100">每位成员</td>
                <td className="py-3 pr-4">只连接已批准集成；把可疑命令当作待确认请求，不反复点击“总是允许”。</td>
                <td className="py-3">不对管理员策略作本地覆盖，不把密钥粘进对话或仓库。</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-950">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
          02 · Console 策略清单
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-50">五类规则，各管一层</h2>
        <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
          下表是「控制目标 → 建议起点 → 执行位置」的写法。具体金额、模型名称与命令模式必须按团队现状调整；示例金额不是官方建议，也不保证适配你的风险偏好。
        </p>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:text-gray-400">
                <th className="w-36 py-2.5 pr-4 font-semibold">规则</th>
                <th className="py-2.5 pr-4 font-semibold">团队基线（示例）</th>
                <th className="py-2.5 font-semibold">实际在哪里生效 / 注意</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 align-top text-gray-700 dark:divide-gray-800 dark:text-gray-300">
              {CONTROL_ROWS.map(([name, rule, enforcement]) => (
                <tr key={name}>
                  <td className="py-3 pr-4 font-semibold text-gray-900 dark:text-gray-100">{name}</td>
                  <td className="py-3 pr-4 leading-relaxed">{rule}</td>
                  <td className="py-3 leading-relaxed text-gray-600 dark:text-gray-400">{enforcement}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-5 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            <strong>版本门槛：</strong>官方 Changelog 说明，模型与预算规则由工作区在所有请求上执行；提供商、工具与集成规则需要连接工作区且支持这些规则的新版本 OpenCode 2。Console 的 Preview 会提示有多少成员在使用可执行规则的版本——没有这个确认，“我已经配了策略”可能只是控制台里的文字。
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-950">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
          03 · 8 人团队算例
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-50">预算怎么分，才有总闸和余地</h2>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:text-gray-400">
                <th className="py-2.5 pr-4 font-semibold">层级</th>
                <th className="py-2.5 pr-4 font-semibold">覆盖范围</th>
                <th className="py-2.5 pr-4 font-semibold">示例额度</th>
                <th className="py-2.5 font-semibold">设计意图</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 align-top text-gray-700 dark:divide-gray-800 dark:text-gray-300">
              {BUDGET_ROWS.map(([level, scope, amount, intent]) => (
                <tr key={level}>
                  <td className="py-3 pr-4 font-semibold text-gray-900 dark:text-gray-100">{level}</td>
                  <td className="py-3 pr-4">{scope}</td>
                  <td className="whitespace-nowrap py-3 pr-4 font-mono text-[13px] font-semibold text-gray-900 dark:text-gray-100">{amount}</td>
                  <td className="py-3 text-gray-600 dark:text-gray-400">{intent}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
          成员理论额度合计 8 × $60 = $480，加 CI 的 $25 为 $505，距离工作区总闸 $600 还有约 $95 的缓冲。缓冲不是“额外福利”，而是给新人、临时项目与价格波动的余量；如果连续两个月打满个人额度，应先复盘任务与模型选择，而不是直接抬总额度。
        </p>
        <p className="mt-2 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
          重要口径：以上仅覆盖走 Console 工作区的支出。成员用自己账号、自己 API Key 在 Console 之外产生的费用由对应提供商向个人计费，不在这些额度内。官方 Billing 文档也说明 Console 本身不收席位费，按实际推理用量或 Go 订阅计费——因此预算表必须和“实际从哪里走量”一起看。
        </p>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-950">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
          04 · 双重护栏
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-50">Console 管组织，仓库配置管细粒度动作</h2>
        <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
          Console 的策略适合作为组织级上限；项目或用户目录里的 OpenCode v2 配置，则适合把“哪些命令必须问、哪些文件绝不能改”表达得更细。两者可以叠加，但不能互相替代。
        </p>
        <pre className="mt-4 overflow-x-auto rounded-xl bg-gray-950 p-4 text-xs leading-relaxed text-gray-100">
          <code>{`{
  "$schema": "https://opencode.ai/config.json",
  "policies": [
    { "action": "tool.use", "resource": "shell:git push *", "effect": "deny" },
    { "action": "tool.use", "resource": "shell:rm -rf *", "effect": "deny" },
    { "action": "tool.use", "resource": "edit:*.env", "effect": "deny" },
    { "action": "tool.use", "resource": "edit:*.env.*", "effect": "deny" }
  ]
}`}</code>
        </pre>
        <p className="mt-3 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
          节选：只演示仓库侧的硬拒绝写法，完整版本还包含读/写/外目录/MCP 边界与验证用例，见{" "}
          <Link href={TEAM_KIT_SAMPLE_PERMISSIONS_PATH} className="font-medium text-gray-900 underline underline-offset-2 dark:text-gray-100">
            样例二《权限拒绝基线与试点验收单》
          </Link>
          。
        </p>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-950">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
          05 · 复核节奏与放行检查
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-50">策略不是写完就结束</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {[
            ["每周（轻量）", "管理员看新增成员、服务账号与高消费请求；处理即将到期的例外。"],
            ["每月（正式）", "Owner + 管理员复盘：超限次数、被拒的高风险动作、模型结构变化、下月预算与白名单调整。"],
            ["每季度（演练）", "在非生产仓抽测 2 个拒绝场景；复核官方 Changelog 与 OpenCode 版本；更新本基线与新人培训材料。"],
          ].map(([title, text]) => (
            <div key={title} className="team-kit-print-card rounded-xl border border-gray-200 p-4 dark:border-gray-800">
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">{text}</p>
            </div>
          ))}
        </div>
        <ul className="mt-5 space-y-2.5">
          {CHECKLIST.map((item) => (
            <li key={item} className="flex items-start gap-2.5 text-sm leading-relaxed text-gray-700 dark:text-gray-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gray-900 dark:text-gray-100" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-gray-50 p-6 dark:border-gray-800 dark:bg-gray-900/50">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
          06 · 事实来源
        </p>
        <h2 className="mt-2 text-lg font-bold tracking-tight text-gray-900 dark:text-gray-50">截至 2026-12-26 核对过的官方页面</h2>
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
        <p className="mt-4 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
          草拟时官方页面可公开访问（HTTP 200）；正式版交付前会重新核对字段、支持版本与条款。提示：OpenCode v1 与 v2 的配置字段不同，例如 v2 使用{" "}
          <code className="rounded bg-gray-200 px-1 py-0.5 dark:bg-gray-800">permissions</code>、{" "}
          <code className="rounded bg-gray-200 px-1 py-0.5 dark:bg-gray-800">shell</code> 与{" "}
          <code className="rounded bg-gray-200 px-1 py-0.5 dark:bg-gray-800">subagent</code>；把 v1 片段直接贴进 v2 会失效或误导。
        </p>
      </section>
    </SampleShell>
  );
}
