"use client";

import { useState, type FormEvent } from "react";
import type { SavingsBand } from "@/lib/engine";
import type { WorkloadLine } from "@/lib/workload";

const SPEND_BANDS = ["< $100", "$100–$1k", "$1k–$10k", "$10k–$50k", "$50k+"] as const;

/**
 * Email capture after results (never before). Optional company / role / spend band.
 * On success the report is saved (if it wasn't already) and a transactional email
 * with the link is sent. For high-savings reports the same form doubles as the
 * "book a call" path.
 */
export default function LeadForm({
  reportId,
  band,
  lines,
}: {
  reportId?: string;
  band: SavingsBand;
  lines?: WorkloadLine[];
}) {
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState("");
  const [state, setState] = useState<"idle" | "submitting" | "done" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [savedUrl, setSavedUrl] = useState<string | null>(null);

  const highSavings = band === "high";

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setState("submitting");
    setMessage(null);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          company: company.trim() || undefined,
          role: role.trim() || undefined,
          spendBand: spendBand || undefined,
          reportId: reportId ?? undefined,
          lines: reportId ? undefined : lines,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; url?: string; error?: string; emailSent?: boolean };
      if (!res.ok || !data.ok) {
        setState("error");
        setMessage(data.error ?? "Couldn't save your details — try again.");
        return;
      }
      setState("done");
      setSavedUrl(data.url ?? null);
      setMessage(
        data.emailSent
          ? "Check your inbox — the report link is on its way."
          : "Your report is saved, but we couldn't send the email. Use the link below to return to it.",
      );
    } catch {
      setState("error");
      setMessage("Network error — try again.");
    }
  }

  if (state === "done") {
    return (
      <section id="lead-form" aria-label="Report saved" className="rounded-2xl border border-brand/40 bg-brand-tint p-6 sm:p-8">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-white" aria-hidden="true">
            <svg width="15" height="15" viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-ink">Saved — your report has a permanent link.</h2>
            <p className="mt-1 text-[14.5px] leading-relaxed text-ink-soft">{message}</p>
            {savedUrl && (
              <p className="mt-2 text-[14px]">
                <a href={savedUrl} className="font-medium text-brand underline underline-offset-4 hover:text-brand-deep">{window.location.origin}{savedUrl}</a>
              </p>
            )}
            {highSavings && (
              <p className="mt-3 text-[14.5px] leading-relaxed text-ink-soft">
                <strong className="font-semibold text-ink">Next step for a workload this size:</strong> a 20-minute call with Meterline
                to lock in committed capacity at 20% off list. Reply to the email and we&apos;ll find a time.
              </p>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="lead-form" aria-labelledby="lead-heading" className="rounded-2xl border border-line bg-card p-6 sm:p-8 scroll-mt-20">
      <div className="max-w-2xl">
        <h2 id="lead-heading" className="text-xl font-semibold tracking-tight">
          {highSavings ? "Save this report — and talk to Meterline about the 20%" : "Keep this report"}
        </h2>
        <p className="mt-1.5 text-[15px] leading-relaxed text-ink-soft">
          {highSavings
            ? "Enter your email to save the report and get the link. At this savings level, Meterline will follow up to show you how committed capacity captures more of it."
            : "Enter your email and we'll send you the report link. Optional details help us tailor what we send — nothing is required beyond the email."}
        </p>
      </div>

      <form onSubmit={onSubmit} className="mt-5 grid sm:grid-cols-2 gap-x-4 gap-y-4" noValidate>
        <div className="sm:col-span-2 sm:max-w-md">
          <label htmlFor="lead-email" className="text-[12.5px] font-medium text-ink-soft">Email <span aria-hidden="true">*</span></label>
          <input
            id="lead-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="mt-1.5 w-full rounded-lg border border-line-strong bg-paper px-3.5 py-2.5 text-[14.5px] text-ink placeholder:text-ink-faint focus:border-brand focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="lead-company" className="text-[12.5px] font-medium text-ink-soft">Company <span className="text-ink-faint">(optional)</span></label>
          <input
            id="lead-company"
            type="text"
            autoComplete="organization"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-line-strong bg-paper px-3.5 py-2.5 text-[14.5px] text-ink focus:border-brand focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="lead-role" className="text-[12.5px] font-medium text-ink-soft">Role <span className="text-ink-faint">(optional)</span></label>
          <input
            id="lead-role"
            type="text"
            autoComplete="organization-title"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="e.g. CTO, ML lead, founder"
            className="mt-1.5 w-full rounded-lg border border-line-strong bg-paper px-3.5 py-2.5 text-[14.5px] text-ink placeholder:text-ink-faint focus:border-brand focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="lead-spend" className="text-[12.5px] font-medium text-ink-soft">Monthly LLM spend <span className="text-ink-faint">(optional)</span></label>
          <select
            id="lead-spend"
            value={spendBand}
            onChange={(e) => setSpendBand(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-line-strong bg-paper px-3.5 py-2.5 text-[14.5px] text-ink focus:border-brand focus:outline-none"
          >
            <option value="">Select a range…</option>
            {SPEND_BANDS.map((b) => (
              <option key={b} value={b}>{b} / month</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2 flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={state === "submitting" || !email.trim()}
            className="rounded-lg bg-ink px-5 py-2.5 text-[14.5px] font-semibold text-paper hover:bg-brand-deep transition-colors disabled:opacity-60"
          >
            {state === "submitting" ? "Sending…" : highSavings ? "Save report & book a call" : "Email me the report link"}
          </button>
          <p className="text-[12.5px] text-ink-faint">Public link hides your email and company — always.</p>
        </div>
      </form>

      {state === "error" && message && (
        <p role="alert" className="mt-3 text-[13.5px] text-danger">{message}</p>
      )}
    </section>
  );
}
