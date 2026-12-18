import type { Report, LineAnalysis } from "@/lib/engine";
import { formatUsd, formatUsdCompact } from "@/lib/engine";
import type { WorkloadLine } from "@/lib/workload";
import { LEVER_COLORS, LeverBarChart } from "./LeverBarChart";
import LeadForm from "./LeadForm";
import ShareButton from "./ShareButton";

const LEVER_SHORT: Record<string, string> = {
  downgrade: "Model downgrade",
  routing: "Smart routing",
  caching: "Prompt caching",
  batch: "Batch / off-peak",
  committed: "Committed capacity",
};

export function ReportView({
  report,
  reportId,
  lines,
  initialSave,
}: {
  report: Report;
  reportId?: string;
  lines: WorkloadLine[];
  initialSave?: boolean;
}) {
  const { band } = report;
  return (
    <div className="space-y-6">
      {initialSave && (
        <div role="status" className="rounded-xl border border-brand/40 bg-brand-tint px-4 py-3 text-[14px] leading-relaxed text-ink">
          <strong className="font-semibold text-brand">Report created.</strong> Copy the link to share it, or add your email
          below and we&apos;ll send it to you — your email never appears on the public page.
        </div>
      )}
      <div role="note" className="rounded-xl border border-amber-line bg-amber-soft px-4 py-3 text-[14px] leading-relaxed text-amber">
        <strong>Estimate, not a quote.</strong> Prices and model availability can change. Long-context tiers are modelled for the listed OpenAI models and Claude Haiku 5.5; other long-context, storage and provider fees may be missing. Check context limits, current provider prices and your own quality evaluations before switching models.
      </div>
      {/* ───────────────────── Headline card ───────────────────── */}
      <section
        aria-label="Headline savings"
        className={`relative overflow-hidden rounded-2xl ${band === "high" ? "bg-night text-paper" : "border border-line bg-card text-ink"}`}
      >
        {band === "high" && <div className="hero-grain absolute inset-0" aria-hidden="true" />}
        <div className="relative p-6 sm:p-9">
          <p className={`text-[11px] font-medium uppercase tracking-[0.16em] ${band === "high" ? "text-[#8fd3ab]" : "text-brand"}`}>
            {band === "high" ? "High-savings workload" : band === "efficient" ? "Already efficient" : "Savings report"}
          </p>
          <h1 className={`mt-3 font-display text-3xl sm:text-5xl leading-[1.05] tracking-[-0.01em] max-w-3xl ${band === "high" ? "text-paper" : "text-ink"}`}>
            {report.headline}
          </h1>
          <p className={`mt-4 max-w-2xl text-[15.5px] leading-relaxed ${band === "high" ? "text-[#c9c5ba]" : "text-ink-soft"}`}>
            {report.subhead}
          </p>

          <dl className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5">
            <Stat
              label="Current spend"
              value={formatUsd(report.currentMonthlyCost, { cents: false })}
              unit="/mo"
              tone={band === "high" ? "dark-muted" : "muted"}
            />
            <Stat
              label="Optimised spend"
              value={formatUsd(report.optimizedMonthlyCost, { cents: false })}
              unit="/mo"
              tone={band === "high" ? "light-green" : "green"}
            />
            <Stat
              label="Monthly savings"
              value={formatUsd(report.monthlySavings, { cents: false })}
              unit={`/mo · ${Math.round(report.savingsPercent)}%`}
              tone={band === "high" ? "light-green" : "green"}
            />
            <Stat
              label="Annual savings"
              value={formatUsd(report.annualSavings, { cents: false })}
              unit="/yr"
              tone={band === "high" ? "paper" : "ink"}
            />
          </dl>

          {reportId && (
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <ShareButton reportId={reportId} dark={band === "high"} />
            </div>
          )}
        </div>
      </section>

      {/* band-specific callouts */}
      {band === "high" && <MeterlineCallout report={report} />}
      {band === "efficient" && <EfficientCallout />}

      {/* ───────────────────── Lever chart ───────────────────── */}
      <section aria-labelledby="levers-heading" className="rounded-2xl border border-line bg-card p-6 sm:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="levers-heading" className="text-xl font-semibold tracking-tight">What each lever contributes</h2>
          <p className="text-[13px] text-ink-faint">per month · applied in order · no double-counting</p>
        </div>
        <LeverBarChart totals={report.leverTotals} />
        <ol className="mt-5 grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-[12.5px] text-ink-soft">
          {report.leverTotals.map((l, i) => (
            <li key={l.lever} className="flex items-start gap-2 rounded-lg border border-line bg-paper px-2.5 py-2">
              <span className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: LEVER_COLORS[l.lever] }} aria-hidden="true" />
              <span>
                <span className="font-semibold text-ink">{i + 1}. {LEVER_SHORT[l.lever]}</span>
                <span className="block tabular text-ink-soft">{formatUsd(l.saving)}/mo</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[13.5px] leading-relaxed text-ink-faint max-w-3xl">
          Each lever prices only what the previous one left on the table: the downgrade replaces the model first,
          routing splits traffic, caching and batch apply to the models actually in use afterwards, and Meterline&apos;s
          committed discount comes last on the remaining spend. A saving you&apos;d already captured isn&apos;t counted twice.
        </p>
      </section>

      {/* ───────────────────── Per-line breakdowns ───────────────────── */}
      <section aria-labelledby="lines-heading" className="space-y-4">
        <h2 id="lines-heading" className="sr-only">Per-line breakdown</h2>
        {report.lines.map((line) => (
          <LineCard key={line.lineId} line={line} />
        ))}
      </section>

      {/* ───────────────────── Lead capture ───────────────────── */}
      <LeadForm reportId={reportId} band={band} lines={lines} />

      {/* ───────────────────── Footnotes ───────────────────── */}
      <footer className="rounded-2xl border border-line bg-paper px-5 py-4 text-[12.5px] leading-relaxed text-ink-faint">
        <p>
          <strong className="font-semibold text-ink-soft">Assumptions.</strong> List prices checked 15 Dec 2026 from official provider pricing pages
          (see PRICING_SOURCES.md); Meterline committed capacity is a flat 20% off list; routing shares are per-task defaults (chat 30%, classification 60%,
          summarisation 40%, code 20%, RAG 30%, agentic 10%) — each line states what applies. Quality tiers come from the LMArena snapshot of 22 Nov 2026 and
          provider positioning (MODEL_TIERS.md). Estimates, not quotes.
        </p>
      </footer>
    </div>
  );
}

function Stat({
  label,
  value,
  unit,
  tone,
}: {
  label: string;
  value: string;
  unit: string;
  tone: "dark-muted" | "light-green" | "green" | "paper" | "ink" | "muted";
}) {
  const color =
    tone === "dark-muted" ? "text-[#b7b3a8]"
    : tone === "muted" ? "text-ink-soft"
    : tone === "light-green" ? "text-[#8fd3ab]"
    : tone === "green" ? "text-brand"
    : tone === "paper" ? "text-paper"
    : "text-ink";
  return (
    <div>
      <dt className={`text-[11px] font-medium uppercase tracking-[0.12em] ${tone === "dark-muted" ? "text-[#8b877d]" : "text-ink-faint"}`}>{label}</dt>
      <dd className={`tabular mt-1.5 text-3xl sm:text-[2.1rem] leading-none font-semibold tracking-tight ${color}`}>
        {value}
        <span className="ml-1.5 text-[13px] font-normal opacity-70">{unit}</span>
      </dd>
    </div>
  );
}

function MeterlineCallout({ report }: { report: Report }) {
  const committedMonthly = report.leverTotals.find((l) => l.lever === "committed")?.saving ?? 0;
  const committedAnnual = committedMonthly * 12;
  return (
    <section aria-label="Meterline committed capacity" className="rounded-2xl border-2 border-brand bg-brand-tint p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">At this spend, talk to Meterline</p>
          <h2 className="mt-2 font-display text-2xl sm:text-[2rem] leading-tight tracking-[-0.01em] text-ink">
            Your savings are big enough to capture more of them.
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
            The optimised plan above already includes Meterline&apos;s flat 20% committed-capacity discount —{" "}
            <span className="tabular font-semibold text-brand">{formatUsd(committedAnnual)}/yr</span> on top of the model,
            caching and batch savings. Meterline sells committed-use LLM capacity at a discount and runs the routing gateway,
            so the levers in this report can run through one contract.
          </p>
          <ul className="mt-4 space-y-1.5 text-[14px] text-ink-soft">
            <li className="flex gap-2"><Check /> 20% off list price on committed capacity, applied after every other lever</li>
            <li className="flex gap-2"><Check /> Routing gateway that sends each request to the cheapest model that meets your bar</li>
            <li className="flex gap-2"><Check /> A 20-minute call to walk through this report with the numbers in front of you</li>
          </ul>
        </div>
        <div className="rounded-xl border border-brand/30 bg-card p-5 w-full sm:w-64 shrink-0">
          <div className="text-[11px] uppercase tracking-[0.14em] text-ink-faint">Committed discount alone</div>
          <div className="tabular mt-2 text-3xl font-semibold text-brand">{formatUsd(committedAnnual, { cents: false })}<span className="text-sm font-normal text-ink-faint">/yr</span></div>
          <a
            href="#lead-form"
            className="mt-4 block rounded-lg bg-brand px-4 py-2.5 text-center text-[14.5px] font-semibold text-white hover:bg-brand-deep transition-colors"
          >
            Book a 20-minute call
          </a>
          <p className="mt-2 text-center text-[12px] text-ink-faint">Free report stays free — email optional</p>
        </div>
      </div>
    </section>
  );
}

function Check() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" className="mt-0.5 shrink-0 text-brand">
      <path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function EfficientCallout() {
  return (
    <section aria-label="Already efficient" className="rounded-2xl border border-line bg-card p-6 sm:p-7">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand" aria-hidden="true">
          <Check />
        </span>
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Honest verdict: there&apos;s little left to save here — and we won&apos;t invent savings.</h2>
          <p className="mt-1.5 text-[15px] leading-relaxed text-ink-soft">
            Under $50/month means no meaningful re-architecture is worth your time. The pricing changes that matter for
            your stack are provider price cuts and new model launches — we&apos;ll email you when it&apos;s worth re-running.
          </p>
        </div>
      </div>
    </section>
  );
}

export function LineBadge({ kind }: { kind: "better" | "warn" | "ok" }) {
  if (kind === "ok") return <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand">Already lean</span>;
  if (kind === "warn") return <span className="rounded-full bg-amber-soft px-2 py-0.5 text-[11px] font-semibold text-amber">Below your quality bar</span>;
  return <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand">Savings found</span>;
}

function LineCard({ line }: { line: LineAnalysis }) {
  const badgeKind: "better" | "warn" | "ok" = line.belowQualityBar ? "warn" : line.monthlySavings < 0.5 ? "ok" : "better";
  return (
    <article className="rounded-2xl border border-line bg-card p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h3 className="text-lg font-semibold tracking-tight">{line.name}</h3>
            <LineBadge kind={badgeKind} />
          </div>
          <p className="mt-1 text-[13.5px] text-ink-faint">
            {line.taskLabel} · quality bar: {line.quality.replace("-", " ")} · {formatUsd(line.currentMonthlyCost, { cents: false })}/mo today
          </p>
        </div>
        <div className="text-right">
          <div className="text-[11px] uppercase tracking-[0.12em] text-ink-faint">Saves</div>
          <div className="tabular text-2xl font-semibold text-brand">{formatUsdCompact(line.monthlySavings)}<span className="text-[13px] font-normal text-ink-faint">/mo</span></div>
        </div>
      </div>

      {/* current → recommended */}
      <div className="mt-5 grid md:grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="rounded-xl border border-line bg-paper px-4 py-3">
          <div className="text-[11px] uppercase tracking-[0.12em] text-ink-faint">Current</div>
          <div className="mt-1 text-[15px] font-semibold text-ink">{line.currentModelName}</div>
          <div className="tabular mt-0.5 text-[13px] text-ink-soft">{formatUsd(line.currentMonthlyCost)}/mo at list prices</div>
        </div>
        <div className="hidden md:flex items-center justify-center text-ink-faint" aria-hidden="true">
          <svg width="28" height="16" viewBox="0 0 28 16"><path d="M1 8h24M19 2.5L25.5 8 19 13.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </div>
        <div className="rounded-xl border border-brand/40 bg-brand-tint px-4 py-3">
          <div className="text-[11px] uppercase tracking-[0.12em] text-brand">Recommended</div>
          <div className="mt-1 text-[15px] font-semibold text-ink">
            {line.effectiveModelName}
            {line.routing.applied && line.routing.targetName && (
              <> <span className="font-normal text-ink-soft">+ {Math.round(line.routing.share * 100)}% on {line.routing.targetName}</span></>
            )}
          </div>
          <div className="tabular mt-0.5 text-[13px] text-ink-soft">
            {formatUsd(line.optimizedMonthlyCost)}/mo after all levers
          </div>
        </div>
      </div>

      {/* one-sentence reason */}
      <p className="mt-4 rounded-lg border-l-[3px] border-brand bg-brand-soft/50 px-3.5 py-2.5 text-[14.5px] leading-relaxed text-ink">
        {line.reason}
      </p>

      {/* lever steps */}
      <details className="mt-4 group">
        <summary className="cursor-pointer text-[13.5px] font-medium text-brand hover:text-brand-deep list-none flex items-center gap-1.5 [&::-webkit-details-marker]:hidden">
          <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true" className="transition-transform group-open:rotate-90"><path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
          Show how the {formatUsd(line.monthlySavings)} is built, step by step
        </summary>
        <ol className="mt-3 space-y-1.5">
          {line.steps.map((s, i) => (
            <li key={s.lever} className="flex items-baseline gap-3 rounded-lg border border-line bg-paper px-3 py-2 text-[13px]">
              <span className="tabular w-4 shrink-0 text-ink-faint">{i + 1}</span>
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: LEVER_COLORS[s.lever] }} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="font-semibold text-ink">{LEVER_SHORT[s.lever]}</span>
                <span className="block text-[12.5px] leading-snug text-ink-faint">{s.note}</span>
              </span>
              <span className={`tabular shrink-0 font-semibold ${s.saving > 0.005 ? "text-brand" : "text-ink-faint"}`}>
                −{formatUsd(s.saving)}
              </span>
            </li>
          ))}
        </ol>
      </details>

      {/* top three options */}
      <div className="mt-5">
        <h4 className="text-[13px] font-semibold uppercase tracking-[0.1em] text-ink-faint">Top three options for this line</h4>
        <div className="mt-2.5 overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[560px] text-left text-[13.5px]">
            <thead>
              <tr className="border-b border-line bg-paper text-[11px] uppercase tracking-[0.1em] text-ink-faint">
                <th scope="col" className="px-3.5 py-2.5 font-medium">Model</th>
                <th scope="col" className="px-3.5 py-2.5 font-medium">Tier for {line.taskLabel.toLowerCase()}</th>
                <th scope="col" className="px-3.5 py-2.5 font-medium text-right">Monthly cost</th>
                <th scope="col" className="px-3.5 py-2.5 font-medium">Trade-off</th>
              </tr>
            </thead>
            <tbody>
              {line.topOptions.map((opt) => (
                <tr key={opt.model} className={`border-b border-line last:border-0 ${opt.model === line.effectiveModel ? "bg-brand-tint" : ""}`}>
                  <td className="px-3.5 py-2.5 align-top">
                    <span className="font-medium text-ink">{opt.name}</span>
                    {opt.model === line.currentModel && <span className="ml-1.5 text-[11px] text-ink-faint">(current)</span>}
                    {opt.model === line.effectiveModel && opt.model !== line.currentModel && <span className="ml-1.5 text-[11px] font-medium text-brand">(recommended)</span>}
                  </td>
                  <td className="px-3.5 py-2.5 align-top text-ink-soft">{opt.tierLabel}</td>
                  <td className="tabular px-3.5 py-2.5 align-top text-right font-medium text-ink">
                    {formatUsd(opt.monthlyCost, { cents: false })}
                    {opt.deltaVsCurrent < -0.5 && (
                      <span className="block text-[11.5px] font-normal text-brand">−{formatUsd(Math.abs(opt.deltaVsCurrent), { cents: false })}</span>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 align-top text-[12.5px] leading-snug text-ink-soft max-w-[260px]">{opt.tradeoff}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </article>
  );
}
