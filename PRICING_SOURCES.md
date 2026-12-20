# PRICING_SOURCES.md

Every price in `lib/models.ts`, with the official URL it came from and the date it was checked. All rates are USD per 1M tokens, Standard/list tier, as of **2026-12-15**.

Format (per the brief):

```
## Provider
- <model>: input $X / output $Y per 1M tokens — <pricing URL> — checked YYYY-MM-DD
- Prompt caching: write $X / read $Y per 1M tokens — <URL> — checked YYYY-MM-DD
```

---

## Anthropic

Source: https://platform.claude.com/docs/en/about-claude/pricing

- Claude Fable 5.2: input $8.00 / output $40.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-15
- Claude Opus 5.5: input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-15
- Claude Sonnet 5.5: input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-15
- Claude Haiku 5.5: input $0.10 / output $0.50 per 1M tokens (prompts up to 100k tokens; 5× above that) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-15
- Prompt caching: write = 1.25× base input (5-minute TTL) → Fable 5.2 $10.00, Opus 5.5 $5.00, Sonnet 5.5 $2.50, Haiku 5.5 $0.125; read = $0.20 / $0.20 / $0.10 / $0.01 for Fable / Opus / Sonnet / Haiku respectively — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-15
- Batch API: 50% off input and output tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-15

Model in the engine: `cacheMechanic: "explicit"` (writes cost 1.25×), `batchFactor: 0.5`.

## OpenAI

Source: https://developers.openai.com/api/docs/pricing

- GPT-6.3 Astra: input $8.00 / output $40.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-15
- GPT-6.2 Sol: input $2.00 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-15
- GPT-6.1 Terra: input $1.00 / output $5.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-15
- GPT-6 Luna: input $0.10 / output $0.50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-15
- Prompt caching: cached input = $0.40 / $0.10 / $0.05 / $0.01 (5% of input except Luna at 10%; 30-minute writes are 1.25× input) — https://developers.openai.com/api/docs/pricing — checked 2026-12-15
- Batch API: $4.00/$20.00 (Astra), $1.00/$5.00 (Sol), $0.50/$2.50 (Terra), $0.05/$0.25 (Luna) → 50% off — https://developers.openai.com/api/docs/pricing — checked 2026-12-15

Model in the engine: `cacheMechanic: "explicit"` models write charges at one write per ten requests, `batchFactor: 0.5`. (Fast mode at 2× and Ultrafast at 3× are deliberately excluded — standard tier only.)

## Google (Gemini)

Source: https://ai.google.dev/gemini-api/docs/pricing

- Gemini 4 Carbon: input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- Gemini 4 Neon: input $3.00 / output $15.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- Gemini 3.8 Flash: input $0.75 / output $3.75 per 1M tokens — **promotional through 2026-12-31; list becomes $1.50 / $7.50 on 2027-01-01** — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- Gemini 3.5 Flash-Lite: input $0.30 / output $2.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- Prompt caching: $0.20 (Carbon), $0.15 (Neon) — implicit caching only, explicit not supported; $0.075 (3.8 Flash, promo; $0.15 from 2027-01-01); $0.03 (Flash-Lite) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15
- Batch API: 50% cost reduction — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-15

Model in the engine: `cacheMechanic: "automatic"` for 4 Carbon / 4 Neon / 3.8 Flash (0.05× read), `"explicit"` for 3.5 Flash-Lite; `batchFactor: 0.5`. Note: from 2027-01-12 cache writes on Gemini 4 cost 1.25× base input — re-check then.

## Mistral

Source: https://docs.mistral.ai/inference/pricing

- Mistral Large 4: input $0.70 / output $2.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-15
- Mistral Small 4: input $0.15 / output $0.60 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-15
- Ministral 3 (3B): input $0.10 / output $0.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-15
- Prompt caching: cached input $0.07 (Large 4). Mistral's pricing page shows "–" for Small 4 and Ministral (no cache rate published) → engine treats those as `cacheMechanic: "none"` — https://docs.mistral.ai/inference/pricing — checked 2026-12-15
- Batch: "Batch processing, for high-volume work, reduces the price by 50%, and cached input tokens reduce input cost by up to 90% for repeated prompts" — https://mistral.ai/pricing (API pricing FAQ) — checked 2026-12-15

