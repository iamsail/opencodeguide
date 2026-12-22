import assert from "node:assert/strict";
import test from "node:test";

import {
  DEFAULT_INPUT,
  FAQ_ITEMS,
  FIELD_DOCS,
  MCP_OPTIONS,
  PERMISSION_PRESETS,
  PROVIDERS,
  SCHEMA_URL,
  buildConfig,
  generateConfig,
  normalizeModelRef,
  validateInput,
} from "../../lib/tools/opencode-config.ts";

/** @param {Record<string, unknown>} patch */
function input(patch = {}) {
  return { ...DEFAULT_INPUT, ...patch };
}

test("default input yields valid, minimal config", () => {
  const result = generateConfig(DEFAULT_INPUT);
  assert.deepEqual(result.errors, []);
  assert.equal(result.config.$schema, SCHEMA_URL);
  assert.equal(result.config.model, "anthropic/claude-sonnet-5-5");
  assert.equal(result.config.providers, undefined);
  assert.equal(result.config.mcp, undefined);
  assert.equal(result.config.agents, undefined);
  // permissions preset "safe" is included
  assert.ok(Array.isArray(result.config.permissions));
  // output must be parseable JSON
  assert.deepEqual(JSON.parse(result.json), result.config);
});

test("model ref gets the provider prefix once", () => {
  const anthropic = PROVIDERS.find((p) => p.id === "anthropic");
  assert.equal(normalizeModelRef(anthropic, "claude-sonnet-5-5"), "anthropic/claude-sonnet-5-5");
  assert.equal(normalizeModelRef(anthropic, "anthropic/claude-sonnet-5-5"), "anthropic/claude-sonnet-5-5");
  assert.equal(normalizeModelRef(anthropic, "  claude-opus-5-5  "), "anthropic/claude-opus-5-5");
});

test("openrouter keeps nested org/model path", () => {
  const openrouter = PROVIDERS.find((p) => p.id === "openrouter");
  assert.equal(
    normalizeModelRef(openrouter, "anthropic/claude-sonnet-5.5"),
    "openrouter/anthropic/claude-sonnet-5.5",
  );
  const config = buildConfig(input({ providerId: "openrouter", modelId: "anthropic/claude-sonnet-5.5" }));
  assert.equal(config.model, "openrouter/anthropic/claude-sonnet-5.5");
});

test("ollama local model keeps tag colon", () => {
  const config = buildConfig(input({ providerId: "ollama", modelId: "gemma3:4b", permissionPreset: "none" }));
  assert.equal(config.model, "ollama/gemma3:4b");
  assert.equal(config.permissions, undefined);
});

test("mcp servers use v2 shape with type + command/url", () => {
  const config = buildConfig(input({ mcpIds: ["playwright", "context7"] }));
  const servers = (config.mcp).servers;
  assert.deepEqual(servers.playwright, {
    type: "local",
    command: ["npx", "@playwright/mcp@latest"],
  });
  assert.deepEqual(servers.context7, {
    type: "remote",
    url: "https://mcp.context7.com/mcp",
  });
  // v1 keys must never appear
  const json = JSON.stringify(config);
  assert.ok(!json.includes('"enabled"'));
  assert.equal((config.mcp).servers !== undefined, true);
});

test("baseURL and env produce providers.<id> entry", () => {
  const config = buildConfig(
    input({ providerId: "ollama", modelId: "gemma3:4b", baseURL: "http://127.0.0.1:5678/v1", envVar: "OLLAMA_API_KEY" }),
  );
  assert.deepEqual(config.providers, {
    ollama: {
      env: ["OLLAMA_API_KEY"],
      settings: { baseURL: "http://127.0.0.1:5678/v1" },
    },
  });
});

test("title model maps to agents.title.model, never small_model", () => {
  const config = buildConfig(input({ titleModel: "claude-haiku-5-5" }));
  assert.deepEqual(config.agents, { title: { model: "anthropic/claude-haiku-5-5" } });
  assert.equal((config).small_model, undefined);
});

