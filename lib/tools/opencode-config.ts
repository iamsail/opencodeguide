/**
 * OpenCode config generator — pure logic.
 *
 * Every key emitted here is taken from the repo's own config docs:
 *   - app/(zh)/zh/docs/config/page.mdx            (model, providers, mcp, permissions, agents, experimental.image_generate)
 *   - app/(main)/en/(docs)/mcp-configuration/page.mdx
 *   - app/(zh)/zh/docs/providers/page.mdx
 *   - app/(zh)/zh/docs/configure/permissions/page.mdx
 *   - app/(zh)/zh/docs/configure/agents/page.mdx
 *   - app/(zh)/zh/docs/configure/models/page.mdx
 *   - app/(zh)/zh/docs/console/models/page.mdx    (opencode/<model-id>)
 *   - app/(main)/en/(docs)/opencode-with-ollama/page.mdx (ollama/<model>)
 *
 * Fields that v2 dropped (small_model, temperature) are deliberately NOT
 * generated — see the report for the evidence.
 */

export const SCHEMA_URL = "https://opencode.ai/config.json";

export const PERMISSION_ACTIONS = ["shell", "edit", "read", "subagent", "skill", "external_directory"] as const;
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

export const PERMISSION_EFFECTS = ["allow", "ask", "deny"] as const;
export type PermissionEffect = (typeof PERMISSION_EFFECTS)[number];

/** Providers whose ID + model IDs are written in the repo docs. */
export interface ProviderOption {
  /** provider ID used as the prefix in `provider/model` and as the `providers` key */
  id: string;
  label: string;
  /** example model IDs (without the provider prefix) verified from repo docs */
  examples: string[];
  /** true when the provider is built in to the catalog and needs no `providers` entry */
  builtin: boolean;
  /** alternative prefix used for this provider's models (`opencode-go/<model>`) */
  modelPrefix?: string;
  /** optional baseURL hint shown in the form, not emitted by default */
  defaultBaseURL?: string;
}

export const PROVIDERS: ProviderOption[] = [
  {
    id: "anthropic",
    label: "Anthropic",
    examples: ["claude-sonnet-5-5", "claude-opus-5-5", "claude-haiku-5-5"],
    builtin: true,
  },
  {
    id: "openai",
    label: "OpenAI",
    examples: ["gpt-6.1-sol", "gpt-6.1-sol#high"],
    builtin: true,
  },
  {
    id: "google",
    label: "Google (Gemini)",
    examples: ["gemini-3.8-flash"],
    builtin: true,
  },
  {
    id: "opencode",
    label: "OpenCode Zen",
    examples: ["gpt-6.1-sol", "claude-sonnet-5-5", "gemini-3.8-flash", "kimi-k3"],
    builtin: true,
  },
  {
    id: "opencode-go",
    label: "OpenCode Go",
    examples: ["kimi-k3"],
    builtin: true,
  },
  {
    id: "ollama",
    label: "Ollama (local)",
    examples: ["gemma3:4b"],
    builtin: true,
    defaultBaseURL: "http://127.0.0.1:11434/v1",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    examples: ["anthropic/claude-sonnet-5.5"],
    builtin: true,
  },
  {
    id: "lmstudio",
    label: "LM Studio (local)",
    examples: ["google/gemma-4-26b-a4b"],
    builtin: true,
  },
  {
    id: "vllm",
    label: "vLLM (local)",
    examples: ["Qwen/Qwen3-Coder-30B-A3B-Instruct"],
    builtin: true,
  },
];

export interface McpOption {
  id: "playwright" | "everything" | "context7";
  label: string;
  /** local command array, or remote URL */
  type: "local" | "remote";
  command?: string[];
  url?: string;
  /** optional env / header placeholders the user must provide */
  env?: string[];
  note: string;
}

/**
 * Typical MCP examples only. Commands/URLs are copied from the repo's MCP docs
 * (mcp-configuration, opencode-mcp-playwright, mcp, cli-mcp). No `filesystem` or
 * `github` entry: those command lines are not written verbatim in the repo docs.
 */
