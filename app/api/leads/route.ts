import { readJsonLimited, RequestTooLarge, emailReportUrl } from "@/lib/server/request";
import { NextResponse } from "next/server";
import { z } from "zod";
import { workloadSchema } from "@/lib/workload";
import { analyzeWorkload, formatUsd } from "@/lib/engine";
import { getStore, isValidReportId, newReportId } from "@/lib/server/report-store";
import { sendReportEmail } from "@/lib/server/email";
import { clientIp, checkRateLimit, leadLimiter } from "@/lib/server/rate-limit";


const SPEND_BANDS = ["< $100", "$100–$1k", "$1k–$10k", "$10k–$50k", "$50k+"] as const;

const leadSchema = z.object({
  email: z.email().max(254),
  company: z.string().max(120).optional().or(z.literal("")),
  role: z.string().max(120).optional().or(z.literal("")),
  spendBand: z.enum(SPEND_BANDS).optional().or(z.literal("")),
  /** Either an existing report id, or the lines to create one from. */
  reportId: z.string().max(32).optional(),
  lines: z.array(z.unknown()).max(12).optional(),
  source: z.enum(["manual", "ai"]).optional(),
});

/**
 * POST /api/leads
 * - stores the lead (email, company, role, spend band) OUTSIDE the public report
 * - creates the report if one doesn't exist yet
 * - sends the transactional email with the report link
 */
export async function POST(req: Request) {
  const ip = clientIp(req.headers);
  const rl = await checkRateLimit("lead", ip, 5, leadLimiter);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many submissions from this address — try again later." },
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

  const parsed = leadSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return NextResponse.json(
      { error: issue?.path[0] === "email" ? "That email doesn't look right." : "Invalid form data." },
      { status: 400 },
    );
  }
  const lead = parsed.data;

  const store = getStore();
  let reportId: string | null = null;
  let reportUrl: string | null = null;
  let savingsLine = "Your LLM cost report is ready.";

  try {
    if (lead.reportId && isValidReportId(lead.reportId)) {
      const existing = await store.getReport(lead.reportId);
      if (existing) {
        reportId = existing.id;
        const report = analyzeWorkload(existing.lines);
        savingsLine = `We found ${formatUsd(report.monthlySavings)}/month (${formatUsd(report.annualSavings)}/year) in potential savings.`;
      }
    }

    if (!reportId && Array.isArray(lead.lines) && lead.lines.length > 0) {
      const workload = workloadSchema.safeParse({ lines: lead.lines });
      if (!workload.success) {
        return NextResponse.json({ error: "Workload data is invalid." }, { status: 400 });
      }
      reportId = newReportId();
      await store.saveReport({
        id: reportId,
        createdAt: new Date().toISOString(),
        lines: workload.data.lines,
        source: lead.source ?? "manual",
      });
      const report = analyzeWorkload(workload.data.lines);
      savingsLine = `We found ${formatUsd(report.monthlySavings)}/month (${formatUsd(report.annualSavings)}/year) in potential savings.`;
    }

    if (!reportId) {
      return NextResponse.json({ error: "Missing report." }, { status: 400 });
    }
    reportUrl = `/r/${reportId}`;

    await store.saveLead({
      reportId,
      email: lead.email.trim().toLowerCase(),
      company: lead.company?.trim() || undefined,
      role: lead.role?.trim() || undefined,
      spendBand: lead.spendBand || undefined,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("lead save failed", err);
    return NextResponse.json({ error: "Could not save your details right now — try again in a minute." }, { status: 503 });
  }

  // Email is best-effort: the lead is already stored and the link is returned.
  let emailSent = false;
  try {
    const result = await sendReportEmail({
      to: lead.email.trim(),
      reportUrl: emailReportUrl(reportUrl, req.url),
      savingsLine,
    });
    emailSent = result.sent;
  } catch (err) {
    console.error("email send failed", err);
  }

  return NextResponse.json({ ok: true, reportId, url: reportUrl, emailSent });
}