test("disabled fields are absent from every config", () => {
  const config = buildConfig(
    input({ titleModel: "claude-haiku-5-5", reviewerAgent: true, imageModel: "gpt-image-2", mcpIds: ["playwright"] }),
  );
  const json = JSON.stringify(config);
  for (const banned of ["temperature", "top_p", "small_model", '"agent"', '"permission"']) {
    assert.ok(!json.includes(banned), `unexpected legacy key ${banned} in ${json}`);
  }
});

test("reviewer subagent has v2 permissions and mode", () => {
  const config = buildConfig(input({ reviewerAgent: true }));
  assert.deepEqual(config.agents, {
    reviewer: {
      description: "Reviews current changes",
      mode: "subagent",
      system: "Report findings in severity order.",
      permissions: [
        { action: "edit", resource: "*", effect: "deny" },
        { action: "shell", resource: "*", effect: "deny" },
      ],
    },
  });
});

test("image model goes under experimental.image_generate.model", () => {
  const config = buildConfig(input({ imageModel: "gpt-image-2" }));
  assert.deepEqual(config.experimental, {
    image_generate: { model: "anthropic/gpt-image-2" },
  });
});

test("permission presets match documented rule shape", () => {
  for (const preset of Object.values(PERMISSION_PRESETS)) {
    for (const rule of preset.rules) {
      assert.deepEqual(Object.keys(rule).sort(), ["action", "effect", "resource"]);
      assert.ok(["allow", "ask", "deny"].includes(rule.effect));
    }
  }
  const config = buildConfig(input({ permissionPreset: "safe" }));
  assert.deepEqual(config.permissions, [
    { action: "shell", resource: "*", effect: "ask" },
    { action: "shell", resource: "git status *", effect: "allow" },
    { action: "shell", resource: "git diff *", effect: "allow" },
    { action: "shell", resource: "git push *", effect: "deny" },
  ]);
});

test("validation rejects bad inputs", () => {
  assert.ok(validateInput(input({ providerId: "nope" })).errors.length > 0);
  assert.ok(validateInput(input({ modelId: "" })).errors.some((e) => e.includes("Model ID")));
  assert.ok(validateInput(input({ modelId: "has space" })).errors.length > 0);
  assert.ok(validateInput(input({ baseURL: "not a url" })).errors.length > 0);
  assert.ok(validateInput(input({ baseURL: "ftp://example.com" })).errors.length > 0);
  assert.ok(validateInput(input({ envVar: "1BAD" })).errors.length > 0);
  assert.ok(validateInput(input({ mcpIds: ["nope"] })).errors.length > 0);
  assert.ok(validateInput(input({ permissionPreset: "nope" })).errors.length > 0);
  assert.deepEqual(validateInput(input({ baseURL: "http://127.0.0.1:11434/v1" })).errors, []);
});

test("local provider without base URL triggers a warning, not an error", () => {
  const result = validateInput(input({ providerId: "ollama", modelId: "gemma3:4b" }));
  assert.deepEqual(result.errors, []);
  assert.ok(result.warnings.length > 0);
});

test("mcp options and provider examples are non-empty strings", () => {
  assert.ok(MCP_OPTIONS.length >= 2);
  for (const option of MCP_OPTIONS) {
    if (option.type === "local") assert.ok(option.command && option.command.length > 0);
    else assert.ok(option.url && option.url.startsWith("https://"));
  }
  for (const provider of PROVIDERS) {
    assert.ok(provider.id);
    assert.ok(provider.examples.length > 0);
  }
});

test("metadata data stays in sync between page FAQ and field docs", () => {
  assert.ok(FAQ_ITEMS.length >= 3);
  for (const item of FAQ_ITEMS) {
    assert.ok(item.q.length > 0 && item.a.length > 0);
  }
  assert.ok(FIELD_DOCS.some((doc) => doc.key === "mcp.servers.<name>"));
  assert.ok(FIELD_DOCS.some((doc) => doc.key === "agents.title.model"));
});