export const MCP_OPTIONS: McpOption[] = [
  {
    id: "playwright",
    label: "Playwright (browser automation, local)",
    type: "local",
    command: ["npx", "@playwright/mcp@latest"],
    note: "Needs Node.js; run `npx playwright install chromium` once.",
  },
  {
    id: "everything",
    label: "Everything (MCP reference server, local)",
    type: "local",
    command: ["npx", "-y", "@modelcontextprotocol/server-everything"],
    note: "Reference server from the MCP docs.",
  },
  {
    id: "context7",
    label: "Context7 (docs lookup, remote)",
    type: "remote",
    url: "https://mcp.context7.com/mcp",
    env: ["CONTEXT7_API_KEY"],
    note: "Remote server: uses OAuth by default, or send CONTEXT7_API_KEY as a header via `{env:CONTEXT7_API_KEY}`.",
  },
];

export interface PermissionPresetRule {
  action: PermissionAction;
  resource: string;
  effect: PermissionEffect;
}

export const PERMISSION_PRESETS: Record<string, { label: string; rules: PermissionPresetRule[] }> = {
  none: { label: "No global permission rules", rules: [] },
  safe: {
    label: "Ask before shell, deny git push",
    rules: [
      { action: "shell", resource: "*", effect: "ask" },
      { action: "shell", resource: "git status *", effect: "allow" },
      { action: "shell", resource: "git diff *", effect: "allow" },
      { action: "shell", resource: "git push *", effect: "deny" },
    ],
  },
  readonly: {
    label: "Read-only (deny edit and shell)",
    rules: [
      { action: "read", resource: "*", effect: "allow" },
      { action: "edit", resource: "*", effect: "deny" },
      { action: "shell", resource: "*", effect: "deny" },
    ],
  },
};

export interface GeneratorInput {
  providerId: string;
  modelId: string;
  /** optional small/fast model; emits `agents.title.model` (v2 replacement for v1 small_model) */
  titleModel: string;
  /** optional custom baseURL → providers.<id>.settings.baseURL */
  baseURL: string;
  /** optional env var name for credentials → providers.<id>.env */
  envVar: string;
  /** selected MCP example ids */
  mcpIds: string[];
  /** permission preset key, or custom rules */
  permissionPreset: string;
  /** add a read-only reviewer subagent */
  reviewerAgent: boolean;
  /** add experimental.image_generate.model */
  imageModel: string;
}

export interface GeneratorResult {
  config: Record<string, unknown>;
  json: string;
  errors: string[];
  warnings: string[];
}

export const DEFAULT_INPUT: GeneratorInput = {
  providerId: "anthropic",
  modelId: "claude-sonnet-5-5",
  titleModel: "",
  baseURL: "",
  envVar: "",
  mcpIds: [],
  permissionPreset: "safe",
  reviewerAgent: false,
  imageModel: "",
};

function getProvider(providerId: string): ProviderOption | undefined {
  return PROVIDERS.find((p) => p.id === providerId);
}

function isLocalProvider(providerId: string): boolean {
  return providerId === "ollama" || providerId === "lmstudio" || providerId === "vllm";
}

/** True when the model id may straddle a provider prefix (OpenRouter uses org/model). */
function modelPrefixFor(provider: ProviderOption): string {
  return provider.modelPrefix ?? provider.id;
}

function containsWhitespace(value: string): boolean {
  return /\s/.test(value);
}

function looksLikeUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * `provider/model[#variant]`. Empty prefix (e.g. just "claude-sonnet-5-5") is
 * allowed: it is emitted as `provider/model`.
 */
export function normalizeModelRef(provider: ProviderOption, raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith(`${modelPrefixFor(provider)}/`)) return trimmed;
  return `${modelPrefixFor(provider)}/${trimmed}`;
}

