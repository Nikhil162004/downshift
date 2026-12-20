# BUILD_LOG.md

> **Evidence note.** Entries below summarize work visible in git history and verified deployment activity. All hours below require the candidate’s verification; commit history does not establish personal time worked.

## Day 1 — 2026-12-15
**Hours worked:** Not confirmed; candidate to fill from actual records.
**Shipped today:** The whole MVP skeleton end-to-end. `lib/models.ts` (20 models, 6 providers, Dec-2026 list prices read from official pages) + `lib/tiers.ts` (tier matrix per task, LMArena 2026-11-22 backbone) + `lib/engine.ts` (5-lever waterfall: downgrade → routing → caching → batch → committed; invariant Σ savings = current − optimised) + zod intake schema + prompt + tolerant JSON parser + `/api/intake` (rate limit 10/hr/IP, $5/day ledger, 20s timeout, fallback), `/api/reports`, `/api/leads` (lead + email), `/analyze` form with localStorage draft + inferred badges, `/r/[id]` report page with lever chart + lead form, `/r/[id]/opengraph-image` (Satori PNG), 47 tests green, CI workflow, Supabase schema. Commits: `637b4f0` scaffold → `6033fdb` catalog → `4e41674` engine → `1d26e41` intake → `6b478c5` server → `ba81ab7` api → `021eabd` ui → `bc7decb` tests → `0ff858b` ci → docs.
**Learned:** (1) In Next App Router each route handler gets its own module graph — a module-level in-memory store is *per route*, not per process; fixed by pinning the singleton to `globalThis`. (2) A 1M-requests × 1k-token caching test I wrote expected $7.60 and the engine's $7,600 was right — units slip (per-1M tokens vs per-token) is the easiest way to ship a wrong savings number; recompute independently in the test body. (3) Satori (OG images) fails on any multi-child div without explicit `display:flex`. (4) `create-next-app@16` ships `cacheComponents: true` which forbids `export const runtime = "nodejs"` on routes — removed the exports rather than the flag, kept the Tailwind turbopack loader rule.
**Stuck on:** (for the candidate) CUSTOMER_CONVERSATIONS.md needs 3 real 10–15 minute calls. Git history needs commits on at least five distinct days; future entries must reflect real work.
**Tomorrow:** Run the 3 customer calls; measure Lighthouse on the deployed URL; deploy to Vercel (needs Vercel token + Supabase project + Resend key from the candidate); record the demo video; first real Day-2 edits (likely: a real finding from the calls changing the routing defaults).

## Day 2 — 2026-12-16
**Hours worked:** Not recorded; candidate to fill from actual records.
**Shipped today:** Fixed the share-card logo rendering (`5dc20ca`).
**Learned:** The OG renderer handles an inline SVG mark more reliably than a dynamically loaded glyph.
**Stuck on:** Production setup and independent customer feedback.
**Tomorrow:** Continue deployment and safety work.

## Day 3 — 2026-12-17
**Hours worked:** Not recorded; candidate to fill from actual records.
**Shipped today:** Added shared budget reservations and production rate limiting, transactional-email tests, and live-integration documentation (`5b1b8be`, `7bdcd32`, `9405053`).
**Learned:** Serverless instances need shared atomic guards; process-local counters are not sufficient.
**Stuck on:** Real database concurrency, trusted IP behavior, independent email delivery, and interviews.
**Tomorrow:** Check production behavior and pricing assumptions.

## Day 4 — 2026-12-18
**Hours worked:** Not recorded; candidate to fill from actual records.
**Shipped today:** Recorded a mobile Lighthouse run; improved email failure feedback; implemented Brevo; corrected long-context, caching and routed-batch calculations; reviewed catalog context limits (`5f3cc42`, `eeb0405`, `d636f5d`, `f661388`, `0b651d0`, `d0a4b29`).
**Learned:** A mail provider accepting a message is not the same as delivery; provider cache writes and context tiers affect savings estimates.
**Stuck on:** Independent-recipient test, concurrency tests, remaining pricing assumptions, three customer conversations and a final published video.
**Tomorrow:** Continue real work, verify results and record the next genuine working day.

## Day 5 — 2026-12-19
**Hours worked:** Not recorded; candidate to verify whether this was a day off.
**Shipped today:** No commit evidence found for this date; other work has not been independently verified.
**Learned:** Not recorded.
**Stuck on:** Real interview notes, documented hours, and final submission evidence remained incomplete.
**Tomorrow:** Continue verified project work and update this entry honestly.

## Day 6 — 2026-12-20
**Hours worked:** Not recorded; candidate to fill from actual records.
**Shipped today:** Fixed mobile savings-summary overlap (`eb0baed`), required explicit workload review before calculation (`0532485`), and created a narrated demo for public hosting.
**Learned:** Three large currency amounts did not fit side by side on narrow screens.
**Stuck on:** Genuine interviews, provider-side billing safeguards and a final review before submission.
**Tomorrow:** Confirm personal hours, review and upload the demo, and complete outstanding checks.

---

## Assumptions made (brief: "make a reasonable assumption, write it in BUILD_LOG.md, and move on")

1. **Meterline discount = flat 20% off list, applied LAST** on the post-lever residual (the brief says "assume a flat 20% off list price and say so").
2. **Routing split is per task type** (chat 30%, classification 60%, summarisation 40%, code 20%, RAG 30%, agentic 10%) — the report states the share and the reason per line.
3. **Cache writes for explicit-caching providers: 1 write per 10 requests** (5-minute TTL, steady traffic). Anthropic and OpenAI write rates are modeled at 1.25× for the listed retention; reads vary by model. Other cache/retention charges may be omitted.
4. **DeepSeek list prices used are the PEAK rates** (conservative); its off-peak 50% is modelled in the batch/off-peak lever because DeepSeek has no async batch API.
5. **Together's batch 50% applies only to listed models**; none of our three is listed → `batchFactor: 1`.
6. **LMArena snapshot 2026-11-22** is the tier backbone; where a model has no arena row, provider documentation decides, and the judgment call is named in MODEL_TIERS.md.
7. **Google Gemini 3.8 Flash** is at promotional pricing through 2026-12-31 ($0.75/$3.75; list $1.50/$7.50 from 2027-01-01) — flagged in the model notes.
8. **The LLM for intake is configurable** via an OpenAI-compatible endpoint; production was tested with NaraRouter `glm-5.3-flash-free`. Intake is deliberately not frontier.
9. **Storage defaults to in-memory** when no env is set (preview/demo), Supabase when configured; public report payload excludes all lead PII by table design.
10. **The name "Downshift"** — the tool: a gear change down to a cheaper model; "by Meterline" stays in the header as the parent brand.
