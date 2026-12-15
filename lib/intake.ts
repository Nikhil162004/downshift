import { intakeResponseSchema, type IntakeResponse } from "./intake-schema";

/**
 * Parsing + validation of LLM output. Pure functions (no network) so they can
 * be unit-tested: every path the API route can hit is covered by tests.
 */

export type ParseResult =
  | { ok: true; data: IntakeResponse }
  | { ok: false; error: string };

/** Extract the first JSON object from a string (tolerates ```json fences and prose). */
export function extractJsonObject(raw: string): unknown | null {
  if (typeof raw !== "string") return null;
  let text = raw.trim();
  // Strip markdown code fences if present.
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) text = fence[1].trim();
  // Fast path
  try {
    return JSON.parse(text);
  } catch {
    // Fall through to brace scanning
  }
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

/** Coerce common LLM slips before schema validation (e.g. "40,000" strings). */
function coerceNumber(v: unknown): unknown {
  if (typeof v === "string") {
    const n = Number(v.replace(/[,_\s]/g, ""));
    if (Number.isFinite(n)) return n;
  }
  return v;
}

function coerceShares(v: unknown): unknown {
  const n = coerceNumber(v);
  if (typeof n === "number" && Number.isFinite(n) && n > 1 && n <= 100) return n / 100;
  return n;
}

export function normalizeIntake(data: unknown): unknown {
  if (typeof data !== "object" || data === null) return data;
  const obj = data as Record<string, unknown>;
  if (!Array.isArray(obj.lines)) return data;
  return {
    ...obj,
    lines: obj.lines.map((line) => {
      if (typeof line !== "object" || line === null) return line;
      const l = line as Record<string, unknown>;
      return {
        ...l,
        requestsPerMonth: coerceNumber(l.requestsPerMonth),
        avgInputTokens: coerceNumber(l.avgInputTokens),
        avgOutputTokens: coerceNumber(l.avgOutputTokens),
        cacheableShare: coerceShares(l.cacheableShare),
        batchableShare: coerceShares(l.batchableShare),
      };
    }),
  };
}

/**
 * Full pipeline: raw LLM text → validated IntakeResponse, or a structured error
 * that the UI turns into "we couldn't parse that — here's the manual form".
 */
export function parseIntakeResponse(raw: string): ParseResult {
  const json = extractJsonObject(raw);
  if (json === null) {
    return { ok: false, error: "The model's reply wasn't valid JSON." };
  }
  const normalized = normalizeIntake(json);
  const parsed = intakeResponseSchema.safeParse(normalized);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const path = first?.path?.join(".") ?? "response";
    return { ok: false, error: `The model's JSON didn't match the schema (${path}: ${first?.message ?? "invalid"}).` };
  }
  return { ok: true, data: parsed.data };
}

/**
 * Human-readable summary of why an intake failed, for logs and the UI.
 */
export function describeFailure(error: string): string {
  return `${error} You can fill in the workload manually below — the calculator works identically either way.`;
}