export function validateInput(input: GeneratorInput): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];

  const provider = getProvider(input.providerId);
  if (!provider) {
    errors.push(`Unknown provider "${input.providerId}".`);
    return { errors, warnings };
  }

  const modelId = input.modelId.trim();
  if (!modelId) {
    errors.push("Model ID is required.");
  } else if (containsWhitespace(modelId)) {
    errors.push("Model ID must not contain spaces.");
  }

  if (input.titleModel && containsWhitespace(input.titleModel.trim())) {
    errors.push("Title model must not contain spaces.");
  }

  if (input.baseURL) {
    const baseURL = input.baseURL.trim();
    if (!looksLikeUrl(baseURL)) {
      errors.push("Base URL must be an absolute http(s) URL, e.g. http://127.0.0.1:11434/v1.");
    }
  }

  if (input.envVar) {
    const envVar = input.envVar.trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(envVar)) {
      errors.push("Environment variable name must match [A-Za-z_][A-Za-z0-9_]*.");
    }
  }

  if (input.imageModel && containsWhitespace(input.imageModel.trim())) {
    errors.push("Image model must not contain spaces.");
  }

  for (const id of input.mcpIds) {
    if (!MCP_OPTIONS.some((m) => m.id === id)) {
      errors.push(`Unknown MCP example "${id}".`);
    }
  }

  if (!(input.permissionPreset in PERMISSION_PRESETS)) {
    errors.push(`Unknown permission preset "${input.permissionPreset}".`);
  }

  if (isLocalProvider(input.providerId) && !input.baseURL) {
    warnings.push(
      `${provider.label} uses local discovery at the default endpoint; set a Base URL only if it runs on another host or port.`,
    );
  }

  if (provider.id === "openrouter" && !modelId.includes("/")) {
    warnings.push("OpenRouter model IDs usually look like org/model, e.g. anthropic/claude-sonnet-5.5.");
  }

  return { errors, warnings };
}

/**
 * Build the `opencode.json` object. Only explicitly selected options are
 * emitted, so the output stays minimal and easy to copy into an existing file.
 */
export function buildConfig(input: GeneratorInput): Record<string, unknown> {
  const provider = getProvider(input.providerId);
  if (!provider) return { $schema: SCHEMA_URL };

  const modelRef = normalizeModelRef(provider, input.modelId);
  const config: Record<string, unknown> = { $schema: SCHEMA_URL };

  if (modelRef) config.model = modelRef;

  // Custom provider entry: only when the user gave credentials env or a base URL
  // for a built-in provider; a fully custom provider ID is out of scope here.
  if (provider.builtin && (input.envVar.trim() || input.baseURL.trim())) {
    const entry: Record<string, unknown> = {};
    if (input.envVar.trim()) entry.env = [input.envVar.trim()];
    if (input.baseURL.trim()) entry.settings = { baseURL: input.baseURL.trim() };
    config.providers = { [provider.id]: entry };
  }

  if (input.mcpIds.length > 0) {
    const servers: Record<string, unknown> = {};
    for (const id of input.mcpIds) {
      const option = MCP_OPTIONS.find((m) => m.id === id);
      if (!option) continue;
      if (option.type === "local" && option.command) {
        servers[option.id] = { type: "local", command: option.command };
      } else if (option.type === "remote" && option.url) {
        servers[option.id] = { type: "remote", url: option.url };
      }
    }
    if (Object.keys(servers).length > 0) config.mcp = { servers };
  }

  const preset = PERMISSION_PRESETS[input.permissionPreset];
  if (preset && preset.rules.length > 0) {
    config.permissions = preset.rules.map((rule) => ({ ...rule }));
  }

  const agents: Record<string, unknown> = {};
  if (input.titleModel.trim()) {
    agents.title = { model: normalizeModelRef(provider, input.titleModel) };
  }
  if (input.reviewerAgent) {
    agents.reviewer = {
      description: "Reviews current changes",
      mode: "subagent",
      system: "Report findings in severity order.",
      permissions: [
        { action: "edit", resource: "*", effect: "deny" },
        { action: "shell", resource: "*", effect: "deny" },
      ],
    };
  }
  if (Object.keys(agents).length > 0) config.agents = agents;

  if (input.imageModel.trim()) {
    config.experimental = {
      image_generate: { model: normalizeModelRef(provider, input.imageModel) },
    };
  }

  return config;
}

