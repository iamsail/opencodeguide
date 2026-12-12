import Link from "next/link";
import { ArrowRight, BookOpen, GraduationCap, Terminal } from "lucide-react";

import { formatUSD, getBundle, getTrackCourses } from "@/lib/courses";
import { CourseCard } from "@/components/courses/course-card";

const COURSE_ORDER = [
  "ai-coding-workflow",
  "indie-saas-launch",
  "global-site-seo",
  "cross-border-store",
];

export const metadata = {
  title: {
    absolute: "OpenCode 中文指南：教程、文档与实战课程",
  },
  description:
    "OpenCode 中文入口：2026 v2 教程、中文文档与实战课程。从安装、连接模型到 AGENTS.md、MCP 和真实项目交付，一条路径走完。",
  alternates: {
    canonical: "/zh",
  },
  openGraph: {
    title: "OpenCode 中文指南：教程、文档与实战课程",
    description:
      "从安装 v2 CLI、连接模型到第一个任务，再到规则、MCP 与真实项目交付。教程、文档与课程的中文入口。",
    url: "/zh",
    type: "website",
    locale: "zh_CN",
  },
};

export default function ChineseHome() {
  const courses = [...getTrackCourses()].sort(
    (a, b) => COURSE_ORDER.indexOf(a.slug) - COURSE_ORDER.indexOf(b.slug),
  );
  const bundle = getBundle();

  return (
    <div className="flex flex-col">
      <section className="mx-auto flex w-full max-w-4xl flex-col items-center px-4 py-20 text-center lg:py-28">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-gray-500 dark:text-gray-400">
          非官方中文社区指南
        </p>
        <h1 className="mt-4 max-w-3xl text-4xl font-bold tracking-tighter text-gray-900 sm:text-5xl md:text-6xl dark:text-gray-50">
          OpenCode 中文指南：从安装到让它交付真实任务
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-gray-600 dark:text-gray-300">
          OpenCode 在你的机器上读代码、跑命令；模型可以接 Anthropic、OpenAI、DeepSeek
          或本地 Ollama。真正决定它好不好用的，不是装没装，而是规则、权限和工作流有没有配对。
        </p>
        <div className="mt-9 flex w-full max-w-2xl flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/zh/opencode-shi-yong"
            className="inline-flex items-center justify-center rounded-md bg-gray-900 px-7 py-3 text-sm font-semibold text-white transition-colors hover:bg-gray-700 dark:bg-gray-50 dark:text-gray-900 dark:hover:bg-gray-200"
          >
            读 OpenCode 教程（2026）
            <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/zh/docs"
            className="inline-flex items-center justify-center rounded-md border border-gray-300 px-7 py-3 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:text-gray-100 dark:hover:bg-gray-900"
          >
            查中文文档
          </Link>
          <Link
            href="/zh/courses"
            className="inline-flex items-center justify-center rounded-md border border-gray-300 px-7 py-3 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:text-gray-100 dark:hover:bg-gray-900"
          >
            看实战课程
          </Link>
        </div>
      </section>

      <section className="border-y border-gray-100 bg-gray-50 py-16 dark:border-gray-800 dark:bg-gray-900">
        <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 md:grid-cols-3">
          <Link
            href="/zh/opencode-shi-yong"
            className="group rounded-2xl border border-gray-200 bg-white p-7 transition-colors hover:border-gray-300 dark:border-gray-800 dark:bg-gray-950 dark:hover:border-gray-700"
          >
            <Terminal className="h-6 w-6 text-gray-900 dark:text-gray-100" aria-hidden="true" />
            <h2 className="mt-4 text-lg font-bold text-gray-900 dark:text-gray-50">
              1. 先跑起来
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              安装 v2 CLI、连接模型、跑通第一个只读会话。5 分钟快速路径和常见报错都在这篇教程里。
            </p>
            <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-gray-900 group-hover:underline dark:text-gray-100">
              OpenCode 教程
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>

          <Link
            href="/zh/docs"
            className="group rounded-2xl border border-gray-200 bg-white p-7 transition-colors hover:border-gray-300 dark:border-gray-800 dark:bg-gray-950 dark:hover:border-gray-700"
          >
            <BookOpen className="h-6 w-6 text-gray-900 dark:text-gray-100" aria-hidden="true" />
            <h2 className="mt-4 text-lg font-bold text-gray-900 dark:text-gray-50">
              2. 查字段和排错
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              CLI、配置、权限、MCP、插件与故障排除。教程讲一条路径，文档负责每个字段的准确定义。
            </p>
            <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-gray-900 group-hover:underline dark:text-gray-100">
              中文文档中心
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>

          <Link
            href="/zh/courses/ai-coding-workflow"
            className="group rounded-2xl border border-gray-200 bg-white p-7 transition-colors hover:border-gray-300 dark:border-gray-800 dark:bg-gray-950 dark:hover:border-gray-700"
          >
            <GraduationCap className="h-6 w-6 text-gray-900 dark:text-gray-100" aria-hidden="true" />
            <h2 className="mt-4 text-lg font-bold text-gray-900 dark:text-gray-50">
              3. 系统学习
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              把安装、规则、子智能体、MCP 和真实项目串成一条可跟做的工作流。前 2 节免费试听。
            </p>
            <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-gray-900 group-hover:underline dark:text-gray-100">
              AI 编程实战课
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-20">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-gray-500 dark:text-gray-400">
              Courses
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-50">
              从写代码到收款，四门实战课
            </h2>
          </div>
          <Link
            href="/zh/courses"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-900 hover:underline dark:text-gray-100"
          >
            全部课程
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {courses.map((course) => (
            <CourseCard key={course.slug} course={course} locale="zh" />
          ))}
        </div>

        {bundle && (
          <Link
            href="/zh/courses/all-access"
            className="group mt-5 flex flex-col gap-4 rounded-2xl bg-slate-900 p-6 text-white transition-shadow hover:shadow-xl md:flex-row md:items-center md:justify-between"
          >
            <div>
              <div className="text-base font-bold">{bundle.locales.zh.title}</div>
              <p className="mt-1 max-w-xl text-sm text-white/70">{bundle.locales.zh.tagline}</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="text-xl font-bold">{formatUSD(bundle.plans[0].priceUSD)}</div>
                {bundle.plans[0].compareAtUSD && (
                  <div className="text-xs text-white/50 line-through">
                    {formatUSD(bundle.plans[0].compareAtUSD)}
                  </div>
                )}
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-gray-900">
                查看
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </Link>
        )}
      </section>
    </div>
  );
}