Model in the engine: `batchFactor: 0.5`; Large 4 `cacheMechanic: "automatic"`, Small 4 and Ministral 3B `"none"`.

## DeepSeek

Source: https://api-docs.deepseek.com/quick_start/pricing

- DeepSeek V4 Pro: input $1.32 / output $3.96 per 1M tokens (peak, cache miss) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-15
- DeepSeek Flash (V4.1 Flash): input $0.30 / output $1.20 per 1M tokens (peak, cache miss) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-15
- Prompt caching (cache hit): V4 Pro $0.044, Flash $0.006 per 1M tokens (peak) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-15
- Off-peak: **all rates are exactly half** outside 01:00–04:00 and 06:00–10:00 UTC, Mon–Fri, excluding Chinese public holidays — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-15

Model in the engine: list prices are the PEAK rates (conservative). DeepSeek has no async batch API; its off-peak 50% discount is modelled as `batchFactor: 0.5` (batch/off-peak lever) — flagged in the lever note. `cacheMechanic: "automatic"`.

## Together AI (open-weight models, hosted)

Source: https://www.together.ai/pricing (Serverless Inference, non-US, non-Fast rows)

- Muse Spark Open 816B A42B: input $1.25 / output $4.25 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-15
- Inkling 2 Small: input $0.30 / output $1.00 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-15
- Qwen3.8 Flash: input $0.15 / output $0.47 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-15
- Prompt caching: cached input $0.15 (Muse Spark Open), $0.03 (Inkling 2 Small); no cached rate shown for Qwen3.8 Flash → `"none"` — https://www.together.ai/pricing — checked 2026-12-15
- Batch: Together advertises "up to 50%" but only for specific listed models (e.g. whisper-large-v3 and parakeet-tdt-0.6b-v3); docs say "models not listed run at standard rates". None of our three models is on the listed set → `batchFactor: 1` (no discount assumed) — https://www.together.ai/pricing and https://docs.together.ai/docs/batch-inference — checked 2026-12-15

Note: Together's catalog changes weekly (new open-weight models appear as they are released); these three were the current flagship / small / value open-weight entries on check day.

---

## How the engine maps a provider's pricing rules

| Rule | Where it lives |
|---|---|
| Cached-input rate ($/1M) | `ModelPricing.cachedInputPerM` |
| Cache-write premium (where priced, typically 1.25×) | `ModelPricing.cacheWritePerM` + `CACHE_WRITES_EVERY_N_REQUESTS = 10` in `lib/engine.ts` |
| `cacheMechanic`: `automatic` / `explicit` / `none` | `ModelPricing.cacheMechanic` — read-through fees only exist when a cached rate is published |
| Batch / off-peak multiplier | `ModelPricing.batchFactor` (0.5 = 50% off, 1 = no discount) |
| Meterline committed capacity | Flat 20% off the optimised residual, applied last — `METERLINE_DISCOUNT = 0.2` |

## Deliberately excluded
- OpenAI Fast (2×) and Ultrafast (3×) tiers, Priority/Flex processing, regional-processing uplifts (10%), FedRAMP uplifts, and private-inference (+40%) — the tool models the standard list tier only.
- Anthropic 1-hour cache writes (2×) — engine assumes the 5-minute TTL cache.
- Gemini cache storage fees ($0.50–$1.00 per 1M tokens/hour) — noted but not costed; for a hot prefix the storage fee is small relative to reads, and storage depends on TTL chosen at runtime.
- Embeddings, audio, image, video, OCR, search-tool and other non-text-LLM pricing.

## Re-checking these
`PRICING_CHECKED_AT` is exported from `lib/models.ts`; a unit test (`tests/schema-and-models.test.ts`) asserts every model's `priceCheckedAt` equals it, so the docs and the engine can't silently drift. Re-run the model: `npm run test -- schema-and-models`.

## Long-context and routing audit

