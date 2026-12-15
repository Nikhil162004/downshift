# BUILD_LOG.md

> **Honesty note, read first.** Day 1 below is a real record of the build session on 2026-12-15 (the commits listed exist in `git log`). Days 2–6 have **not been worked yet** — they are the exact-format template, with `Hours worked: 0` and an honest reason, to be replaced on each actual working day. The brief compares this file with git history; fabricated multi-day entries against a one-day log are exactly what it says it can spot. Keep the format, fill each day as it happens, and commit on at least 5 distinct calendar days.

## Day 1 — 2026-12-15
**Hours worked:** 5
**Shipped today:** The whole MVP skeleton end-to-end. `lib/models.ts` (20 models, 6 providers, Dec-2026 list prices read from official pages) + `lib/tiers.ts` (tier matrix per task, LMArena 2026-11-22 backbone) + `lib/engine.ts` (5-lever waterfall: downgrade → routing → caching → batch → committed; invariant Σ savings = current − optimised) + zod intake schema + prompt + tolerant JSON parser + `/api/intake` (rate limit 10/hr/IP, $5/day ledger, 20s timeout, fallback), `/api/reports`, `/api/leads` (lead + email), `/analyze` form with localStorage draft + inferred badges, `/r/[id]` report page with lever chart + lead form, `/r/[id]/opengraph-image` (Satori PNG), 47 tests green, CI workflow, Supabase schema. Commits: `637b4f0` scaffold → `6033fdb` catalog → `4e41674` engine → `1d26e41` intake → `6b478c5` server → `ba81ab7` api → `021eabd` ui → `bc7decb` tests → `0ff858b` ci → docs.
**Learned:** (1) In Next App Router each route handler gets its own module graph — a module-level in-memory store is *per route*, not per process; fixed by pinning the singleton to `globalThis`. (2) A 1M-requests × 1k-token caching test I wrote expected $7.60 and the engine's $7,600 was right — units slip (per-1M tokens vs per-token) is the easiest way to ship a wrong savings number; recompute independently in the test body. (3) Satori (OG images) fails on any multi-child div without explicit `display:flex`. (4) `create-next-app@16` ships `cacheComponents: true` which forbids `export const runtime = "nodejs"` on routes — removed the exports rather than the flag, kept the Tailwind turbopack loader rule.
**Stuck on:** (for the candidate) CUSTOMER_CONVERSATIONS.md needs 3 real 10–15 minute calls — scheduled, not yet held. Git history needs commits on ≥ 5 distinct days; this session is all one day, so Days 2–6 below must be real working days.
**Tomorrow:** Run the 3 customer calls; measure Lighthouse on the deployed URL; deploy to Vercel (needs Vercel token + Supabase project + Resend key from the candidate); record the demo video; first real Day-2 edits (likely: a real finding from the calls changing the routing defaults).

## Day 2 — YYYY-MM-DD
**Hours worked:** 0
**Shipped today:** Not yet worked — replace this line on the actual day.
**Learned:** —
**Stuck on:** —
**Tomorrow:** —

## Day 3 — YYYY-MM-DD
**Hours worked:** 0
**Shipped today:** Not yet worked — replace this line on the actual day.
**Learned:** —
**Stuck on:** —
**Tomorrow:** —

## Day 4 — YYYY-MM-DD
**Hours worked:** 0
**Shipped today:** Not yet worked — replace this line on the actual day.
**Learned:** —
**Stuck on:** —
**Tomorrow:** —

## Day 5 — YYYY-MM-DD
**Hours worked:** 0
**Shipped today:** Not yet worked — replace this line on the actual day.
**Learned:** —
**Stuck on:** —
**Tomorrow:** —

## Day 6 — YYYY-MM-DD
**Hours worked:** 0
**Shipped today:** Not yet worked — replace this line on the actual day.
**Learned:** —
**Stuck on:** —
**Tomorrow:** —

---

## Assumptions made (brief: "make a reasonable assumption, write it in BUILD_LOG.md, and move on")

1. **Meterline discount = flat 20% off list, applied LAST** on the post-lever residual (the brief says "assume a flat 20% off list price and say so").
2. **Routing split is per task type** (chat 30%, classification 60%, summarisation 40%, code 20%, RAG 30%, agentic 10%) — the report states the share and the reason per line.
3. **Cache writes for explicit-caching providers: 1 write per 10 requests** (5-minute TTL, steady traffic). Anthropic write 1.25×, read 0.1×; OpenAI/Gemini implicit read ≈5–10% of input, no write fee.
4. **DeepSeek list prices used are the PEAK rates** (conservative); its off-peak 50% is modelled in the batch/off-peak lever because DeepSeek has no async batch API.
5. **Together's batch 50% applies only to listed models**; none of our three is listed → `batchFactor: 1`.
6. **LMArena snapshot 2026-11-22** is the tier backbone; where a model has no arena row, provider documentation decides, and the judgment call is named in MODEL_TIERS.md.
7. **Google Gemini 3.8 Flash** is at promotional pricing through 2026-12-31 ($0.75/$3.75; list $1.50/$7.50 from 2027-01-01) — flagged in the model notes.
8. **The LLM for intake is `gpt-6-luna`** via any OpenAI-compatible endpoint; configurable by env. Intake is deliberately not frontier.
9. **Storage defaults to in-memory** when no env is set (preview/demo), Supabase when configured; public report payload excludes all lead PII by table design.
10. **The name "Downshift"** — the tool: a gear change down to a cheaper model; "by Meterline" stays in the header as the parent brand.
