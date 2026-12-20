import { readJsonLimited, RequestTooLarge } from "@/lib/server/request";
import { NextResponse } from "next/server";
import { workloadSchema } from "@/lib/workload";
import { analyzeWorkload } from "@/lib/engine";
import { getStore, isValidReportId, newReportId } from "@/lib/server/report-store";
import { clientIp, checkRateLimit, reportCreateLimiter } from "@/lib/server/rate-limit";


/**
 * POST /api/reports  { lines: WorkloadLine[], source: "manual"|"ai" }
 * Validates the workload, computes the report (deterministic), stores only the
 * workload lines, and returns { id, url }.
 */
export async function POST(req: Request) {
  const ip = clientIp(req.headers);
  const rl = await checkRateLimit("report", ip, 30, reportCreateLimiter);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many reports from this address. Try again later." },
      { status: 429, headers: { "retry-after": String(rl.retryAfterSeconds) } },
    );
  }

  let body: unknown;
  try {
    body = await readJsonLimited(req);
  } catch (error) {
    if (error instanceof RequestTooLarge) return NextResponse.json({ error: "Request too large." }, { status: 413 });
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const rawLines = (body as { lines?: unknown })?.lines;
  const source = (body as { source?: unknown })?.source === "ai" ? "ai" : "manual";
  const parsed = workloadSchema.safeParse({ lines: rawLines });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Workload data is invalid.", issues: parsed.error.issues.map((i) => i.message) },
      { status: 400 },
    );
  }

  // Sanity ceiling: refuse absurd volumes (protects analytics and share pages).
  const totalRequests = parsed.data.lines.reduce((a, l) => a + l.requestsPerMonth, 0);
  if (totalRequests > 2_000_000_000) {
    return NextResponse.json({ error: "Total request volume is unrealistically large." }, { status: 400 });
  }

  // Compute once on the server so an invalid line can never be stored.
  analyzeWorkload(parsed.data.lines);

  const id = newReportId();
  try {
    await getStore().saveReport({
      id,
      createdAt: new Date().toISOString(),
      lines: parsed.data.lines,
      source,
    });
  } catch (err) {
    console.error("report save failed", err);
    return NextResponse.json({ error: "Could not save the report right now." }, { status: 503 });
  }

  return NextResponse.json({ id, url: `/r/${id}` });
}

/** GET /api/reports?id=... → the stored report (or 404). */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const id = url.searchParams.get("id") ?? "";
  if (!isValidReportId(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const report = await getStore().getReport(id);
  if (!report) return NextResponse.json({ error: "Not found." }, { status: 404 });
  return NextResponse.json(report);
}
