# Downshift — find out what your LLM bill *should* be

**Downshift is a free LLM cost calculator from Meterline.** Describe your LLM workload in plain English (or fill in the form) and get an instant, defensible savings report: which cheaper models meet your quality bar, what prompt caching and batch pricing would save, and your total monthly and annual savings. It is built for the founding engineer or head of engineering at a 10–60 person SaaS company who shipped an LLM feature a year ago and never revisited the model choice.

![Landing page](docs/screenshots/01-landing-hero.png)

## Screenshots

| | |
|---|---|
| ![Analyze form](docs/screenshots/02-analyze-form.png) **/analyze** — plain-English intake above, structured lines below, live estimate in the rail. Drafts persist across reloads. | ![Report hero](docs/screenshots/03-report-hero.png) **/r/[id]** — headline numbers, band-aware copy, shareable link. |
| ![Full report](docs/screenshots/04-report-full.png) **Full report** — lever chart, per-line breakdowns, top-3 options, lead capture. | ![AI review](docs/screenshots/08-ai-review.png) **AI review step** — extracted fields with amber "inferred" tags to edit before any math. |
| ![Step-by-step waterfall](docs/screenshots/05-report-steps.png) **Step-by-step waterfall** — how each line's saving is built, in order, no double-counting. | ![Mobile](docs/screenshots/07-mobile-report.png) **Mobile** — the report on a phone. |

**Demo video:** `TODO — link to 2–3 minute Loom/YouTube walkthrough` *(to be recorded by the candidate; script: landing → describe workload → review inferred fields → report → copy share link → open /r/demo OG card → email capture)*

## Quick start

```bash
git clone https://github.com/Nikhil162004/downshift.git && cd downshift
npm install
npm run dev          # http://localhost:3000
```

No env vars are required to run locally: the manual form, the report page, the demo report (`/r/demo`), the OG image and all tests work out of the box (in-memory store, AI intake shows "not switched on" and the manual form carries on — which is the fallback working).

**Tests / CI locally:** `npm run test` (58 tests) · `npm run typecheck` · `npm run lint` · `npm run build` · or all at once: `npm run ci`.

### Environment variables (see `.env.example`)

| Variable | Needed for | Notes |
|---|---|---|
| `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` | AI plain-English intake | any OpenAI-compatible provider; default model `gpt-6-luna` |
| `LLM_INPUT_USD_PER_M`, `LLM_OUTPUT_USD_PER_M`, `LLM_DAILY_CAP_USD` | spend cap ledger | set explicit conservative upper-bound prices; global cap at most $5/day |
| `NEXT_PUBLIC_SITE_URL` | metadata + OG | e.g. `https://downshift.vercel.app` |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | durable storage | run `supabase/schema.sql` first |
| `REPORT_STORE_DIR` | file storage alternative | self-host with disk |
| `RESEND_API_KEY`, `EMAIL_FROM` | transactional email | best-effort; leads still save without it |

### Production readiness warning

This is a prototype, not yet ready to submit. AI intake now requires a Supabase-backed atomic global daily reservation capped at $5 and fails closed if it cannot reserve. The global cap is stricter than a per-visitor cap, but relies on correctly configured upper-bound prices, token accounting, and provider billing limits. The shared IP limiter also needs a trusted proxy that strips spoofed forwarding headers. The SQL functions and concurrency behavior have not yet been tested on a real Supabase project. A sample report was stored in Supabase, and a test email was delivered to the Resend account address. Resend still requires a verified domain to email other recipients. Verify provider billing safeguards, all prices and benchmarks before submission. Memory and file stores are for development only.

### Deploy

1. Push the repo to GitHub → import into **Vercel** (Next.js preset, no build changes needed).
2. Add the env vars above (at minimum `LLM_API_KEY` + a Supabase project with `supabase/schema.sql` applied).
3. Set `NEXT_PUBLIC_SITE_URL` to the production URL so OG images resolve absolutely.

> **Deployed URL:** https://downshift-nikhil162004s-projects.vercel.app

## Decisions (5 trade-offs, and why)

