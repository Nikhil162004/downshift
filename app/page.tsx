import Link from "next/link";
import { MODEL_IDS, PROVIDERS, PROVIDER_IDS, PRICING_CHECKED_AT } from "@/lib/models";

function money(v: number) {
  return `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const SAMPLE = [
  { name: "Support bot", model: "GPT-6.3 Astra", now: 2120, next: 402 },
  { name: "Nightly ticket tagger", model: "GPT-6.1 Terra", now: 1426, next: 208 },
  { name: "Docs analyst", model: "Claude Sonnet 5.5", now: 4200, next: 987 },
];

export default function Home() {
  const sampleNow = SAMPLE.reduce((a, r) => a + r.now, 0);
  const sampleNext = SAMPLE.reduce((a, r) => a + r.next, 0);
  const sampleSave = sampleNow - sampleNext;

  return (
    <>
      {/* ───────────────────────────── HERO ───────────────────────────── */}
      <section className="relative bg-night text-paper overflow-hidden">
        <div className="hero-grain absolute inset-0" aria-hidden="true" />
        <div
          className="absolute -top-40 right-[-10%] h-[520px] w-[520px] rounded-full blur-3xl opacity-25"
          style={{ background: "radial-gradient(circle, #149a5c 0%, transparent 70%)" }}
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 pt-16 sm:pt-24 pb-16 sm:pb-20">
          <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-12 lg:gap-8 items-center">
            <div>
              <p className="inline-flex items-center gap-2 text-[12px] font-medium uppercase tracking-[0.16em] text-[#8fd3ab]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#149a5c]" aria-hidden="true" />
                Free cost audit · no login
              </p>
              <h1 className="mt-5 font-display text-[2.75rem] sm:text-6xl leading-[1.04] tracking-[-0.01em]">
                Find out what your
                <br />
                LLM bill <em className="text-[#8fd3ab]">should</em> be.
              </h1>
              <p className="mt-5 text-lg leading-relaxed text-[#c9c5ba] max-w-xl">
                Most teams send every request to a frontier model and never check. Describe your
                workload in plain English — get a defensible savings report in seconds.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/#analyze"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#149a5c] hover:bg-[#1aae6a] transition-colors px-5 py-3 text-[15px] font-semibold text-white"
                >
                  Analyze my spend — free
                  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9M8.5 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </Link>
                <Link
                  href="/r/demo"
                  className="inline-flex items-center gap-2 rounded-lg border border-[#3a4032] hover:border-[#5a6350] transition-colors px-5 py-3 text-[15px] font-medium text-paper"
                >
                  See a sample report
                </Link>
              </div>
              <p className="mt-5 text-[13px] text-[#8b877d]">
                {MODEL_IDS.length} models across {PROVIDER_IDS.length} providers · prices checked {PRICING_CHECKED_AT} · all math shown step by step
              </p>
            </div>

            {/* Savings card mock */}
            <div className="relative" aria-hidden="true">
              <div className="rounded-2xl border border-night-line bg-night-soft p-6 shadow-[0_24px_80px_-20px_rgba(0,0,0,0.6)] rotate-[1.2deg]">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.14em] text-[#8b877d]">
                  <span>Savings report</span>
                  <span className="rounded-full border border-night-line px-2 py-0.5">sample</span>
                </div>
                <div className="mt-5 grid grid-cols-3 gap-3">
                  <div>
                    <div className="text-[11px] uppercase tracking-wide text-[#8b877d]">Today</div>
                    <div className="tabular mt-1 text-2xl font-semibold text-paper">{money(sampleNow)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wide text-[#8b877d]">Optimised</div>
                    <div className="tabular mt-1 text-2xl font-semibold text-[#8fd3ab]">{money(sampleNext)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wide text-[#8b877d]">Saved / yr</div>
                    <div className="tabular mt-1 text-2xl font-semibold text-paper">{money(sampleSave * 12)}</div>
                  </div>
                </div>
                <div className="mt-6 space-y-3">
                  {SAMPLE.map((r) => (
                    <div key={r.name} className="rounded-xl bg-night border border-night-line px-3.5 py-3">
                      <div className="flex items-baseline justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium text-paper truncate">{r.name}</div>
                          <div className="text-[11px] text-[#8b877d]">{r.model}</div>
                        </div>
                        <div className="tabular text-right text-[13px] shrink-0">
                          <div className="text-[#8b877d] line-through decoration-[#5a6350]">{money(r.now)}</div>
                          <div className="text-[#8fd3ab] font-semibold">{money(r.next)}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-6 h-1.5 rounded-full bg-night-line overflow-hidden">
                  <div className="h-full w-[82%] rounded-full bg-gradient-to-r from-[#149a5c] to-[#8fd3ab]" />
                </div>
                <div className="mt-2 flex justify-between text-[11px] text-[#8b877d]">
                  <span>optimised spend is 82% lower</span>
                  <span>after 5 levers</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────── HOW IT WORKS ─────────────────────── */}
      <section id="analyze" className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20 scroll-mt-16">
        <div className="grid md:grid-cols-3 gap-4 sm:gap-6">
          {[
            {
              n: "01",
              t: "Describe your workload",
              d: "Plain English — “support bot on GPT-6.3 Astra, 40k chats a month…” — or fill in the form by hand. Nothing is stored until you choose to save.",
            },
            {
              n: "02",
              t: "Every lever, priced in order",
              d: "Model downgrade → smart routing → prompt caching → batch pricing → Meterline's 20% committed discount. No double-counting; each step prices only what's left.",
            },
            {
              n: "03",
              t: "A shareable report",
              d: "Headline numbers, per-line changes with a one-sentence reason, the top three alternatives per line, and a chart of what each lever contributes.",
            },
          ].map((s) => (
            <div key={s.n} className="rounded-xl border border-line bg-card p-6">
              <div className="font-mono text-[12px] text-brand font-medium">{s.n}</div>
              <h2 className="mt-3 text-lg font-semibold tracking-tight">{s.t}</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{s.d}</p>
            </div>
          ))}
        </div>

        <div className="mt-8">
          <Link
            href="/#analyze"
            className="inline-flex items-center gap-2 rounded-lg bg-ink text-paper hover:bg-brand-deep transition-colors px-5 py-3 text-[15px] font-semibold"
          >
            Start the free audit
          </Link>
          <span className="ml-4 text-sm text-ink-faint">Takes ~60 seconds. No login.</span>
        </div>
      </section>

      {/* ─────────────────────────── METHOD PREVIEW ────────────────────── */}
      <section id="method" className="border-y border-line bg-card scroll-mt-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-[12px] font-medium uppercase tracking-[0.16em] text-brand">Why you can trust the numbers</p>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl leading-tight tracking-[-0.01em]">
              Every price cites its source. Every recommendation cites its evidence.
            </h2>
          </div>
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { k: "6", l: "providers", s: "OpenAI, Anthropic, Google, Mistral, DeepSeek, Together" },
              { k: `${MODEL_IDS.length}`, l: "models priced", s: "flagship, mid-tier and smallest for each provider" },
              { k: "0", l: "LLM calls in the math", s: "the cost engine is deterministic code; the LLM only reads the description" },
              { k: "5", l: "levers, in order", s: "downgrade → routing → caching → batch → committed capacity" },
            ].map((c) => (
              <div key={c.l} className="rounded-xl border border-line bg-paper p-5">
                <div className="font-display text-4xl text-brand leading-none">{c.k}</div>
                <div className="mt-2 text-[13px] font-semibold uppercase tracking-wide text-ink">{c.l}</div>
                <div className="mt-1 text-[13px] leading-snug text-ink-faint">{c.s}</div>
              </div>
            ))}
          </div>
          <p className="mt-8 text-sm text-ink-faint max-w-3xl">
            Prices were read from official provider pricing pages on {PRICING_CHECKED_AT} — the list is in{" "}
            <code className="rounded bg-line/60 px-1.5 py-0.5 font-mono text-[12.5px]">PRICING_SOURCES.md</code>. Quality
            tiers are backed by the LMArena leaderboard snapshot of 2026-11-22 — the full matrix is in{" "}
            <code className="rounded bg-line/60 px-1.5 py-0.5 font-mono text-[12.5px]">MODEL_TIERS.md</code>.
          </p>
        </div>
      </section>

      {/* ─────────────────────────────── FAQ ───────────────────────────── */}
      <section id="faq" className="mx-auto max-w-3xl px-4 sm:px-6 py-14 sm:py-20 scroll-mt-16">
        <h2 className="font-display text-3xl sm:text-4xl tracking-[-0.01em]">Questions, answered plainly</h2>
        <div className="mt-8 space-y-3">
          {[
            {
              q: "Is my data stored?",
              a: "Your workload lines are saved only when you create a shareable report link or enter your email. Email, company, role and spend band are never on the public page — they live in a separate leads table. Without saving, everything stays in your browser.",
            },
            {
              q: "How accurate is this?",
              a: "The arithmetic is exact against published list prices — every rate is cited with a URL and the date checked (15 Dec 2026). Savings depend on your assumptions: the quality tiers come from arena rankings and the routing split is a stated per-task default you can read on the report.",
            },
            {
              q: "Where does the AI come in?",
              a: "One place only: turning your plain-English description into structured form fields, which you review and edit before anything is calculated. The cost engine itself is ordinary deterministic code — no LLM touches the math.",
            },
            {
              q: "Do I need to switch providers?",
              a: "No. Every recommendation can be applied within your current provider, and you keep the final choice — the report shows you the options ranked by monthly cost at your token shape.",
            },
            {
              q: "What is Meterline?",
              a: "Meterline sells committed-use LLM capacity at a discount and runs a routing gateway. This tool is free; if your savings are large, a 20% committed-capacity discount is applied on top, which is how Meterline gets involved.",
            },
          ].map((f) => (
            <details key={f.q} className="group rounded-xl border border-line bg-card px-5 py-4 open:shadow-sm">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                {f.q}
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="shrink-0 text-ink-faint transition-transform group-open:rotate-45"><path d="M7 2v10M2 7h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
              </summary>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* providers strip */}
      <section className="border-t border-line bg-paper">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 flex flex-wrap items-center gap-x-8 gap-y-3 text-[13px] text-ink-faint">
          <span className="uppercase tracking-[0.14em] text-[11px]">Providers covered</span>
          {PROVIDER_IDS.map((p) => (
            <span key={p} className="font-medium text-ink-soft">{PROVIDERS[p].name}</span>
          ))}
        </div>
      </section>
    </>
  );
}
