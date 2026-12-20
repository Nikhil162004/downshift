# RETRO.md

> Draft for candidate review. First-person claims and self-ratings below have not been independently verified and must be corrected to reflect the candidate’s actual experience before submission.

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

## 4. AI coding tools — candidate review required

The project was built with assistance from the Arena agent, including code, tests, documentation, deployment and research. The exact division of work and candidate review must be described by the candidate; earlier text claiming the candidate personally wrote the engine or checked every price was not verified and has been removed.

A documented example of an assistant error is the clean-checkout typecheck failure involving `LayoutProps`. The assistant inspected the failing GitHub Actions run and changed the layout's children type; the clean local checks and subsequent GitHub Actions run passed. The assistant also corrected a mobile savings-card overlap after the user reported it with a screenshot. These examples describe recorded project activity, not a claim that the candidate personally detected or fixed those errors.

**Before submission:** the candidate should add an accurate account of their own contribution, what they reviewed or did not rely on AI for, and an instance they personally caught an AI mistake, if any. Other first-person accounts in this file are draft descriptions of project history and also require the candidate's verification. Do not submit invented personal experiences.

## 5. Self-rating (1–10, one sentence each)

- **Discipline: 7** — all 6 stages landed with a 47-test green suite and CI at every commit, but the calendar compression into one working session (this build ran in a single day) means the “spread across the week” git-history rule needs the candidate's real multi-day commits, not these.
- **Code quality: 8** — typed engine with an invariant-tested waterfall, strict TS, zod at both boundaries, no `any` on the main path; the form component is long and could be split further.
- **Design sense: 8** — the report page is screenshot-worthy (serif display + dark savings card + a real chart), everything is keyboard-navigable with visible focus and reduced-motion support; a real designer would still find density issues on mobile.
- **Problem-solving: 8** — the no-double-count waterfall order, the spend-cap fail-closed design, and the per-bundle store bug all took real reasoning; a few rough edges remain (in-memory rate limiter under serverless).
- **Product thinking: 8** — the honest-zero “efficient” band, the inferred-field review step, and PII kept structurally out of public reports are the parts I'd defend in an interview; GTM and unit economics are coherent but the customer conversations are still a template, which cost this a point.
