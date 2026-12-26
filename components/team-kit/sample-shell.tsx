import Link from "next/link";
import { ArrowLeft, Download, ShieldAlert } from "lucide-react";

import {
  TEAM_KIT_CONTACT_EMAIL,
  TEAM_KIT_PATH,
  TEAM_KIT_PRICE_EARLY_BIRD_CNY,
} from "@/lib/team-kit";

interface SampleShellProps {
  title: string;
  subtitle: string;
  pdfHref: string;
  children: React.ReactNode;
}

export function SampleShell({ title, subtitle, pdfHref, children }: SampleShellProps) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:py-14">
      <style>{`
        @media print {
          header, footer, .team-kit-no-print { display: none !important; }
          .team-kit-print-root > header, .team-kit-print-root > footer { display: block !important; }
          body { background: #fff !important; color: #111827 !important; }
          .team-kit-print-root { max-width: none !important; padding: 0 !important; }
          .team-kit-print-card { break-inside: avoid; box-shadow: none !important; }
          .team-kit-print-page-break { break-before: page; }
          pre { white-space: pre-wrap !important; word-break: break-word !important; }
        }
      `}</style>

      <div className="team-kit-no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`${TEAM_KIT_PATH}/#samples`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          返回团队安全落地包
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href={pdfHref}
            download
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:hover:bg-gray-900"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            下载样例 PDF
          </a>
          <Link
            href={`${TEAM_KIT_PATH}/#interest`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gray-900 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-gray-700 dark:bg-gray-50 dark:text-gray-900 dark:hover:bg-gray-200"
          >
            登记意向（不付款）
          </Link>
        </div>
      </div>

      <div className="team-kit-print-root">
        <header className="border-b border-gray-200 pb-6 dark:border-gray-800">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-gray-300 bg-gray-50 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
              免费样例 · 非完整版
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <ShieldAlert className="h-3 w-3" aria-hidden="true" />
              水印样例 · 正式版以交付时的官方版本核对为准
            </span>
          </div>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-50 sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 max-w-3xl text-base leading-relaxed text-gray-600 dark:text-gray-300">{subtitle}</p>
          <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
            <div>
              <dt className="inline font-semibold text-gray-700 dark:text-gray-300">适用对象：</dt>
              <dd className="inline">5–30 人工程团队</dd>
            </div>
            <div>
              <dt className="inline font-semibold text-gray-700 dark:text-gray-300">官方事实核对日：</dt>
              <dd className="inline">2026-12-26</dd>
            </div>
            <div>
              <dt className="inline font-semibold text-gray-700 dark:text-gray-300">样例版本：</dt>
              <dd className="inline">v0.1</dd>
            </div>
          </dl>
        </header>

        <div className="mt-8 space-y-8">{children}</div>

        <footer className="mt-10 rounded-2xl border border-gray-200 bg-gray-50 p-5 text-xs leading-relaxed text-gray-600 dark:border-gray-800 dark:bg-gray-900/60 dark:text-gray-400">
          <p className="font-semibold text-gray-900 dark:text-gray-100">关于这份样例</p>
          <p className="mt-1.5">
            本页为 OpenCode Guide 独立制作的免费样例，不是 OpenCode 官方文档、产品或背书；OpenCode 与相关商标归其权利人所有。
            样例用于说明计划中团队安全落地包的结构与表达方式，不代表完整版已经交付。官方功能、字段、套餐与价格可能变化，采用前请复核官方文档并在非生产仓库演练。
          </p>
          <p className="mt-1.5">
            对完整包有需求或想反馈问题？请回到{" "}
            <Link href={TEAM_KIT_PATH} className="font-medium text-gray-900 underline underline-offset-2 dark:text-gray-100">
              团队安全落地包页面
            </Link>
            （早鸟意向价 ¥{TEAM_KIT_PRICE_EARLY_BIRD_CNY}/团队，当前不收款）或邮件联系{" "}
            <a href={`mailto:${TEAM_KIT_CONTACT_EMAIL}`} className="font-medium text-gray-900 underline underline-offset-2 dark:text-gray-100">
              {TEAM_KIT_CONTACT_EMAIL}
            </a>
            。
          </p>
        </footer>
      </div>
    </div>
  );
}
