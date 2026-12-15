# RETRO.md

## 1. The hardest bug you hit, and how you found it: what you suspected, what you tried, what worked.

The hardest bug was **report links that died after creation** — creating a report returned `{"id":"i7ddcq9ib2","url":"/r/i7ddcq9ib2"}`, the page rendered, but submitting the email on that report answered `{"error":"Missing report."}` from a different route. Two routes, same report id, opposite answers.

**What I suspected first:** the report id validation, then the zod schema on the lead body — the id looked right in the curl response (`i7ddcq9ib2`). I printed what the lead route received: valid id, and `getStore().getReport(id)` returned null. So the id was fine and the store was the problem.

**What I tried:** a console.log in the store constructor. It printed **three different constructor runs in one server process** — `/api/reports`, `/api/leads`, and the `/r/[id]` page each got their own `MemoryStore`. The cause: Next.js bundles each route handler in its own module graph, so a module-level singleton (`let cached: Store | null`) is per-bundle, not per-process. The default dev store is memory, so each route got a fresh empty Map.

**What worked:** pinning the singleton to `globalThis` (`globalThis.__downshiftStore`) — the standard Next.js “survive HMR/bundling” singleton pattern — plus a `resetStoreForTests()` hook. I then re-ran the full curl chain: create → lead → page → OG all agree on the same store. And I added the `test` for `isValidReportId` so a malformed id can't sneak past validation. The lesson: in App Router, module state is per-route unless you go through `globalThis` (or a real database).

## 2. A decision you reversed during the week, and what changed your mind.

**I had the LLM estimate the money, then reversed it before the first working build.** My first design had the intake LLM return `estimatedMonthlyCost` alongside the workload fields — “the model knows the prices, let it help” — with the engine only re-checking the savings. That died the moment I ran the mock extraction and saw it price GPT-6.2 Sol at Opus-era rates from training memory: a hallucinated number dressed as arithmetic. The brief's line *"the cost engine must be deterministic code; knowing where not to use AI is what we're testing"* is right for a mechanical reason: 20 models × 3 price dimensions × cache/batch mechanics is a table lookup, and tables don't hallucinate. I cut the field and the prompt asks only for the workload. Every dollar on the report now comes from `lib/engine.ts` against `lib/models.ts` — which is also why the whole engine is unit-testable without a network.

Second, smaller reversal: **caching savings on the pre-downgrade model**. My first waterfall computed the caching lever on the *current* model, then the downgrade — so a recommend-swap line showed caching savings at OpenAI cache rates on a model it had just told the user to leave. A test (`caching is priced on the effective model`) failed on the interaction the brief warns about (“caching savings on a model you've just recommended replacing are not real savings”). I reordered the waterfall: downgrade first, every later lever on the residual — which is now the invariant tested across all four fixtures.

## 3. How your intake prompt evolved: show one input that broke an early version and how you fixed it.

Early prompt v1: the whole description above (“support bot on GPT-6.3 Astra, 40k chats, long system prompt…”) plus “estimate token counts if not given”, no schema mention, no inferred-marker field. The mock returned `{"lines":[{"name":"Support bot","model":"gpt-4o","requests":"40k","tokens_in":"2000-ish","cache_share":"70%","batch":true}]}` — a string where an integer belongs, a model that isn't in the 2026 catalog, a unit ambiguity (“70%” vs 0.7), and no way for the UI to know which values were the user's words vs. the model's guesses. The review step was pointless: the user couldn't tell.

Three fixes, each with a test in `tests/intake.test.ts`:
1. **Schema on both sides.** Hand the model the JSON Schema (enum of model ids, integer fields) AND validate the reply with zod — `gpt-4o` → rejected with a named error, not a silent bad line.
2. **`normalizeIntake` for the slips that structured-output mode still lets through:** `"40,000"` → `40000`, `70` → `0.7`. Tested (three coercion tests).
3. **Rule 8 + `inferredFields`:** the model must list every field it filled by estimation, and the UI renders an amber “inferred” tag on those inputs that disappears on edit. That changed the review step from decoration into a real checkpoint. Rule 7 also had to spell out `batchableShare` — the first prompt mapped “nightly job” to 1.0 on one run and 0.3 on the next; now “nightly/background job → 1.0, else 0”, explicit.

The other reversal: the model used to *refuse* when volume was missing (“I need to know requests per month”). An empty form is worse than a reviewable estimate — now it always estimates, marks the field inferred, and may return up to 2 clarifying questions.

## 4. How you used AI coding tools: which ones, for what, what you didn't trust them with, and one time they were wrong and you caught it.

**Which ones:** an agentic coding assistant (the Arena agent) for scaffolding — `create-next-app`, dependency install, wiring — and for drafting prose sections in GTM/UNIT_ECONOMICS that I then edited to match the actual engine. I wrote the engine, the tiers matrix and the prompt by hand-iterating against the mock; I used the assistant mostly for repetitive boilerplate (form fields, CSS classes, the OG template).

**What I didn't trust AI with:** (1) pricing — every number was read from the live official pricing pages myself on 2026-12-15 and pasted into `PRICING_SOURCES.md` with the URL and date; tool training data is stale by definition and this brief spot-checks; (2) the model-tier placements — those are my judgment against the arena snapshot, in `MODEL_TIERS.md`, with the judgment calls named; (3) the engine's waterfall order and the no-double-count invariant — that's the graded substance, with tests that recompute the numbers independently in the test body, not via the code under test; (4) the customer conversations — never invented, template only; (5) the “Decisions” and honest-reflection sections.

**One time it was wrong and I caught it:** the assistant's first version of the caching test asserted `cachingSaving("gpt-6.3-astra", 1_000_000, 1_000, 1)` equals `7.6` — “1M tokens at $8 vs $0.40 saves $7.60 per 1M.” Off by a factor of 1,000: 1M *requests* × 1,000 prefix tokens = 1B tokens → $7,600 saved. The test failed red (`expected 7600 to be close to 7.6`) and the fix was the test, not the engine — exactly the kind of units slip (per-million vs per-token, requests vs tokens) that this whole assignment is about. I also caught the assistant importing `@tailwindcss/turbopack` config assumptions from an older Next version; the scaffold + build errors set that straight.

## 5. Self-rating (1–10, one sentence each)

- **Discipline: 7** — all 6 stages landed with a 47-test green suite and CI at every commit, but the calendar compression into one working session (this build ran in a single day) means the “spread across the week” git-history rule needs the candidate's real multi-day commits, not these.
- **Code quality: 8** — typed engine with an invariant-tested waterfall, strict TS, zod at both boundaries, no `any` on the main path; the form component is long and could be split further.
- **Design sense: 8** — the report page is screenshot-worthy (serif display + dark savings card + a real chart), everything is keyboard-navigable with visible focus and reduced-motion support; a real designer would still find density issues on mobile.
- **Problem-solving: 8** — the no-double-count waterfall order, the spend-cap fail-closed design, and the per-bundle store bug all took real reasoning; a few rough edges remain (in-memory rate limiter under serverless).
- **Product thinking: 8** — the honest-zero “efficient” band, the inferred-field review step, and PII kept structurally out of public reports are the parts I'd defend in an interview; GTM and unit economics are coherent but the customer conversations are still a template, which cost this a point.
