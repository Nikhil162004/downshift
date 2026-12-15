import { MODELS, MODEL_IDS } from "./models";
import { TASK_TYPES } from "./tiers";
import { INTAKE_JSON_SCHEMA } from "./intake-schema";

/**
 * The plain-English intake prompt. The full text (plus the JSON schema and the
 * reasoning behind it) is documented in PROMPTS.md.
 */

export const MAX_INTAKE_CHARS = 2000;

function catalogForPrompt(): string {
  return MODEL_IDS.map((id) => {
    const m = MODELS[id];
    return `- ${id} — ${m.name} (${m.provider}, ${m.positioning})`;
  }).join("\n");
}

export function buildIntakeSystemPrompt(): string {
  return `You extract structured LLM workload data from a short, informal description written by a developer or founder.

Return ONLY a JSON object that matches the schema you were given. No prose, no markdown.

Rules:
1. One line per distinct workload the user describes. "Our support bot ... and a nightly tagging job" is 2 lines.
2. Pick the model id from the catalog below. If the user names a model that is not in the catalog, pick the closest model by provider and tier, and add "model" to inferredFields.
3. Numbers:
   - requestsPerMonth: convert "40k chats a month" → 40000, "200,000 tickets nightly" → 200000.
   - avgInputTokens / avgOutputTokens: estimate from what they say (e.g. "long system prompt of roughly 2,000 tokens plus 500 tokens of user text" → 2500 input). If not stated, estimate from the task type: chat 1500/400, classification 600/50, summarization 4000/400, code 2500/700, rag 6000/500, agentic 4000/800.
   - Never invent precision you don't have; round to sensible numbers and add the field to inferredFields.
4. task: one of ${TASK_TYPES.join(", ")}. Map language: "support bot/assistant" → chat; "tagging, classifying, extracting, labeling" → classification; "summarize, recap" → summarization; "code review, codegen, copilot" → code; "docs Q&A, RAG, knowledge base" → rag; "agent, multi-step, workflow" → agentic.
5. quality: "must stay frontier", "needs the best model", "cannot degrade" → must-frontier; "good enough is fine", "quality matters but not the best" → good-enough; "cheapest that works", "cost is all that matters", "dumb task" → cheapest. Default good-enough and add "quality" to inferredFields.
6. cacheableShare: share (0–1) of INPUT tokens that are a repeated prefix (system prompt, shared context). Use what the user says ("70% of the input is the same system prompt" → 0.7). If they mention a long system prompt without a number, estimate 0.5 and add to inferredFields. If nothing suggests repetition, 0 and add to inferredFields.
7. batchableShare: share (0–1) of requests that can wait up to 24 hours ("nightly job" → 1.0; "can be delayed", "batch" → ask-less, estimate 1.0 for a nightly/background job and 0 otherwise). Add to inferredFields whenever you filled it without the user stating it.
8. inferredFields: list EVERY field you filled with an estimate rather than the user's own words. Be honest — the UI shows the user which values were inferred.
9. questions: at most 2 short clarifying questions about the most impactful missing number (usually requests/month). Empty array if the description is complete.

Model catalog (id — display name (provider, positioning)):
${catalogForPrompt()}`;
}

export function buildIntakeUserPrompt(description: string): string {
  return `Workload description:\n"""\n${description.slice(0, MAX_INTAKE_CHARS)}\n"""\n\nRespond with JSON matching this JSON Schema:\n${JSON.stringify(INTAKE_JSON_SCHEMA)}`;
}
