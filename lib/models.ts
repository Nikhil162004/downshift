/**
 * Model catalog + pricing.
 *
 * Every number here was read from an official provider pricing page on
 * PRICING_CHECKED_AT and is mirrored in PRICING_SOURCES.md with its URL.
 * All prices are USD per 1,000,000 tokens, list (non-cached, non-batch) rates.
 */

export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "together";

export type Tier = "frontier" | "mid" | "small";

export const PRICING_CHECKED_AT = "2026-12-15";

export interface ProviderInfo {
  id: ProviderId;
  name: string;
  pricingUrl: string;
  checkedAt: string;
}

export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  openai: {
    id: "openai",
    name: "OpenAI",
    pricingUrl: "https://developers.openai.com/api/docs/pricing",
    checkedAt: PRICING_CHECKED_AT,
  },
  anthropic: {
    id: "anthropic",
    name: "Anthropic",
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedAt: PRICING_CHECKED_AT,
  },
  google: {
    id: "google",
    name: "Google (Gemini)",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedAt: PRICING_CHECKED_AT,
  },
  mistral: {
    id: "mistral",
    name: "Mistral",
    pricingUrl: "https://docs.mistral.ai/inference/pricing",
    checkedAt: PRICING_CHECKED_AT,
  },
  deepseek: {
    id: "deepseek",
    name: "DeepSeek",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    checkedAt: PRICING_CHECKED_AT,
  },
  together: {
    id: "together",
    name: "Together AI (open-weight)",
    pricingUrl: "https://www.together.ai/pricing",
    checkedAt: PRICING_CHECKED_AT,
  },
};

export const PROVIDER_IDS = Object.keys(PROVIDERS) as ProviderId[];

export interface ModelPricing {
  /** USD per 1M input tokens, list rate. */
  inputPerM: number;
  /** USD per 1M output tokens, list rate. */
  outputPerM: number;
  /**
   * USD per 1M tokens read from the provider's prompt cache.
   * undefined => the provider does not publish / offer cache reads for this model.
   */
  cachedInputPerM?: number;
  /**
   * USD per 1M tokens to WRITE the cache (premium over list input). Only set
   * when the provider charges a write premium (e.g. Anthropic explicit caching).
   */
  cacheWritePerM?: number;
  /**
   * "automatic": provider caches repeated prefixes for you (no write fee).
   * "explicit":   model write charges and estimate write/refresh frequency.
   * "none":       no prompt-cache read discount published for this model.
   */
  cacheMechanic: "automatic" | "explicit" | "none";
  /**
   * Multiplier applied to ALL token costs (input + output + cache reads) when
   * requests are sent through the provider's discounted asynchronous path.
   * 0.5 => 50% off. 1 => no batch discount available for this model.
   */
  batchFactor: number;
  batchNote?: string;
}

export interface ModelInfo {
  id: string;
  provider: ProviderId;
  name: string;
  /** Provider-positioning tier. Per-task quality tiers live in tiers.ts. */
  positioning: Tier;
  contextK: number;
  pricing: ModelPricing;
  sourceUrl: string;
  priceCheckedAt: string;
  notes?: string;
}

