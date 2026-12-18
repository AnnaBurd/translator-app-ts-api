import OpenAI from "openai";

import { CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_AI_TOKEN } from "../../config.js";

/* Registry of OpenAI-compatible chat providers.

A provider is "available" only when its API key is set in the environment. The admin picks the active provider/model in the dashboard (stored in the Settings document), so switching needs no redeploy.

Model ids change often: the defaults below are only a starting point. Override the list per provider with the <PREFIX>_MODELS env var (comma separated) instead of changing code. */

export type ProviderId = "gemini" | "openai" | "workers-ai" | "openrouter";

export interface ProviderInfo {
  id: ProviderId;
  label: string;
  models: string[];
}

interface ProviderDefinition {
  id: ProviderId;
  label: string;
  envPrefix: string;
  apiKey: () => string | undefined;
  baseURL: () => string | undefined;
  defaultModels: string[];
  // Optional OpenAI "reasoning_effort" (Gemini maps it to its thinking budget/level, keeping thinking short)
  reasoningEffort?: string;
}

const definitions: ProviderDefinition[] = [
  {
    id: "gemini",
    label: "Google Gemini",
    envPrefix: "GEMINI",
    apiKey: () => process.env.GEMINI_API_KEY,
    baseURL: () =>
      process.env.GEMINI_BASE_URL ||
      "https://generativelanguage.googleapis.com/v1beta/openai/",
    // "-latest" aliases follow Google's current Flash models, so they are never retired
    defaultModels: [
      "gemini-flash-latest",
      "gemini-flash-lite-latest",
      "gemini-3.8-flash",
      "gemini-3.7-flash",
    ],
    reasoningEffort: "low",
  },
  {
    id: "openai",
    label: "OpenAI",
    envPrefix: "OPENAI",
    apiKey: () => process.env.OPENAI_API_KEY,
    baseURL: () => process.env.OPENAI_BASE_URL || undefined,
    defaultModels: ["gpt-4.1-mini", "gpt-4.1"],
  },
  {
    id: "workers-ai",
    label: "Cloudflare Workers AI",
    envPrefix: "WORKERS_AI",
    apiKey: () => (CLOUDFLARE_ACCOUNT_ID ? CLOUDFLARE_AI_TOKEN : undefined),
    baseURL: () =>
      `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/ai/v1`,
    defaultModels: [
      "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
      "@cf/openai/gpt-oss-120b",
    ],
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    envPrefix: "OPENROUTER",
    apiKey: () => process.env.OPENROUTER_API_KEY,
    baseURL: () => "https://openrouter.ai/api/v1",
    defaultModels: ["openai/gpt-4.1-mini", "google/gemini-2.5-flash"],
  },
];

const modelsFor = (definition: ProviderDefinition) => {
  const fromEnv = (process.env[`${definition.envPrefix}_MODELS`] || "")
    .split(",")
    .map((model) => model.trim())
    .filter(Boolean);

  return fromEnv.length > 0 ? fromEnv : definition.defaultModels;
};

const reasoningEffortFor = (definition: ProviderDefinition) => {
  const fromEnv = process.env[`${definition.envPrefix}_REASONING_EFFORT`];
  if (fromEnv === "off") return undefined;
  return fromEnv || definition.reasoningEffort;
};

const findDefinition = (id: string) =>
  definitions.find((definition) => definition.id === id);

/* Providers whose keys are configured, with the models the admin may choose from */
export const getAvailableProviders = (): ProviderInfo[] =>
  definitions
    .filter((definition) => !!definition.apiKey())
    .map((definition) => ({
      id: definition.id,
      label: definition.label,
      models: modelsFor(definition),
    }));

export const isAllowedModel = (provider: string, model: string) =>
  getAvailableProviders().some(
    (info) => info.id === provider && info.models.includes(model)
  );

// One SDK client per provider, created lazily on first use
const clients = new Map<ProviderId, OpenAI>();

export const getProviderClient = (provider: string) => {
  const definition = findDefinition(provider);
  if (!definition) throw new Error(`Unknown LLM provider "${provider}"`);

  const apiKey = definition.apiKey();
  if (!apiKey)
    throw new Error(`LLM provider "${provider}" has no API key configured`);

  let client = clients.get(definition.id);
  if (!client) {
    client = new OpenAI({
      apiKey,
      baseURL: definition.baseURL(),
      maxRetries: 0, // retries are handled with exponential backoff in fetch-llm.ts
      timeout: 1000 * 240, // free tiers can take minutes under load
    });
    clients.set(definition.id, client);
  }

  return { client, reasoningEffort: reasoningEffortFor(definition) };
};
