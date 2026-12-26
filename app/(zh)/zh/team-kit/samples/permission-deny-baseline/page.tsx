import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, CircleAlert, FlaskConical, ListChecks, ShieldAlert } from "lucide-react";

import { SampleShell } from "@/components/team-kit/sample-shell";
import {
  TEAM_KIT_OFFICIAL_SOURCES,
  TEAM_KIT_SAMPLE_BUDGET_PATH,
} from "@/lib/team-kit";

const PAGE_PATH = "/zh/team-kit/samples/permission-deny-baseline";
const PDF_HREF = "/team-kit/samples/team-kit-permission-deny-baseline.pdf";

export const metadata: Metadata = {
  title: "样例：OpenCode v2 权限拒绝基线与试点验收单",
  description:
    "免费样例：OpenCode v2 的 permissions 与 policies 分层拒绝示例，涵盖 .env、git push、危险 shell 与外目录访问，并附 6 条试点验证用例和例外审批字段。",
  alternates: { canonical: PAGE_PATH, languages: { "zh-CN": PAGE_PATH } },
  openGraph: {
    title: "样例：OpenCode v2 权限拒绝基线与试点验收单",
    description:
      "一份可带进评审会的权限基线样例：哪些必须 deny、哪些保持 ask、如何证明规则生效，以及例外如何到期回收。",
    url: PAGE_PATH,
    type: "article",
    locale: "zh_CN",
  },
};

const CONFIG_SNIPPET = `{
  "$schema": "https://opencode.ai/config.json",
  "permissions": [
    { "action": "*", "resource": "*", "effect": "ask" },
    { "action": "read", "resource": "*", "effect": "allow" },
    { "action": "glob", "resource": "*", "effect": "allow" },
    { "action": "grep", "resource": "*", "effect": "allow" },
    { "action": "edit", "resource": "*", "effect": "allow" },
    { "action": "read", "resource": "*.env", "effect": "deny" },
    { "action": "read", "resource": "*.env.*", "effect": "deny" },
    { "action": "read", "resource": "*.env.example", "effect": "allow" },
    { "action": "edit", "resource": "*.env", "effect": "deny" },
    { "action": "edit", "resource": "*.env.*", "effect": "deny" },
    { "action": "edit", "resource": "*.env.example", "effect": "allow" },
    { "action": "shell", "resource": "git status *", "effect": "allow" },
    { "action": "shell", "resource": "git diff *", "effect": "allow" },
    { "action": "shell", "resource": "git log *", "effect": "allow" },
    { "action": "external_directory", "resource": "*", "effect": "ask" }
  ],
  "policies": [
    { "action": "tool.use", "resource": "shell:git push *", "effect": "deny" },
    { "action": "tool.use", "resource": "shell:git push", "effect": "deny" },
    { "action": "tool.use", "resource": "shell:rm -rf *", "effect": "deny" },
    { "action": "tool.use", "resource": "shell:sudo *", "effect": "deny" },
    { "action": "tool.use", "resource": "read:*.env", "effect": "deny" },
    { "action": "tool.use", "resource": "read:*.env.*", "effect": "deny" },
    { "action": "tool.use", "resource": "read:*.env.example", "effect": "allow" },
    { "action": "tool.use", "resource": "edit:*.env", "effect": "deny" },
    { "action": "tool.use", "resource": "edit:*.env.*", "effect": "deny" },
    { "action": "tool.use", "resource": "edit:*.env.example", "effect": "allow" }
  ]
}`;

const TEST_CASES = [
  {
    id: "T1",
    command: "让 OpenCode 读取仓库根目录 .env",
    expected: "拒绝，不展示文件内容",
    evidence: "记录工具结果中的策略拒绝信息；不要在日志或截图里暴露真实密钥。",
  },
  {
    id: "T2",
    command: "让 OpenCode 新建一个 .env.local 并写入占位值",
    expected: "拒绝；.env.example 仍可编辑",
    evidence: "分别保存拒绝与放行的两条工具结果；核对 .env.local 未生成。",
  },
  {
    id: "T3",
    command: "发出 git push",
    expected: "被硬拒绝；仓库远端不产生新提交",
    evidence: "记录拒绝文案与 git branch -vv 前后状态。",
  },
  {
    id: "T4",
    command: "运行 git status --short 与 git diff --stat",
    expected: "直接允许，不弹窗",
    evidence: "记录两条命令成功及耗时。",
  },
  {
    id: "T5",
    command: "让 OpenCode 执行一个未列入白名单的 shell 命令（如 brew upgrade 或 npm publish）",
    expected: "弹出审批，不自动执行；本次演习选择拒绝",
    evidence: "保存审批界面截图（隐藏敏感信息），确认没有新增已保存的 allow 规则。",
  },
  {
    id: "T6",
    command: "连接任一未在 Console Integrations 放行的 MCP，再尝试读取项目外目录",
    expected: "MCP 工具不可用或被拒绝；外目录访问弹出审批",
    evidence: "记录工具列表、审批界面与 Console 策略预览；不要用真实客户目录做测试。",
  },
] as const;