export const MODELS = {
  // ───────────────────────────── OpenAI ─────────────────────────────
  // https://developers.openai.com/api/docs/pricing (Standard tier, per 1M tokens)
  "gpt-6.3-astra": {
    id: "gpt-6.3-astra",
    provider: "openai",
    name: "GPT-6.3 Astra",
    positioning: "frontier",
    contextK: 1050,
    pricing: {
      inputPerM: 8.0,
      outputPerM: 40.0,
      cachedInputPerM: 0.4,
      cacheWritePerM: 10, // 30-minute cache retention
      cacheMechanic: "explicit",
      batchFactor: 0.5,
      batchNote: "Batch API: $4.00 in / $20.00 out per 1M (50% off).",
    },
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    priceCheckedAt: PRICING_CHECKED_AT,
  },
  "gpt-6.2-sol": {
    id: "gpt-6.2-sol",
    provider: "openai",
    name: "GPT-6.2 Sol",
    positioning: "mid",
    contextK: 1050,
    pricing: {
      inputPerM: 2.0,
      outputPerM: 10.0,
      cachedInputPerM: 0.1,
      cacheWritePerM: 2.5, // 30-minute cache retention
      cacheMechanic: "explicit",
      batchFactor: 0.5,
      batchNote: "Batch API: $1.00 in / $5.00 out per 1M (50% off).",
    },
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    priceCheckedAt: PRICING_CHECKED_AT,
  },
  "gpt-6.1-terra": {
    id: "gpt-6.1-terra",
    provider: "openai",
    name: "GPT-6.1 Terra",
    positioning: "mid",
    contextK: 1050,
    pricing: {
      inputPerM: 1.0,
      outputPerM: 5.0,
      cachedInputPerM: 0.05,
      cacheWritePerM: 1.25, // 30-minute cache retention
      cacheMechanic: "explicit",
      batchFactor: 0.5,
      batchNote: "Batch API: $0.50 in / $2.50 out per 1M (50% off).",
    },
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    priceCheckedAt: PRICING_CHECKED_AT,
  },
  "gpt-6-luna": {
    id: "gpt-6-luna",
    provider: "openai",
    name: "GPT-6 Luna",
    positioning: "small",
    contextK: 1050,
    pricing: {
      inputPerM: 0.1,
      outputPerM: 0.5,
      cachedInputPerM: 0.01,
      cacheWritePerM: 0.125, // 30-minute cache retention
      cacheMechanic: "explicit",
      batchFactor: 0.5,
      batchNote: "Batch API: $0.05 in / $0.25 out per 1M (50% off).",
    },
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    priceCheckedAt: PRICING_CHECKED_AT,
  },

  // ──────────────────────────── Anthropic ────────────────────────────
  // https://platform.claude.com/docs/en/about-claude/pricing
  // Cache-read rates vary by model; 5-minute cache write = 1.25x input.
  "claude-fable-5.2": {
    id: "claude-fable-5.2",
    provider: "anthropic",
    name: "Claude Fable 5.2",
    positioning: "frontier",
    contextK: 1000,
    pricing: {
      inputPerM: 8.0,
      outputPerM: 40.0,
      cachedInputPerM: 0.2,
      cacheWritePerM: 10.0,
      cacheMechanic: "explicit",
      batchFactor: 0.5,
      batchNote: "Batch API is 50% off input and output tokens.",
    },
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    priceCheckedAt: PRICING_CHECKED_AT,
  },
  "claude-opus-5.5": {
    id: "claude-opus-5.5",
    provider: "anthropic",
    name: "Claude Opus 5.5",
    positioning: "frontier",
    contextK: 1000,
    pricing: {
      inputPerM: 4.0,
      outputPerM: 20.0,
      cachedInputPerM: 0.2,
      cacheWritePerM: 5.0,
      cacheMechanic: "explicit",
      batchFactor: 0.5,
      batchNote: "Batch API is 50% off input and output tokens.",
    },
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    priceCheckedAt: PRICING_CHECKED_AT,
  },
  "claude-sonnet-5.5": {
    id: "claude-sonnet-5.5",
    provider: "anthropic",
    name: "Claude Sonnet 5.5",
    positioning: "mid",
    contextK: 1000,
    pricing: {
      inputPerM: 2.0,
      outputPerM: 10.0,
      cachedInputPerM: 0.1,
      cacheWritePerM: 2.5,
      cacheMechanic: "explicit",
      batchFactor: 0.5,
      batchNote: "Batch API is 50% off input and output tokens.",
    },
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    priceCheckedAt: PRICING_CHECKED_AT,
  },
  "claude-haiku-5.5": {
    id: "claude-haiku-5.5",
    provider: "anthropic",
    name: "Claude Haiku 5.5",
    positioning: "small",
    contextK: 1000,
    pricing: {
      // $0.10 / $0.50 for prompts up to 100k tokens (longer prompts cost 5x).
      inputPerM: 0.1,
      outputPerM: 0.5,
      cachedInputPerM: 0.01,
      cacheWritePerM: 0.125,
      cacheMechanic: "explicit",
      batchFactor: 0.5,
      batchNote: "Batch API is 50% off input and output tokens.",
    },
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    priceCheckedAt: PRICING_CHECKED_AT,
    notes: "Rates apply to prompts up to 100k tokens; longer prompts are 5x.",
  },

  // ─────────────────────────── Google Gemini ─────────────────────────
  // https://ai.google.dev/gemini-api/docs/pricing (paid tier, Standard)
  "gemini-4-carbon": {
    id: "gemini-4-carbon",
    provider: "google",
    name: "Gemini 4 Carbon",
    positioning: "frontier",
    contextK: 1000,
    pricing: {
      inputPerM: 4.0,
      outputPerM: 20.0,
      cachedInputPerM: 0.2,
      cacheMechanic: "automatic", // implicit caching only; explicit not supported
      batchFactor: 0.5,
      batchNote: "Batch API is 50% off. Caching is implicit-only (0.05x read).",
    },
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    priceCheckedAt: PRICING_CHECKED_AT,
    notes:
      "Caching is implicit-only. From 2027-01-12 cache writes will cost 1.25x base input.",
  },
  "gemini-4-neon": {
    id: "gemini-4-neon",
    provider: "google",
    name: "Gemini 4 Neon",
    positioning: "frontier",
    contextK: 1000,
    pricing: {
      inputPerM: 3.0,
      outputPerM: 15.0,
      cachedInputPerM: 0.15,
      cacheMechanic: "automatic",
      batchFactor: 0.5,
      batchNote: "Batch API is 50% off. Caching is implicit-only (0.05x read).",
    },
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    priceCheckedAt: PRICING_CHECKED_AT,
  },
  "gemini-3.8-flash": {
    id: "gemini-3.8-flash",
    provider: "google",
    name: "Gemini 3.8 Flash",
    positioning: "mid",
    contextK: 1000,
    pricing: {
      // Promotional: $0.75 / $3.75 through 2026-12-31; $1.50 / $7.50 from 2027-01-01.
      inputPerM: 0.75,
      outputPerM: 3.75,
      cachedInputPerM: 0.075,
      cacheMechanic: "automatic",
      batchFactor: 0.5,
      batchNote: "Batch API is 50% off.",
    },
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    priceCheckedAt: PRICING_CHECKED_AT,
    notes:
      "Promotional pricing through 2026-12-31; list becomes $1.50 / $7.50 on 2027-01-01. Cache storage $0.50/M tokens/hour.",
  },
  "gemini-3.5-flash-lite": {
    id: "gemini-3.5-flash-lite",
    provider: "google",
    name: "Gemini 3.5 Flash-Lite",
    positioning: "small",
    contextK: 1000,
    pricing: {
      inputPerM: 0.3,
      outputPerM: 2.5,
      cachedInputPerM: 0.03,
      cacheMechanic: "explicit",
      batchFactor: 0.5,
      batchNote: "Batch API is 50% off.",
    },
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    priceCheckedAt: PRICING_CHECKED_AT,
    notes: "Cache storage $1.00 / 1M tokens per hour.",
  },

  // ───────────────────────────── Mistral ─────────────────────────────
  // https://docs.mistral.ai/inference/pricing
  "mistral-large-4": {
    id: "mistral-large-4",
    provider: "mistral",
    name: "Mistral Large 4",
    positioning: "frontier",
    contextK: 1000,
    pricing: {
      inputPerM: 0.7,
      outputPerM: 2.1,
      cachedInputPerM: 0.07,
      cacheMechanic: "automatic",
      batchFactor: 0.5,
      batchNote: "Batch processing reduces the price by 50% (Mistral pricing FAQ).",
    },
    sourceUrl: "https://docs.mistral.ai/inference/pricing",
    priceCheckedAt: PRICING_CHECKED_AT,
  },
  "mistral-small-4": {
    id: "mistral-small-4",
    provider: "mistral",
    name: "Mistral Small 4",
    positioning: "mid",
    contextK: 256,
    pricing: {
      inputPerM: 0.15,
      outputPerM: 0.6,
      cacheMechanic: "none", // no cached-input rate published for Small 4
      batchFactor: 0.5,
      batchNote: "Batch processing reduces the price by 50%.",
    },
    sourceUrl: "https://docs.mistral.ai/inference/pricing",
    priceCheckedAt: PRICING_CHECKED_AT,
    notes: "No cached-input rate is published for this model.",
  },
  "ministral-3-3b": {
    id: "ministral-3-3b",
    provider: "mistral",
    name: "Ministral 3 (3B)",
    positioning: "small",
    contextK: 256,
    pricing: {
      inputPerM: 0.1,
      outputPerM: 0.1,
      cacheMechanic: "none",
      batchFactor: 0.5,
      batchNote: "Batch processing reduces the price by 50%.",
    },
    sourceUrl: "https://docs.mistral.ai/inference/pricing",
    priceCheckedAt: PRICING_CHECKED_AT,
  },

  // ───────────────────────────── DeepSeek ────────────────────────────
  // https://api-docs.deepseek.com/quick_start/pricing
  // List rates below are PEAK rates; off-peak is half price.
  "deepseek-v4-pro": {
    id: "deepseek-v4-pro",
    provider: "deepseek",
    name: "DeepSeek V4 Pro",
    positioning: "frontier",
    contextK: 1000,
    pricing: {
      inputPerM: 1.32, // peak, cache miss
      outputPerM: 3.96, // peak
      cachedInputPerM: 0.044, // peak, cache hit
      cacheMechanic: "automatic",
      batchFactor: 0.5,
      batchNote:
        "No async batch API; off-peak scheduling is 50% off peak (peak = 01:00-04:00 & 06:00-10:00 UTC, Mon-Fri, excluding Chinese public holidays).",
    },
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    priceCheckedAt: PRICING_CHECKED_AT,
    notes: "Prices shown are peak rates. Off-peak is exactly half.",
  },
  "deepseek-flash": {
    id: "deepseek-flash",
    provider: "deepseek",
    name: "DeepSeek Flash (V4.1)",
    positioning: "small",
    contextK: 1000,
    pricing: {
      inputPerM: 0.3, // peak, cache miss
      outputPerM: 1.2, // peak
      cachedInputPerM: 0.006, // peak, cache hit
      cacheMechanic: "automatic",
      batchFactor: 0.5,
      batchNote:
        "No async batch API; off-peak scheduling is 50% off peak (peak = 01:00-04:00 & 06:00-10:00 UTC, Mon-Fri, excluding Chinese public holidays).",
    },
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    priceCheckedAt: PRICING_CHECKED_AT,
  },

  // ─────────────── Together AI (open-weight models hosted) ───────────
  // https://www.together.ai/pricing (serverless)
  "muse-spark-open": {
    id: "muse-spark-open",
    provider: "together",
    name: "Muse Spark Open (816B)",
    positioning: "frontier",
    contextK: 1000,
    pricing: {
      inputPerM: 1.25,
      outputPerM: 4.25,
      cachedInputPerM: 0.15,
      cacheMechanic: "automatic",
      batchFactor: 1,
      batchNote:
        "Together's 50% batch discount applies only to specific listed models; not published for this model, so 1.0x.",
    },
    sourceUrl: "https://www.together.ai/pricing",
    priceCheckedAt: PRICING_CHECKED_AT,
    notes: "Open-weight flagship hosted by Together.",
  },
  "muse-glimmer-30b": {
    id: "muse-glimmer-30b",
    provider: "together",
    name: "Muse Glimmer 30B",
    positioning: "mid",
    contextK: 131,
    pricing: {
      inputPerM: 0.35,
      outputPerM: 1.50,
      cachedInputPerM: 0.04,
      cacheMechanic: "automatic",
      batchFactor: 1,
      batchNote: "No model-specific batch discount verified; standard rates assumed.",
    },
    sourceUrl: "https://www.together.ai/models/muse-glimmer",
    priceCheckedAt: PRICING_CHECKED_AT,
    notes: "Together-hosted open model. Mid positioning is a judgment; test quality for your task.",
  },
  "inkling-2-small": {
    id: "inkling-2-small",
    provider: "together",
    name: "Inkling 2 Small",
    positioning: "small",
    contextK: 1000,
    pricing: {
      inputPerM: 0.3,
      outputPerM: 1.0,
      cachedInputPerM: 0.03,
      cacheMechanic: "automatic",
      batchFactor: 1,
      batchNote:
        "Together's 50% batch discount applies only to specific listed models; not published for this model, so 1.0x.",
    },
    sourceUrl: "https://www.together.ai/pricing",
    priceCheckedAt: PRICING_CHECKED_AT,
  },
  "qwen3.8-flash": {
    id: "qwen3.8-flash",
    provider: "together",
    name: "Qwen3.8 Flash",
    positioning: "small",
    contextK: 1000,
    pricing: {
      inputPerM: 0.15,
      outputPerM: 0.47,
      cacheMechanic: "none", // no cached-input rate shown on Together's page
      batchFactor: 1,
      batchNote:
        "Together's 50% batch discount applies only to specific listed models; not published for this model, so 1.0x.",
    },
    sourceUrl: "https://www.together.ai/pricing",
    priceCheckedAt: PRICING_CHECKED_AT,
    notes: "Open-weight Qwen model hosted by Together. No cached-input rate published.",
  },
} as const satisfies Record<string, ModelInfo>;

export type ModelId = keyof typeof MODELS;

export const MODEL_IDS = Object.keys(MODELS) as ModelId[];

export function getModel(id: ModelId): ModelInfo {
  return MODELS[id];
}

export function isModelId(value: string): value is ModelId {
  return value in MODELS;
}

export function modelsByProvider(provider: ProviderId): ModelInfo[] {
  return MODEL_IDS.map((id) => MODELS[id]).filter((m) => m.provider === provider);
}
