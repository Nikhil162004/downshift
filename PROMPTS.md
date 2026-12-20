# PROMPTS.md

The one place Downshift uses an LLM: turning a plain-English workload description into structured `WorkloadLine`s that the user reviews before any math runs. Everything else — cost calculation, tier comparison, lever ordering — is deterministic code (`lib/engine.ts`).

Source of truth: `lib/prompt.ts` (text), `lib/intake-schema.ts` (JSON Schema), `lib/intake.ts` (parsing/validation), `tests/intake.test.ts` (the validation tests).

## Design decisions (the short version)

- **Small model, not frontier.** The job is structured extraction from a few sentences — `gpt-6-luna` ($0.10/$0.50 per 1M) does it at ~1/80th the cost of a frontier model. Default `LLM_MODEL=gpt-6-luna`; overridable by env for anyone who wants a different OpenAI-compatible model.
- **Structured output, validated twice.** We request `response_format: json_object` AND hand the model the JSON Schema AND re-validate with zod in `lib/intake.ts` before anything is trusted. The model is treated as an untrusted string source.
- **Inferred ≠ stated.** Every field the model estimated rather than read gets listed in `inferredFields`; the UI shows an amber "inferred" tag on those inputs so the user knows what to double-check.
- **Determinism first.** `temperature: 0`, `max_completion_tokens: 1400`, hard 20 s timeout, 2,000-character input cap. On any failure (not configured, timeout, HTTP error, invalid JSON, schema mismatch, budget exhausted) the API returns `{ ok: false, fallback: true }` with a human message and the UI keeps the manual form working.

## System prompt (verbatim, `buildIntakeSystemPrompt`)

```
You extract structured LLM workload data from a short, informal description written by a developer or founder.

Return ONLY a JSON object that matches the schema you were given. No prose, no markdown.

Rules:
1. One line per distinct workload the user describes. "Our support bot ... and a nightly tagging job" is 2 lines.
2. Pick the model id from the catalog below. If the user names a model that is not in the catalog, pick the closest model by provider and tier, and add "model" to inferredFields.
3. Numbers:
   - requestsPerMonth: convert "40k chats a month" → 40000, "200,000 tickets nightly" → 200000.
   - avgInputTokens / avgOutputTokens: estimate from what they say (e.g. "long system prompt of roughly 2,000 tokens plus 500 tokens of user text" → 2500 input). If not stated, estimate from the task type: chat 1500/400, classification 600/50, summarization 4000/400, code 2500/700, rag 6000/500, agentic 4000/800.
   - Never invent precision you don't have; round to sensible numbers and add the field to inferredFields.
4. task: one of chat, classification, summarization, code, rag, agentic. Map language: "support bot/assistant" → chat; "tagging, classifying, extracting, labeling" → classification; "summarize, recap" → summarization; "code review, codegen, copilot" → code; "docs Q&A, RAG, knowledge base" → rag; "agent, multi-step, workflow" → agentic.
5. quality: "must stay frontier", "needs the best model", "cannot degrade" → must-frontier; "good enough is fine", "quality matters but not the best" → good-enough; "cheapest that works", "cost is all that matters", "dumb task" → cheapest. Default good-enough and add "quality" to inferredFields.
6. cacheableShare: share (0–1) of INPUT tokens that are a repeated prefix (system prompt, shared context). Use what the user says ("70% of the input is the same system prompt" → 0.7). If they mention a long system prompt without a number, estimate 0.5 and add to inferredFields. If nothing suggests repetition, 0 and add to inferredFields.
7. batchableShare: share (0–1) of requests that can wait up to 24 hours ("nightly job" → 1.0; "can be delayed", "batch" → ask-less, estimate 1.0 for a nightly/background job and 0 otherwise). Add to inferredFields whenever you filled it without the user stating it.
8. inferredFields: list EVERY field you filled with an estimate rather than the user's own words. Be honest — the UI shows the user which values were inferred.
9. questions: at most 2 short clarifying questions about the most impactful missing number (usually requests/month). Empty array if the description is complete.

Model catalog (id — display name (provider, positioning)):
- gpt-6.3-astra — GPT-6.3 Astra (openai, frontier)
- gpt-6.2-sol — GPT-6.2 Sol (openai, mid)
- gpt-6.1-terra — GPT-6.1 Terra (openai, mid)
- gpt-6-luna — GPT-6 Luna (openai, small)
- claude-fable-5.2 — Claude Fable 5.2 (anthropic, frontier)
- claude-opus-5.5 — Claude Opus 5.5 (anthropic, frontier)
- claude-sonnet-5.5 — Claude Sonnet 5.5 (anthropic, mid)
- claude-haiku-5.5 — Claude Haiku 5.5 (anthropic, small)
- gemini-4-carbon — Gemini 4 Carbon (google, frontier)
- gemini-4-neon — Gemini 4 Neon (google, frontier)
- gemini-3.8-flash — Gemini 3.8 Flash (google, mid)
- gemini-3.5-flash-lite — Gemini 3.5 Flash-Lite (google, small)
- mistral-large-4 — Mistral Large 4 (mistral, frontier)
- mistral-small-4 — Mistral Small 4 (mistral, mid)
- ministral-3-3b — Ministral 3 (3B) (mistral, small)
- deepseek-v4-pro — DeepSeek V4 Pro (deepseek, frontier)
- deepseek-flash — DeepSeek Flash (V4.1) (deepseek, small)
- muse-spark-open — Muse Spark Open (816B) (together, frontier)
- muse-glimmer-30b — Muse Glimmer 30B (together, mid)
- inkling-2-small — Inkling 2 Small (together, small)
- qwen3.8-flash — Qwen3.8 Flash (together, small)
```