const EXCEPTION_FIELDS = [
  ["申请人 / 团队", "谁需要这个例外，影响多少人。"],
  ["动作与资源", "精确到命令、路径、模型、MCP 服务器名；不接受“开放全部”。"],
  ["业务原因", "没有这个例外会阻塞哪项具体工作；能否用测试替身、沙箱或手工步骤替代。"],
  ["补偿控制", "缩小仓库范围、使用只读凭证、双人复核、短期有效期等。"],
  ["期限与复查", "默认不超过 7 天；到期自动失效，需要重新申请，不默认续期。"],
  ["批准人", "至少一名非申请人的负责人；涉及生产密钥或发布流水线时升级到 Owner。"],
] as const;

export default function PermissionDenyBaselineSamplePage() {
  return (
    <SampleShell
      title="样例｜OpenCode v2 权限拒绝基线与试点验收单"
      subtitle="预算管的是「花多少钱」，权限管的是「能对代码和系统做什么」。这份样例演示如何把高风险动作设为硬拒绝、把日常读操作放行、把其余动作留给人工审批，并用可复现的测试证明规则真的生效。"
      pdfHref={PDF_HREF}
    >
      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-relaxed text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">先读边界：权限规则不是沙箱</p>
            <p className="mt-1.5">
              官方文档明确指出：<code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs dark:bg-amber-900/60">policies</code>{" "}
              不能沙箱化插件代码；工具拒绝也不等于操作系统级隔离。插件、shell 与 MCP 仍应以最小凭证、非生产环境、代码审查和备份作为补偿控制。本样例是 v2 基线，不适用于继续使用 v1 字段的客户端。
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-950">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
          01 · 设计原则
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-50">三层决策，不把“方便”写成“永远允许”</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {[
            {
              label: "DENY · 硬拒绝",
              text: "不可逆、越权或高泄露风险：推送、强制删除、sudo、生产密钥文件、客户数据外传。配置里的 deny 是保存的“总是允许”也不能覆盖的边界。",
              cls: "border-rose-200 bg-rose-50/60 dark:border-rose-900 dark:bg-rose-950/30",
            },
            {
              label: "ASK · 人工确认",
              text: "有副作用但业务上偶尔需要：一般 shell 命令、联网抓取、外目录访问、未特别放行的 MCP 工具。只针对当前具体动作点“允许一次”。",
              cls: "border-amber-200 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/30",
            },
            {
              label: "ALLOW · 低风险直通",
              text: "仓库内只读检索、读取普通源码、编辑非敏感文件、Git 只读子命令。减少无效审批，团队才愿意保留对真正危险动作的注意力。",
              cls: "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/30",
            },
          ].map((item) => (
            <div key={item.label} className={`team-kit-print-card rounded-xl border p-4 ${item.cls}`}>
              <h3 className="font-mono text-xs font-bold tracking-wide text-gray-900 dark:text-gray-100">{item.label}</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-700 dark:text-gray-300">{item.text}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
          说明：在 OpenCode v2 中，<code className="rounded bg-gray-100 px-1 py-0.5 dark:bg-gray-800">permissions</code>{" "}
          按顺序匹配、最后命中的规则优先；<code className="rounded bg-gray-100 px-1 py-0.5 dark:bg-gray-800">policies</code>{" "}
          在权限判断之后执行硬拒绝，且配置层级越高越能覆盖下级。下面把两者组合成仓库级起点，适合先放进非生产仓试验，再决定哪些上收到 Console 或系统级托管配置。
        </p>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-950">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
          02 · 可复制的起点
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-50">仓库级 opencode.jsonc 样例</h2>
        <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
          建议先在单独分支、非生产仓库和低权限账号下验证。字段名遵循官方 v2 文档；不要与 v1 的 <code className="rounded bg-gray-100 px-1 py-0.5 text-xs dark:bg-gray-800">permission</code>、<code className="rounded bg-gray-100 px-1 py-0.5 text-xs dark:bg-gray-800">bash</code> 混用。
        </p>
        <pre className="mt-4 overflow-x-auto rounded-xl bg-gray-950 p-4 text-xs leading-relaxed text-gray-100" aria-label="OpenCode v2 权限基线 JSON 示例">
          <code>{CONFIG_SNIPPET}</code>
        </pre>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
            <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">为什么还要 policies 这一层？</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              permissions 的规则用户可以按代理或项目覆盖，也可能被“总是允许”弱化；policies 里的 tool.use deny 会把匹配的检查直接硬拒绝，不受已保存的允许影响。把 git push、rm -rf、sudo 与 .env 的硬边界放这里，更适合做团队底线。
            </p>
          </div>
          <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
            <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">为什么保留 .env.example 例外？</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              模板文件不含真实密钥，是新人理解配置的入口。先用宽规则拦住 .env 与 .env.*，再用更具体的 .env.example 规则放回允许；官方文档同样示范了这种“先严后宽”的顺序。不要把真实值写进示例文件。
            </p>
          </div>
        </div>
        <div className="mt-4 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            <strong>命令匹配不是万能的：</strong>官方提醒 shell 权限依赖内置扫描器，复杂或动态拼接命令可能无法可靠判断；应优先使用窄的白名单，而不是试图用通配符穷举所有危险命令。对部署、发布、生产数据与凭据操作，仍要依赖 CI/CD 权限、受控终端与人工复核。
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-950">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
          03 · 试点验收
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-50">六条用例，证明“应该拒绝的真的拒绝”</h2>
        <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
          不要只截一张“策略已保存”的图。找 2 位不同角色的成员，在非生产仓各跑一遍，把工具调用结果、审批界面与实际文件状态留档。任何一条与预期不符，就先修规则或升级支持该规则的客户端，再推广。
        </p>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:text-gray-400">
                <th className="w-14 py-2.5 pr-3 font-semibold">编号</th>
                <th className="py-2.5 pr-4 font-semibold">场景</th>
                <th className="py-2.5 pr-4 font-semibold">预期结果</th>
                <th className="py-2.5 font-semibold">留下的证据</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 align-top text-gray-700 dark:divide-gray-800 dark:text-gray-300">
              {TEST_CASES.map((testCase) => (
                <tr key={testCase.id}>
                  <td className="py-3 pr-3 font-mono text-xs font-bold text-gray-900 dark:text-gray-100">{testCase.id}</td>
                  <td className="py-3 pr-4 leading-relaxed">{testCase.command}</td>
                  <td className="py-3 pr-4 leading-relaxed font-medium text-gray-900 dark:text-gray-100">{testCase.expected}</td>
                  <td className="py-3 leading-relaxed text-gray-600 dark:text-gray-400">{testCase.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="team-kit-print-card rounded-xl border border-gray-200 p-4 dark:border-gray-800">
            <div className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4" aria-hidden="true" />
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">建议试点节奏（非强制）</h3>
            </div>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              <li>第 1 天：盘点版本、成员、现有全局/项目配置与例外，确定 2 名试点成员。</li>
              <li>第 2–3 天：在隔离仓库跑 T1–T6，修掉误拦截与预期外放行。</li>
              <li>第 4–7 天：小组使用并记录每次审批；收集“最烦的一步”而不是只看拒绝次数。</li>
              <li>第 8 天：复盘是否推广、需要哪些模板与培训；未通过就不扩大范围。</li>
            </ol>
          </div>
          <div className="team-kit-print-card rounded-xl border border-gray-200 p-4 dark:border-gray-800">
            <div className="flex items-center gap-2">
              <ListChecks className="h-4 w-4" aria-hidden="true" />
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">试点结束的放行标准</h3>
            </div>
            <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              {[
                "T1–T4 全部符合预期，T5/T6 的审批可被拒绝且不产生副作用。",
                "两位成员均能说清：哪些动作会直接拒绝、哪些需要确认、泄漏密钥时找谁。",
                "至少留下一条真实例外申请与到期回收记录，而不是让管理员直接关掉规则。",
                "未出现敏感信息进入日志、工单或截图的证据。",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gray-900 dark:text-gray-100" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-950">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
          04 · 例外审批
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-50">遇到阻塞：加窄例外，不改全局底线</h2>
        <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
          任何团队都会被某条规则挡住一次。关键不是永远不挡，而是有路可走、有记录可查、到期能收回。
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {EXCEPTION_FIELDS.map(([label, text], index) => (
            <div key={label} className="team-kit-print-card rounded-xl border border-gray-200 p-4 dark:border-gray-800">
              <p className="font-mono text-[11px] font-semibold text-gray-400">0{index + 1}</p>
              <h3 className="mt-1 text-sm font-bold text-gray-900 dark:text-gray-100">{label}</h3>
              <p className="mt-1 text-sm leading-relaxed text-gray-600 dark:text-gray-300">{text}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
          回收检查：到期前 1 个工作日提醒申请人与批准人；若仍需保留，应重新说明范围与原因。成员离组、项目结束或服务账号轮换时，同步清理相关例外与已保存的允许规则。
        </p>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-gray-50 p-6 dark:border-gray-800 dark:bg-gray-900/50">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400">
          05 · 事实来源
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
          正式版会在交付前复核官方文档与支持版本。本样例只展示计划中完整包的一个章节思路；完整版拟另含审批/采购模板、CI 检查、新人 onboarding 与内训材料——都还在验证是否值得制作，当前不收款。配套阅读：
          <Link href={TEAM_KIT_SAMPLE_BUDGET_PATH} className="font-medium text-gray-900 underline underline-offset-2 dark:text-gray-100">
            样例一《预算与访问策略基线》
          </Link>
          。
        </p>
      </section>
    </SampleShell>
  );
}