The engine applies OpenAI long-context rates when average input exceeds 272,000 tokens: input and cache read are 2×, output is 1.5×. Claude Haiku 5.5 rates are 5× above 100,000 input tokens, including cache reads and writes. Thresholds are applied to the average request, so a mixed distribution straddling a threshold may still differ from the estimate. Other model-specific long-context charges and cache storage fees have not been comprehensively modelled; check the official source for the actual workload. Batch savings are computed per routed segment after its own cache saving, not apportioned by request share.

Mistral's official catalog now also lists Mistral 5 Nano and Flash; their availability, tier positioning and benchmark evidence must be evaluated before adding them. This is a partial audit, not a claim that all model tiers, prices or cache and batch eligibility have been independently verified.

## Context-window corrections

Anthropic documents a 1M-token context window for Fable 5.2, Opus 5.5, Sonnet 5.5 and Haiku 5.5: https://platform.claude.com/docs/en/models/opus-5-5/overview. Mistral Large 4 is listed with a 1M-token context window: https://docs.mistral.ai/models/mistral-large-4-0. These catalog values do not independently validate request input/output limits or suitability. Further corrections: OpenAI models list 1.05M; Ministral 3 3B lists 256K; Together lists 1M for Muse Spark Open, Inkling 2 Small and Qwen3.8 Flash. Context is not the same as the maximum input or output size.

OpenAI lists 30-minute cache writes at 1.25× standard input, including on default prompt caching. We estimate one write per ten requests; actual cache hit and write rates vary. See https://developers.openai.com/api/docs/guides/prompt-caching and https://developers.openai.com/api/docs/pricing. Extended retention is excluded.

## Minimum cacheable prefixes

The estimator uses average input tokens multiplied by the repeated-prefix share as an approximation to prefix length. It suppresses savings below published minimums of 1,024 tokens for the listed OpenAI GPT-6 models, 512 for the listed Claude 5 models, and 4,096 for Gemini 4 Carbon, 4 Neon and 3.8 Flash. Sources: https://developers.openai.com/api/docs/guides/prompt-caching, https://platform.claude.com/docs/en/build-with-claude/prompt-caching and https://ai.google.dev/gemini-api/docs/caching. Minimums for remaining models are not yet verified. Actual cache eligibility and hits depend on tokenization, prefix matching, request timing and provider behavior.

Mistral states cache hits use 64-token blocks and cannot occur for prompts under 64 tokens; the estimator uses a conservative 64-token shared-prefix minimum for Mistral Large 4. Actual hits are block-aligned, depend on the request prefix and cache availability, and may require a stable prompt cache key: https://docs.mistral.ai/inference/conversations/advanced/prompt-caching.

## Additional billing and change checks

- NaraRouter's [documentation](https://router.bynara.id/docs) describes per-class free quotas and paid requests drawing from balance; its [pricing page](https://router.bynara.id/pricing) lists per-token rates even for GLM 5.3 Flash Free. Exact account quota, balance, hard billing limit and overage behavior remain unverified. The application's $5 reservation is not a provider-side guarantee.
- Google's [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing) states that Gemini 3.8 Flash's promotional token rates end December 31, 2026; the higher listed rates begin January 1, 2027. The catalog does not automatically change with the calendar; recheck and update before relying on estimates after that date.
- OpenAI's [pricing](https://developers.openai.com/api/docs/pricing) lists GPT-6.3 Astra standard short-context input/output rates of $8/$40 per million and higher rates above 272,000 input tokens. This spot check is not a complete verification of every model, tier, benchmark, or price.

- DeepSeek [model details](https://api-docs.deepseek.com/quick_start/pricing) lists only DeepSeek Flash and V4 Pro directly, not a distinct mid-tier model; the DeepSeek catalog does not fully meet the brief’s three-model-per-provider wording. Together coverage includes Muse Glimmer 30B as a provisional mid-tier choice. Do not invent model variants to fill the gap.

- Together Muse Glimmer 30B: input $0.35, cached input $0.04, output $1.50 per 1M tokens; context 131,072 tokens ([Together model page](https://www.together.ai/models/muse-glimmer)). The app conservatively models a 131,000-token context and does not assume an unverified batch discount.
