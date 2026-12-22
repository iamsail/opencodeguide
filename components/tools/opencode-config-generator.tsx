"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Copy, Download, RotateCcw, TriangleAlert } from "lucide-react";

import {
  DEFAULT_INPUT,
  FAQ_ITEMS,
  FIELD_DOCS,
  MCP_OPTIONS,
  PERMISSION_PRESETS,
  PROVIDERS,
  buildConfig,
  generateConfig,
  type GeneratorInput,
} from "@/lib/tools/opencode-config";

function inputToSnippet(input: GeneratorInput): string {
  return JSON.stringify(input, null, 2);
}

function snippetToInput(raw: string): GeneratorInput | null {
  try {
    const parsed = JSON.parse(raw) as Partial<GeneratorInput>;
    if (!parsed || typeof parsed !== "object") return null;
    if (!PROVIDERS.some((p) => p.id === parsed.providerId)) return null;
    if (typeof parsed.modelId !== "string") return null;
    return {
      ...DEFAULT_INPUT,
      providerId: parsed.providerId as string,
      modelId: parsed.modelId,
      titleModel: typeof parsed.titleModel === "string" ? parsed.titleModel : "",
      baseURL: typeof parsed.baseURL === "string" ? parsed.baseURL : "",
      envVar: typeof parsed.envVar === "string" ? parsed.envVar : "",
      mcpIds: Array.isArray(parsed.mcpIds)
        ? parsed.mcpIds.filter((id): id is string => typeof id === "string")
        : [],
      permissionPreset:
        typeof parsed.permissionPreset === "string" && parsed.permissionPreset in PERMISSION_PRESETS
          ? parsed.permissionPreset
          : DEFAULT_INPUT.permissionPreset,
      reviewerAgent: Boolean(parsed.reviewerAgent),
      imageModel: typeof parsed.imageModel === "string" ? parsed.imageModel : "",
    };
  } catch {
    return null;
  }
}

