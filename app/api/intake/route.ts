import { NextResponse } from "next/server";
import { MAX_INTAKE_CHARS } from "@/lib/prompt";
import { parseIntakeResponse, describeFailure } from "@/lib/intake";
import { runIntakeCompletion } from "@/lib/server/llm";
import { clientIp, intakeLimiter } from "@/lib/server/rate-limit";
import { getBudgetSnapshot } from "@/lib/server/llm-budget";

export const maxDuration = 30;

/**
 * POST /api/intake  { description: string }
 *
 * The ONLY place an LLM is used. Converts plain English into structured
 * workload lines. Every failure path returns 200 with { ok: false, fallback: true }
 * so the UI can drop the user into the manual form without a scary error —
 * the calculator never depends on this endpoint succeeding.
 */
export async function POST(req: Request) {
  const ip = clientIp(req.headers);
  const rl = intakeLimiter.check(ip);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        ok: false,
        fallback: true,
        error: `Too many descriptions from this address. Try again in ${Math.ceil(rl.retryAfterSeconds / 60)} minutes — or just use the manual form below.`,
      },
      { status: 429, headers: { "retry-after": String(rl.retryAfterSeconds) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, fallback: true, error: "Invalid request body." }, { status: 400 });
  }

  const description = typeof (body as { description?: unknown })?.description === "string"
    ? ((body as { description: string }).description).trim()
    : "";

  if (description.length < 20) {
    return NextResponse.json(
      { ok: false, fallback: true, error: "Add a bit more detail — mention the model, volume or what the task does." },
      { status: 400 },
    );
  }
  if (description.length > MAX_INTAKE_CHARS) {
    return NextResponse.json(
      { ok: false, fallback: true, error: `Descriptions are capped at ${MAX_INTAKE_CHARS} characters — trim it down and retry.` },
      { status: 400 },
    );
  }

  const llm = await runIntakeCompletion(description);
  if (!llm.ok) {
    // llm.message already tells the user the manual form works — no extra text.
    return NextResponse.json({ ok: false, fallback: true, error: llm.message });
  }

  const parsed = parseIntakeResponse(llm.raw);
  if (!parsed.ok) {
    return NextResponse.json({
      ok: false,
      fallback: true,
      error: describeFailure(parsed.error),
    });
  }

  return NextResponse.json({
    ok: true,
    lines: parsed.data.lines,
    questions: parsed.data.questions,
  });
}

/** GET /api/intake → tiny status probe so the UI can say whether AI intake is on. */
export async function GET() {
  const budget = await getBudgetSnapshot();
  const configured = Boolean(process.env.LLM_API_KEY);
  return NextResponse.json({
    configured,
    budgetCapUsd: budget.capUsd,
    budgetSpentUsd: budget.spentUsd,
  });
}
