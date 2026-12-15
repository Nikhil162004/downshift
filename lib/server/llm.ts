import { buildIntakeSystemPrompt, buildIntakeUserPrompt, MAX_INTAKE_CHARS } from "@/lib/prompt";
import { checkBudget, recordSpend, callCostUsd } from "./llm-budget";

/**
 * Server-side LLM client for the intake endpoint.
 *
 * Provider-agnostic over the OpenAI-compatible /chat/completions shape, which
 * OpenAI, Anthropic (via the compat endpoint), Google (OpenAI-compat), Groq,
 * Together and OpenRouter all speak. Configure with env vars:
 *
 *   LLM_API_KEY        (required — the key never reaches the client)
 *   LLM_BASE_URL       default https://api.openai.com/v1
 *   LLM_MODEL          default gpt-6-luna   (the cheap model — intake needs no frontier)
 *   LLM_INPUT_USD_PER_M / LLM_OUTPUT_USD_PER_M  for the spend cap (defaults below)
 *   LLM_DAILY_CAP_USD  default 5
 *
 * The intake call is deliberately routed to a SMALL model: the task is
 * structured extraction, and the deterministic engine does all the math.
 * Everything here is bounded: max input chars, max output tokens, 20s timeout.
 */

const DEFAULT_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_MODEL = "gpt-6-luna";
/** gpt-6-luna list: $0.10 in / $0.50 out per 1M (defaults for the spend cap). */
const DEFAULT_INPUT_PER_M = 0.1;
const DEFAULT_OUTPUT_PER_M = 0.5;

const MAX_OUTPUT_TOKENS = 1400;
const TIMEOUT_MS = 20_000;

export type LlmFailureKind = "not-configured" | "budget" | "timeout" | "upstream" | "bad-response";

export interface LlmFailure {
  ok: false;
  kind: LlmFailureKind;
  message: string;
}

export interface LlmSuccess {
  ok: true;
  raw: string;
  usage: { inputTokens: number; outputTokens: number; costUsd: number };
}

export type LlmResult = LlmSuccess | LlmFailure;

export function llmConfigured(): boolean {
  return Boolean(process.env.LLM_API_KEY);
}

/** Rough token estimate for budget pre-checks (~4 chars/token, conservative). */
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 3.5);
}

export async function runIntakeCompletion(description: string): Promise<LlmResult> {
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      kind: "not-configured",
      message: "Plain-English intake isn't switched on in this deployment — use the manual form below.",
    };
  }
  const baseUrl = (process.env.LLM_BASE_URL ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  const model = process.env.LLM_MODEL ?? DEFAULT_MODEL;
  const inputPerM = Number(process.env.LLM_INPUT_USD_PER_M ?? DEFAULT_INPUT_PER_M);
  const outputPerM = Number(process.env.LLM_OUTPUT_USD_PER_M ?? DEFAULT_OUTPUT_PER_M);

  const system = buildIntakeSystemPrompt();
  const user = buildIntakeUserPrompt(description.slice(0, MAX_INTAKE_CHARS));

  // ── Spend cap: refuse BEFORE spending if worst case would breach today's cap.
  const worstCase = callCostUsd(
    estimateTokens(system + user),
    MAX_OUTPUT_TOKENS,
    inputPerM,
    outputPerM,
  );
  const budget = await checkBudget(worstCase);
  if (!budget.allowed) {
    return {
      ok: false,
      kind: "budget",
      message: `Today's LLM budget is used up (cap $${budget.capUsd}/day). The manual form below works exactly the same — nothing else is limited.`,
    };
  }

  // ── Call with a hard timeout.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        max_completion_tokens: MAX_OUTPUT_TOKENS,
        temperature: 0,
        response_format: { type: "json_object" },
      }),
    });
  } catch (err) {
    clearTimeout(timer);
    const aborted = err instanceof Error && err.name === "AbortError";
    return {
      ok: false,
      kind: aborted ? "timeout" : "upstream",
      message: aborted
        ? "The description reader timed out. Fill in the form manually below — it does the same math."
        : "Couldn't reach the description reader. The manual form below works without it.",
    };
  }
  clearTimeout(timer);

  if (!res.ok) {
    return {
      ok: false,
      kind: "upstream",
      message: `The description reader returned an error (${res.status}). The manual form below works without it.`,
    };
  }

  let payload: unknown;
  try {
    payload = await res.json();
  } catch {
    return { ok: false, kind: "bad-response", message: "The description reader returned a malformed response." };
  }

  const choice = (payload as { choices?: { message?: { content?: string } }[] }).choices?.[0];
  const content = choice?.message?.content;
  if (typeof content !== "string" || content.trim().length === 0) {
    return { ok: false, kind: "bad-response", message: "The description reader returned an empty answer." };
  }

  // ── Record actual spend (provider-reported usage when present).
  const usageRaw = (payload as { usage?: { prompt_tokens?: number; completion_tokens?: number } }).usage;
  const inputTokens = usageRaw?.prompt_tokens ?? estimateTokens(system + user);
  const outputTokens = usageRaw?.completion_tokens ?? estimateTokens(content);
  const costUsd = callCostUsd(inputTokens, outputTokens, inputPerM, outputPerM);
  const persisted = await recordSpend(costUsd);
  if (!persisted) {
    // Fail closed: if we can't account for spend, stop serving LLM calls.
    return {
      ok: false,
      kind: "budget",
      message: "Spend tracking is unavailable right now, so the AI intake is paused to stay inside the daily cap. The manual form below works.",
    };
  }

  return { ok: true, raw: content, usage: { inputTokens, outputTokens, costUsd } };
}