function readHashState(): GeneratorInput | null {
  if (typeof window === "undefined") return null;
  const hash = window.location.hash.replace(/^#/, "");
  const params = new URLSearchParams(hash);
  const raw = params.get("s");
  if (!raw) return null;
  return snippetToInput(raw);
}

export function OpenCodeConfigGenerator() {
  const [input, setInput] = React.useState<GeneratorInput>(DEFAULT_INPUT);
  const [hydrated, setHydrated] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    const fromHash = readHashState();
    if (fromHash) setInput(fromHash);
    setHydrated(true);
  }, []);

  const provider = PROVIDERS.find((p) => p.id === input.providerId) ?? PROVIDERS[0];
  const result = React.useMemo(() => generateConfig(input), [input]);
  const hasErrors = result.errors.length > 0;

  const update = (patch: Partial<GeneratorInput>) => setInput((prev) => ({ ...prev, ...patch }));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.json);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // 剪贴板不可用时静默失败，用户仍可手动选中复制
    }
  };

  const download = () => {
    const blob = new Blob([result.json + "\n"], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "opencode.json";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const share = async () => {
    const snippet = inputToSnippet(input);
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    params.set("s", snippet);
    const nextHash = `#${params.toString()}`;
    window.history.replaceState(null, "", nextHash);
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}${nextHash}`);
    } catch {
      // 地址栏已经更新，用户可手动复制
    }
  };

  const reset = () => {
    setInput(DEFAULT_INPUT);
    window.history.replaceState(null, "", window.location.pathname);
  };

  const toggleMcp = (id: string, checked: boolean) => {
    setInput((prev) => {
      const next = checked ? [...new Set([...prev.mcpIds, id])] : prev.mcpIds.filter((item) => item !== id);
      return { ...prev, mcpIds: next };
    });
  };

  return (
    <div className="not-prose my-8" data-opencode-config-generator>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section
          aria-label="Configuration options"
          className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-950"
        >
          <h2 className="text-lg font-semibold tracking-tight text-gray-900 dark:text-gray-50">
            1. Pick your options
          </h2>

          <div className="mt-4 space-y-5">
            <div>
              <label htmlFor="ocg-provider" className="block text-sm font-medium text-gray-900 dark:text-gray-100">
                Model provider
              </label>
              <select
                id="ocg-provider"
                value={input.providerId}
                onChange={(event) => {
                  const next = PROVIDERS.find((p) => p.id === event.target.value) ?? PROVIDERS[0];
                  update({ providerId: next.id, modelId: next.examples[0] ?? "" });
                }}
                className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-gray-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
              >
                {PROVIDERS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ocg-model" className="block text-sm font-medium text-gray-900 dark:text-gray-100">
                Model ID
              </label>
              <input
                id="ocg-model"
                type="text"
                value={input.modelId}
                onChange={(event) => update({ modelId: event.target.value })}
                placeholder={provider.examples[0] ?? "model-id"}
                spellCheck={false}
                autoComplete="off"
                className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-mono text-sm text-gray-900 shadow-sm focus:border-gray-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
              />
              <p className="mt-1.5 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                Emitted as <code>{provider.id}/&lt;model-id&gt;</code>. Examples from the docs:{" "}
                {provider.examples.map((example, index) => (
                  <span key={example}>
                    {index > 0 ? ", " : ""}
                    <button
                      type="button"
                      onClick={() => update({ modelId: example.replace(`#high`, "") })}
                      className="font-mono underline underline-offset-2 hover:text-gray-800 dark:hover:text-gray-200"
                    >
                      {example.replace(`#high`, "")}
                    </button>
                  </span>
                ))}
                .
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ocg-title-model" className="block text-sm font-medium text-gray-900 dark:text-gray-100">
                  Title model <span className="font-normal text-gray-500 dark:text-gray-400">(optional)</span>
                </label>
                <input
                  id="ocg-title-model"
                  type="text"
                  value={input.titleModel}
                  onChange={(event) => update({ titleModel: event.target.value })}
                  placeholder="e.g. claude-haiku-5-5"
                  spellCheck={false}
                  autoComplete="off"
                  className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-mono text-sm text-gray-900 shadow-sm focus:border-gray-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                />
                <p className="mt-1.5 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                  Adds <code>agents.title.model</code> (the v2 replacement for v1 <code>small_model</code>).
                </p>
              </div>

              <div>
                <label htmlFor="ocg-image-model" className="block text-sm font-medium text-gray-900 dark:text-gray-100">
                  Image model <span className="font-normal text-gray-500 dark:text-gray-400">(optional)</span>
                </label>
                <input
                  id="ocg-image-model"
                  type="text"
                  value={input.imageModel}
                  onChange={(event) => update({ imageModel: event.target.value })}
                  placeholder="e.g. gpt-image-2"
                  spellCheck={false}
                  autoComplete="off"
                  className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-mono text-sm text-gray-900 shadow-sm focus:border-gray-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                />
                <p className="mt-1.5 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                  Adds <code>experimental.image_generate.model</code>.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ocg-base-url" className="block text-sm font-medium text-gray-900 dark:text-gray-100">
                  Base URL <span className="font-normal text-gray-500 dark:text-gray-400">(optional)</span>
                </label>
                <input
                  id="ocg-base-url"
                  type="url"
                  value={input.baseURL}
                  onChange={(event) => update({ baseURL: event.target.value })}
                  placeholder={provider.defaultBaseURL ?? "https://gateway.example.com/v1"}
                  spellCheck={false}
                  autoComplete="off"
                  className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-mono text-sm text-gray-900 shadow-sm focus:border-gray-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                />
                <p className="mt-1.5 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                  Adds <code>providers.{provider.id}.settings.baseURL</code>.
                </p>
              </div>

              <div>
                <label htmlFor="ocg-env-var" className="block text-sm font-medium text-gray-900 dark:text-gray-100">
                  Credentials env var <span className="font-normal text-gray-500 dark:text-gray-400">(optional)</span>
                </label>
                <input
                  id="ocg-env-var"
                  type="text"
                  value={input.envVar}
                  onChange={(event) => update({ envVar: event.target.value })}
                  placeholder="ANTHROPIC_API_KEY"
                  spellCheck={false}
                  autoComplete="off"
                  className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-mono text-sm text-gray-900 shadow-sm focus:border-gray-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                />
                <p className="mt-1.5 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                  Adds <code>providers.{provider.id}.env</code>. The value stays in your shell; never type a key here.
                </p>
              </div>
            </div>

            <fieldset>
              <legend className="text-sm font-medium text-gray-900 dark:text-gray-100">
                MCP servers <span className="font-normal text-gray-500 dark:text-gray-400">(typical examples)</span>
              </legend>
              <div className="mt-2 space-y-2">
                {MCP_OPTIONS.map((option) => (
                  <label
                    key={option.id}
                    className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 p-3 text-sm dark:border-gray-800"
                  >
                    <input
                      type="checkbox"
                      checked={input.mcpIds.includes(option.id)}
                      onChange={(event) => toggleMcp(option.id, event.target.checked)}
                      className="mt-0.5 h-4 w-4"
                    />
                    <span>
                      <span className="block font-medium text-gray-900 dark:text-gray-100">{option.label}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                        {option.type === "local"
                          ? `command: ${option.command?.join(" ")}`
                          : `url: ${option.url}`}
                        {option.env?.length ? ` · requires ${option.env.map((name) => `{env:${name}}`).join(", ")}` : ""}
                        . {option.note}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                Local servers need the command on your machine (Node.js / npx); remote servers may need OAuth or an API
                key you supply yourself. See the{" "}
                <Link href="/en/mcp-configuration" className="font-medium underline underline-offset-2">
                  MCP field reference
                </Link>
                .
              </p>
            </fieldset>

            <div>
              <label htmlFor="ocg-permissions" className="block text-sm font-medium text-gray-900 dark:text-gray-100">
                Permission rules
              </label>
              <select
                id="ocg-permissions"
                value={input.permissionPreset}
                onChange={(event) => update({ permissionPreset: event.target.value })}
                className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-gray-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
              >
                {Object.entries(PERMISSION_PRESETS).map(([value, preset]) => (
                  <option key={value} value={value}>
                    {preset.label}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                Rules are matched in order; the last matching rule wins. See{" "}
                <Link href="/zh/docs/configure/permissions" className="font-medium underline underline-offset-2">
                  permissions docs
                </Link>
                .
              </p>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 p-3 text-sm dark:border-gray-800">
              <input
                type="checkbox"
                checked={input.reviewerAgent}
                onChange={(event) => update({ reviewerAgent: event.target.checked })}
                className="mt-0.5 h-4 w-4"
              />
              <span>
                <span className="block font-medium text-gray-900 dark:text-gray-100">
                  Add a read-only <code>reviewer</code> subagent
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                  <code>mode: subagent</code> with edit and shell denied. See{" "}
                  <Link href="/en/docs/configure/agents" className="font-medium underline underline-offset-2">
                    agent configuration
                  </Link>
                  .
                </span>
              </span>
            </label>
          </div>
        </section>

        <section
          aria-label="Generated opencode.json"
          className="flex min-w-0 flex-col rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-950"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold tracking-tight text-gray-900 dark:text-gray-50">
              2. Copy <code>opencode.json</code>
            </h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={copy}
                disabled={hasErrors}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-900"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy JSON"}
              </button>
              <button
                type="button"
                onClick={download}
                disabled={hasErrors}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-900"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
              <button
                type="button"
                onClick={share}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-900"
              >
                Copy share link
              </button>
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-900"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          </div>

          {hasErrors ? (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <p className="flex items-center gap-2 font-medium">
                <TriangleAlert className="h-4 w-4" />
                Fix these fields to get valid JSON
              </p>
              <ul className="mt-1.5 ml-6 list-disc">
                {result.errors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <pre
            data-opencode-config-output
            className="mt-4 flex-1 overflow-x-auto rounded-xl border border-gray-800 bg-gray-950 p-4 text-sm leading-relaxed text-gray-100"
          >
            <code>{hydrated ? result.json : JSON.stringify(buildConfig(DEFAULT_INPUT), null, 2)}</code>
          </pre>

          {result.warnings.length > 0 ? (
            <ul className="mt-2 space-y-1 text-xs leading-relaxed text-amber-700 dark:text-amber-300">
              {result.warnings.map((warning) => (
                <li key={warning}>· {warning}</li>
              ))}
            </ul>
          ) : null}

          <p className="mt-3 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
            Save as <code>opencode.json</code> in the project root or <code>.opencode/</code>, or to{" "}
            <code>~/.config/opencode/opencode.json</code> to apply globally. The share link only carries your option
            choices — never put an API key in it.
          </p>
        </section>
      </div>

      <section aria-label="Field reference" className="mt-8">
        <h2 className="text-lg font-semibold tracking-tight text-gray-900 dark:text-gray-50">Field reference</h2>
        <div className="mt-3 overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500 dark:bg-gray-900 dark:text-gray-400">
              <tr>
                <th className="px-3 py-2 font-medium">Field</th>
                <th className="px-3 py-2 font-medium">What it does</th>
                <th className="px-3 py-2 font-medium">Source</th>
              </tr>
            </thead>
            <tbody>
              {FIELD_DOCS.map((doc) => (
                <tr key={doc.key} className="border-t border-gray-200 dark:border-gray-800">
                  <td className="px-3 py-2 align-top font-mono text-xs text-gray-900 dark:text-gray-100">{doc.key}</td>
                  <td className="px-3 py-2 align-top text-gray-600 dark:text-gray-400">{doc.meaning}</td>
                  <td className="px-3 py-2 align-top">
                    <Link
                      href={doc.sourceHref}
                      className="font-medium text-gray-900 underline underline-offset-2 dark:text-gray-100"
                    >
                      {doc.source}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-label="FAQ" className="mt-8">
        <h2 className="text-lg font-semibold tracking-tight text-gray-900 dark:text-gray-50">FAQ</h2>
        <dl className="mt-3 space-y-4">
          {FAQ_ITEMS.map((item) => (
            <div key={item.q} className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
              <dt className="text-sm font-semibold text-gray-900 dark:text-gray-100">{item.q}</dt>
              <dd className="mt-1.5 text-sm leading-relaxed text-gray-600 dark:text-gray-400">{item.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