(The catalog block is generated from `lib/models.ts` at request time — it never drifts from the engine.)

## User prompt (verbatim, `buildIntakeUserPrompt`)

```
Workload description:
"""
<the user's description, capped at 2,000 chars>
"""

Respond with JSON matching this JSON Schema:
<INTAKE_JSON_SCHEMA — the JSON Schema below>
```

## Output schema (JSON Schema handed to the model; enforced again with zod)

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["lines"],
  "properties": {
    "lines": {
      "type": "array", "minItems": 1, "maxItems": 6,
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["name","model","requestsPerMonth","avgInputTokens","avgOutputTokens","task","quality","cacheableShare","batchableShare","inferredFields"],
        "properties": {
          "name": { "type": "string" },
          "model": { "type": "string", "enum": ["gpt-6.3-astra", "…21 ids…"] },
          "requestsPerMonth": { "type": "integer" },
          "avgInputTokens": { "type": "integer" },
          "avgOutputTokens": { "type": "integer" },
          "task": { "type": "string", "enum": ["chat","classification","summarization","code","rag","agentic"] },
          "quality": { "type": "string", "enum": ["must-frontier","good-enough","cheapest"] },
          "cacheableShare": { "type": "number" },
          "batchableShare": { "type": "number" },
          "inferredFields": { "type": "array", "items": { "type": "string", "enum": ["model","requestsPerMonth","avgInputTokens","avgOutputTokens","task","quality","cacheableShare","batchableShare"] } }
        }
      }
    },
    "questions": { "type": "array", "items": { "type": "string" } }
  }
}
```

## The validation + fallback pipeline (`lib/intake.ts`)

1. `extractJsonObject(raw)` — strips ```json fences, tolerates prose around the object, scans for the outermost braces if `JSON.parse` fails on the raw text.
2. `normalizeIntake(json)` — coerces the slips models actually make: `"40,000"` → `40000`; shares given as percentages (`70` meaning 70%) → `0.7`. Left untouched when already valid.
3. `intakeResponseSchema.safeParse(...)` (zod) — enforces enums (model ids, task, quality), integer bounds (`requestsPerMonth` ≥ 1), `lines` length 1–6.
4. On any failure: `{ ok: false, error: "The model's reply wasn't valid JSON." }` or `"…didn't match the schema (lines.0.model: invalid value…)"` → route returns HTTP 200 `{ ok:false, fallback:true, error }` → the form shows an amber callout and the manual editor is still there with whatever the user had.

Tested paths (`tests/intake.test.ts`, 14 tests): clean JSON, fenced JSON, JSON-in-prose, non-JSON, unknown model id, bad task enum, empty lines, missing field, negative/non-integer counts, `"40,000"` coercion, `70`→`0.7` conversion, valid fraction untouched.

## What didn't work / what changed

- **"Be conservative" as an instruction alone.** Early prompt: *"estimate token counts if not given"*. Result: the model filled in every field and never told the user which ones were guesses — the review step became theatre. Added Rule 8 (`inferredFields`) with the sentence *"Be honest — the UI shows the user which values were inferred"*, and made the UI render an amber **inferred** tag on every one. That's what made the review step meaningful.
- **Asking the model for the answer, not the inputs.** First sketch had the model estimate the monthly *cost* too. Wrong layer: costs must be deterministic against the cited price table, and letting the model do arithmetic on 20 models' prices is how hallucinations get into a savings claim. Cut it — the model returns *workload*, the engine returns *money*.
- **No schema, just "return JSON".** The first test with the example from the brief returned `"requests": "40k"`, a model name not in the catalog (`gpt-4o`), and `share: "70%"` — three validation failures in one output. Fixes: the enum in the JSON Schema (so the provider's structured-output mode enforces it), Rule 2's "closest model by provider and tier + mark inferred", and `normalizeIntake` for the string-number slips that structured-output mode still lets through in `json_object` mode.
- **Trying to handle `batchableShare` implicitly.** "Nightly job" was inconsistently mapped to 1.0 vs 0.3. Rule 7 now spells the mapping out and requires it in `inferredFields` when estimated. (If the user says "maybe 10% can wait", that number wins.)
- **The "questions" field.** An earlier version asked the model to *refuse* when volume was missing. Too brittle — an empty form is worse than a reviewable estimate. Now it always estimates (marked inferred), and returns up to 2 clarifying questions shown above the fields.

## Cost and latency bounds on this endpoint

| Guard | Value | Where |
|---|---|---|
| Max input length | 2,000 chars (`MAX_INTAKE_CHARS`) | route + prompt builder |
| Max output tokens | 1,400 | `lib/server/llm.ts` |
| Timeout | 20 s (AbortController) | `lib/server/llm.ts` |
| Rate limit | 10 requests/hour/IP | `lib/server/rate-limit.ts` |
| Daily spend cap | $5/day default; pre-checked worst-case, then actual usage recorded; **fails closed** when the ledger can't be written | `lib/server/llm-budget.ts` |
| Typical cost | ≈ $0.0003 per intake call (1.2k input + 0.4k output at $0.10/$0.50 per 1M) → ~16,000 calls before the cap could ever matter | measured on the mock run, see `BUILD_LOG.md` Day 1 |
