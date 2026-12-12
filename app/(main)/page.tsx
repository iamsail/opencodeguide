import Link from "next/link";
import { ArrowRight, Terminal, Cpu, Zap } from "lucide-react";
import { formatUSD, getBundle, getTrackCourses } from "@/lib/courses";
import { CourseCard } from "@/components/courses/course-card";

const FEATURED = ["ai-coding-workflow", "indie-saas-launch", "global-site-seo"];

export default function Home() {
  const bundle = getBundle();
  const featured = getTrackCourses()
    .filter((course) => FEATURED.includes(course.slug))
    .sort((a, b) => FEATURED.indexOf(a.slug) - FEATURED.indexOf(b.slug));

  return (
    <div className="flex flex-col items-center">
      {/* Hero Section */}
      <section className="w-full py-24 lg:py-32 flex flex-col items-center text-center px-4 max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold tracking-tighter sm:text-6xl md:text-7xl lg:text-8xl text-gray-900 dark:text-gray-50 mb-6">
          Master your local <br className="hidden sm:inline" /> coding agent.
        </h1>
        <p className="max-w-[42rem] leading-normal text-gray-500 dark:text-gray-400 sm:text-xl sm:leading-8 mb-10">
          OpenCode is the open-source, local-orchestration alternative to cloud coding assistants.
          Run it in your terminal, bring your own model provider, and connect tools through <Link href="/en/mcp" className="underline hover:text-gray-900 dark:hover:text-gray-50">Model Context Protocol (MCP)</Link>.
        </p>
        <div className="flex w-full max-w-md flex-col gap-4 sm:w-auto sm:max-w-none sm:flex-row sm:justify-center">
          <Link
            href="/en/installation"
            className="inline-flex items-center justify-center rounded-md bg-gray-900 px-8 py-3 text-sm font-medium text-white transition-colors hover:bg-gray-700 dark:bg-gray-50 dark:text-gray-900 dark:hover:bg-gray-200"
          >
            Get Started
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
          <Link
            href="/en/courses"
            className="inline-flex items-center justify-center rounded-md border border-gray-300 px-8 py-3 text-sm font-medium text-gray-900 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:text-gray-100 dark:hover:bg-gray-900"
          >
            Browse courses
          </Link>
          <a
            href="https://ccapi.ai/register?aff=6dhz"
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="inline-flex items-center justify-center rounded-md border border-gray-300 bg-white px-8 py-3 text-sm font-medium text-gray-900 transition-colors hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:hover:bg-gray-800"
          >
            Get AI API Access
            <ArrowRight className="ml-2 h-4 w-4" />
          </a>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="w-full py-20 bg-gray-50 dark:bg-gray-900 border-t border-b border-gray-100 dark:border-gray-800">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="grid gap-8 md:grid-cols-3">
            <div className="bg-white dark:bg-gray-800 p-8 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm">
              <div className="h-10 w-10 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center mb-4">
                <Terminal className="h-5 w-5 text-gray-700 dark:text-gray-200" />
              </div>
              <h3 className="text-xl font-bold mb-2 text-gray-900 dark:text-gray-50">CLI First</h3>
              <p className="text-gray-500 dark:text-gray-400 leading-relaxed">
                Built for the terminal. No Electron bloat. Runs purely in your shell with full access to your local environment.
              </p>
            </div>
            <div className="bg-white dark:bg-gray-800 p-8 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm">
              <div className="h-10 w-10 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center mb-4">
                <Cpu className="h-5 w-5 text-gray-700 dark:text-gray-200" />
              </div>
              <h3 className="text-xl font-bold mb-2 text-gray-900 dark:text-gray-50">Local Models</h3>
              <p className="text-gray-500 dark:text-gray-400 leading-relaxed">
                 First-class support for Ollama. Run Llama 3 or DeepSeek Coder locally without sending code to the cloud.
              </p>
            </div>
            <Link href="/en/mcp" className="block bg-white dark:bg-gray-800 p-8 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm transition-shadow hover:shadow-md">
              <div className="h-10 w-10 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center mb-4">
                <Zap className="h-5 w-5 text-gray-700 dark:text-gray-200" />
              </div>
              <h3 className="text-xl font-bold mb-2 text-gray-900 dark:text-gray-50">MCP Ready</h3>
              <p className="text-gray-500 dark:text-gray-400 leading-relaxed">
                Full implementation of the Model Context Protocol. Connect databases, APIs, and custom tools easily.
              </p>
            </Link>
          </div>
        </div>
      </section>

       {/* Comparison Section (Feature Level) */}
      <section className="w-full py-24 px-4 container max-w-5xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold tracking-tight mb-4 text-gray-900 dark:text-gray-50">Why OpenCode?</h2>
          <p className="text-gray-500 dark:text-gray-400 max-w-2xl mx-auto">
            Designed for local-first workflows, offering a different approach compared to hosted assistants like Claude Code.
          </p>
        </div>
        
        <div className="border border-gray-200 dark:border-gray-800 rounded-lg overflow-hidden">
          <div className="grid grid-cols-3 bg-gray-50 dark:bg-gray-800 p-4 font-medium text-sm text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-gray-800">
            <div>Feature</div>
            <div>OpenCode</div>
            <div>Claude Code</div>
          </div>
          <div className="divide-y divide-gray-200 dark:divide-gray-800 text-sm">
            <div className="grid grid-cols-3 p-4 items-center">
              <div className="font-medium text-gray-900 dark:text-gray-50">Execution Environment</div>
              <div className="text-gray-700 dark:text-gray-300">Local (Your Machine)</div>
              <div className="text-gray-500 dark:text-gray-400">Cloud / SaaS</div>
            </div>
             <div className="grid grid-cols-3 p-4 items-center">
              <div className="font-medium text-gray-900 dark:text-gray-50">Model Support</div>
              <div className="text-gray-700 dark:text-gray-300">Any (Ollama, OpenAI, Anthropic, etc)</div>
              <div className="text-gray-500 dark:text-gray-400">Anthropic Only</div>
            </div>
             <div className="grid grid-cols-3 p-4 items-center">
              <div className="font-medium text-gray-900 dark:text-gray-50">Plugin System</div>
              <div className="text-gray-700 dark:text-gray-300">Open Ecosystem (npm)</div>
              <div className="text-gray-500 dark:text-gray-400">Controlled</div>
            </div>
             <div className="grid grid-cols-3 p-4 items-center">
              <div className="font-medium text-gray-900 dark:text-gray-50">Cost</div>
              <div className="text-gray-700 dark:text-gray-300">Free (Open Source)</div>
              <div className="text-gray-500 dark:text-gray-400">Usage-based Pricing</div>
            </div>
          </div>
        </div>
      </section>

      {/* Courses */}
      {featured.length > 0 && (
        <section className="w-full py-24 bg-gray-50 dark:bg-gray-900 border-t border-gray-100 dark:border-gray-800">
          <div className="container mx-auto px-4 max-w-6xl">
            <div className="flex flex-wrap items-end justify-between gap-3 mb-8">
              <div>
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-gray-500 dark:text-gray-400">
                  Courses
                </p>
                <h2 className="mt-2 text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-50">
                  Go from AI-assisted coding to a business that charges
                </h2>
              </div>
              <Link
                href="/en/courses"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-900 hover:underline dark:text-gray-100"
              >
                All courses
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {featured.map((course) => (
                <CourseCard key={course.slug} course={course} locale="en" />
              ))}
            </div>

            {bundle && (
              <Link
                href="/en/courses/all-access"
                className="group mt-5 flex flex-col gap-4 rounded-2xl bg-slate-900 p-6 text-white transition-shadow hover:shadow-xl md:flex-row md:items-center md:justify-between"
              >
                <div>
                  <div className="text-base font-bold">{bundle.locales.en.title}</div>
                  <p className="mt-1 max-w-xl text-sm text-white/70">{bundle.locales.en.tagline}</p>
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
                    View
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            )}
          </div>
        </section>
      )}

      {/* Advanced Topics & CTA */}
       <section className="w-full py-24 bg-gray-900 text-white">
        <div className="container mx-auto px-4 max-w-4xl text-center">
          <h2 className="text-3xl font-bold mb-6">Ready to build your own agent?</h2>
          <p className="text-gray-400 mb-10 max-w-xl mx-auto text-lg">
            Dive into advanced topics like setting up MCP servers or integrating directly into Neovim for a seamless workflow.
          </p>
          <div className="grid sm:grid-cols-2 gap-4 max-w-lg mx-auto">
             <Link
              href="/en/mcp"
              className="flex items-center justify-center rounded-md bg-white text-gray-900 px-8 py-4 text-sm font-semibold hover:bg-gray-100 transition-all"
            >
              Explore MCP
            </Link>
             <Link
              href="/en/neovim-integration"
              className="flex items-center justify-center rounded-md border border-gray-700 bg-gray-800 text-white px-8 py-4 text-sm font-semibold hover:bg-gray-700 transition-all"
            >
              Neovim Setup
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
