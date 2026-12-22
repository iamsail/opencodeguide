import type { Metadata } from "next";

import { OpenCodeConfigGenerator } from "@/components/tools/opencode-config-generator";
import { FAQ_ITEMS } from "@/lib/tools/opencode-config";

const PAGE_URL = "https://opencodeguide.com/en/tools/opencode-config-generator/";
const TITLE = "OpenCode Config Generator — Build an opencode.json";
const DESCRIPTION =
  "Build a valid opencode.json in your browser: pick a provider and model, optional MCP servers, permission rules and agents, then copy or download the config. Field sources linked.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    "opencode config",
    "opencode.json",
    "opencode config generator",
    "opencode mcp config",
    "opencode model configuration",
  ],
  alternates: {
    canonical: "/en/tools/opencode-config-generator",
  },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: PAGE_URL,
    type: "website",
  },
};

function JsonLd() {
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "OpenCode Config Generator",
      description: DESCRIPTION,
      url: PAGE_URL,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Web",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      isAccessibleForFree: true,
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ_ITEMS.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
    },
  ];

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

export default function OpenCodeConfigGeneratorPage() {
  return (
    <div className="container mx-auto max-w-6xl px-4 py-8">
      <JsonLd />

      <header className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gray-500 dark:text-gray-400">
          OpenCode tool
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-50 sm:text-4xl">
          OpenCode Config Generator
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-gray-600 dark:text-gray-300">
          Build a valid <code className="font-mono text-base">opencode.json</code> for OpenCode v2 in your browser:
          choose a model provider and model, add typical MCP servers, permission rules or a review subagent, then copy
          or download the JSON. Every field comes from the documented v2 config schema, and each one links to its
          source.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-gray-500 dark:text-gray-400">
          Nothing is uploaded and no API key is requested. Then save the file as{" "}
          <code>opencode.json</code> next to your project, or to{" "}
          <code>~/.config/opencode/opencode.json</code> for every project.
        </p>
      </header>

      <OpenCodeConfigGenerator />

      <section className="not-prose mt-10 max-w-3xl">
        <h2 className="text-lg font-semibold tracking-tight text-gray-900 dark:text-gray-50">Related guides</h2>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
          <li>
            <a href="/en/installation" className="font-medium text-gray-900 underline underline-offset-2 dark:text-gray-100">
              Install OpenCode
            </a>{" "}
            — install, verify, and connect a provider with <code>/connect</code>.
          </li>
          <li>
            <a href="/en/cli-commands" className="font-medium text-gray-900 underline underline-offset-2 dark:text-gray-100">
              OpenCode CLI commands
            </a>{" "}
            — flags for running, serving and managing sessions.
          </li>
          <li>
            <a href="/en/mcp" className="font-medium text-gray-900 underline underline-offset-2 dark:text-gray-100">
              OpenCode MCP guide
            </a>{" "}
            — what MCP is and when to use it.
          </li>
          <li>
            <a
              href="/en/mcp-configuration"
              className="font-medium text-gray-900 underline underline-offset-2 dark:text-gray-100"
            >
              MCP configuration reference
            </a>{" "}
            — every field for <code>mcp.servers</code>.
          </li>
          <li>
            <a href="/en/docs/configure/agents" className="font-medium text-gray-900 underline underline-offset-2 dark:text-gray-100">
              Agent configuration
            </a>{" "}
            — modes, models, permissions and built-in overrides.
          </li>
          <li>
            <a href="/zh/docs/config" className="font-medium text-gray-900 underline underline-offset-2 dark:text-gray-100">
              OpenCode 配置指南（中文）
            </a>{" "}
            — config file locations, precedence and every top-level key.
          </li>
        </ul>
      </section>

      <section className="not-prose mt-10 max-w-3xl overflow-hidden rounded-2xl border border-gray-200 bg-gray-50 p-5 dark:border-gray-800 dark:bg-gray-900">
        <h2 className="text-lg font-semibold tracking-tight text-gray-900 dark:text-gray-50">
          Related course
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
          The AI coding course connects setup, rules, subagents and MCP into a 27-lesson workflow (~4h). Lessons are
          written in Chinese; the configs and commands are directly reusable. The first 2 lessons are free to preview.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
          <a
            href="/en/courses/ai-coding-workflow"
            className="font-medium text-gray-900 underline underline-offset-2 dark:text-gray-100"
          >
            View course outline
          </a>
          <a
            href="/zh/courses/ai-coding-workflow/local-first-vs-cloud"
            className="font-medium text-gray-900 underline underline-offset-2 dark:text-gray-100"
          >
            免费试听第 1 节
          </a>
        </div>
      </section>
    </div>
  );
}