1. **Intake uses a configurable model, not an LLM for the calculations.** The live deployment uses NaraRouter’s `glm-5.3-flash-free`, which passed a small live extraction test. Its eligibility, limits and pricing may change; conservative budget reservations still apply. Trade-off accepted: slightly noisier extraction on bizarre phrasing, which the inferred-field review step exists to catch.
2. **The waterfall is order-dependent by design — and that order is tested.** Downgrade → routing → caching → batch → committed, each lever pricing only the residual the previous one left. The obvious alternative (sum independent lever savings) overstates savings by double-counting caching on models you just recommended replacing. The invariant `Σ lever savings = current − optimised` is asserted in `tests/engine.test.ts` for four fixture lines.
3. **`/analyze` is a client component with `localStorage` persistence; the report page is a server component.** Form state wants instant reactivity and draft persistence across reloads (a hard requirement); the report wants server-rendered HTML for SEO, OG metadata and shareability. Splitting along that line keeps the client bundle to one component (~50 KB) and keeps every number computed server-identically by the same pure functions.
4. **Leads live in a separate table from reports, so PII cannot leak into public links by accident.** "Strip email/company from the public version" is a filter someone can forget; a schema where the public page literally has no query for `leads` is a structure that can't forget. Trade-off: two writes on the lead path and an orphan report is possible if the lead insert fails — acceptable, since the report is public-safe anyway.
5. **The LLM output is validated twice (JSON Schema + zod) and every failure returns `{ok:false, fallback:true}` with HTTP 200, never a 5xx.** The brief requires the tool to still work with the AI turned off; a hard error on the intake path would make the whole form feel broken even though the calculator is fine. Trade-off: the client must read the `ok` flag instead of relying on status codes; the cost is one `if` and it buys a graceful fallback on every failure mode (no key, timeout, garbage JSON, schema mismatch, cap hit, rate limit).

---

## What's in the box

| File | What it is |
|---|---|
| `lib/models.ts` | 20 models · 6 providers · list prices checked 2026-12-15 · cache/batch mechanics |
| `lib/tiers.ts` | quality tiers per task type (LMArena 2026-11-22 backbone) + routing shares |
| `lib/engine.ts` | the deterministic cost waterfall |
| `lib/intake-schema.ts`, `lib/intake.ts`, `lib/prompt.ts` | LLM contract: schema, tolerant parse, prompt |
| `lib/server/` | shared rate limiter, $5/day budget reservation, report store (Supabase → file → memory), Resend email |
| `app/api/` | `/api/intake`, `/api/reports`, `/api/leads` |
| `app/` | landing, `/analyze`, `/r/[id]` report, `/r/[id]/opengraph-image` |
| `tests/` | 52 tests (engine 19 · intake 14 · schema/models 14 · server guards 5) — see `TESTS.md` |
| `docs/screenshots/` | the screenshots above |
| `scripts/` | `screenshots.mjs` (Playwright), `mock-llm.mjs` (mock upstream LLM; still requires the shared budget database) |

Docs the brief asks for, all at the repo root: `ARCHITECTURE.md` · `BUILD_LOG.md` · `RETRO.md` · `TESTS.md` · `PRICING_SOURCES.md` · `MODEL_TIERS.md` · `PROMPTS.md` · `GTM.md` · `UNIT_ECONOMICS.md` · `CUSTOMER_CONVERSATIONS.md` · `LANDING_COPY.md` · `METRICS.md`.

## The levers, in the order the report applies them

1. **Model downgrade** — cheapest model that clears the user's quality bar for that task.
2. **Smart routing** — a per-task share of easy requests goes to a cheaper small model; the rest stays.
3. **Prompt caching** — repeated prefix billed at the provider's real cache-read rate (write premium where charged).
4. **Batch / off-peak** — the share that can wait 24h, at the provider's published batch discount.
5. **Meterline committed capacity** — a flat 20% off the residual, applied last.

Every price cites an official pricing page (`PRICING_SOURCES.md`); every tier cites a leaderboard or provider doc (`MODEL_TIERS.md`); every prompt is in `PROMPTS.md`.

## Regenerating the screenshots

```bash
npm run build && npx next start -p 3100 &
node scripts/screenshots.mjs http://localhost:3100
```

## Test AI intake

AI intake needs a Supabase project with `supabase/schema.sql` applied, an API key, and explicit `LLM_INPUT_USD_PER_M` and `LLM_OUTPUT_USD_PER_M` upper bounds. Without these, it safely falls back to manual entry. `scripts/mock-llm.mjs` can stand in for the upstream LLM, but the shared budget database is still required.