export function generateConfig(input: GeneratorInput): GeneratorResult {
  const { errors, warnings } = validateInput(input);
  const config = buildConfig(input);
  return {
    config,
    json: JSON.stringify(config, null, 2),
    errors,
    warnings,
  };
}

/** Human-readable field reference rendered next to the JSON. */
export interface FieldDoc {
  key: string;
  meaning: string;
  source: string;
  sourceHref: string;
}

export const FIELD_DOCS: FieldDoc[] = [
  {
    key: "$schema",
    meaning: "Points editors at the JSON Schema for validation and autocomplete.",
    source: "OpenCode config",
    sourceHref: "/zh/docs/config#schema",
  },
  {
    key: "model",
    meaning: "Default model in `provider/model` format; a `#variant` suffix is allowed on agent/run references.",
    source: "OpenCode config → 模型",
    sourceHref: "/zh/docs/config",
  },
  {
    key: "providers.<id>.env",
    meaning: "Env var names that supply credentials, in order. Keeps secrets out of the file.",
    source: "Providers",
    sourceHref: "/zh/docs/providers",
  },
  {
    key: "providers.<id>.settings.baseURL",
    meaning: "Override or add an endpoint for a provider (proxy, local host, compatible gateway).",
    source: "Providers → 端点",
    sourceHref: "/zh/docs/providers",
  },
  {
    key: "mcp.servers.<name>",
    meaning: "MCP servers keyed by name. v2 requires the `servers` map; local uses `command` array, remote uses `url`.",
    source: "MCP configuration",
    sourceHref: "/en/mcp-configuration",
  },
  {
    key: "permissions",
    meaning: "Ordered rules { action, resource, effect }; the last matching rule wins.",
    source: "Permissions",
    sourceHref: "/zh/docs/configure/permissions",
  },
  {
    key: "agents.<id>",
    meaning: "Custom or overridden agent: description, mode, model, system prompt, permissions.",
    source: "Agent configuration",
    sourceHref: "/en/docs/configure/agents",
  },
  {
    key: "agents.title.model",
    meaning: "Model for the hidden `title` agent (the v2 replacement for v1 `small_model`).",
    source: "Migrating to v2",
    sourceHref: "/zh/docs/migrating-to-v2",
  },
  {
    key: "experimental.image_generate.model",
    meaning: "Default model for the `generate_image` tool, as `provider/model`.",
    source: "OpenCode config → 实验性设置",
    sourceHref: "/zh/docs/config",
  },
];

/** FAQ shown on the page and in its FAQPage JSON-LD. Keep both in sync. */
export const FAQ_ITEMS: { q: string; a: string }[] = [
  {
    q: "Where do I save the generated opencode.json?",
    a: "For a single project, save it as opencode.json (or opencode.jsonc) in the project root, or under .opencode/. For every project on the machine, save it to ~/.config/opencode/opencode.json. OpenCode walks up from the current directory and merges configs; a closer file overrides a farther one, and .opencode/ overrides a directly placed file.",
  },
  {
    q: "Should I put my API key in opencode.json?",
    a: "No. Credentials belong outside the repository: run /connect once, or reference an environment variable such as {env:ANTHROPIC_API_KEY} in a value. This generator never asks for a key and never adds one to the JSON.",
  },
  {
    q: "Why is there no small_model or temperature field?",
    a: "OpenCode v2 replaced the v1 small_model with agents.title.model and stopped applying temperature in legacy agent fields; temperature now belongs on a model variant body. This generator only emits keys and shapes that appear in the current config docs, so those v1 fields are left out.",
  },
  {
    q: "Does the generator send my input anywhere?",
    a: "No. Everything runs in your browser; the JSON is built locally and there is no server call or analytics on the field values. You can verify by viewing the page source or opening DevTools with the network tab.",
  },
];
