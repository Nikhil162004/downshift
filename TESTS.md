# TESTS.md

**52 automated tests across 4 files.** Run them all with:

```bash
npm install
npm run test        # vitest run
```

(or `npm run test:watch` while developing). Node 20+. No network, no database, no API keys needed — the suites use pure functions and mocked network responses.

Requirements from the brief: ≥ 8 tests, ≥ 5 on the cost engine (including one proving levers aren't double-counted), ≥ 2 on validating LLM output. We have **19 engine tests** (7 specifically on the waterfall) and **14 validation tests**.

## `tests/engine.test.ts` — 19 tests · the cost engine

Fixture lines live in `tests/fixtures.ts` (`SUPPORT_BOT`, `TICKET_TAGGER`, `ANALYST_LINE`, `EFFICIENT_LINE` — the first two are the brief's own example workload).

| # | Test | What it covers |
|---|---|---|
| 1 | `listCost` prices input + output at published rates | Baseline arithmetic (GPT-6.3 Astra, 100k req × 1k in / 500 out = $2,800) |
| 2 | `listCost` uses model-specific prices | Anthropic Fable 5.2 $8/$40 |
| 3 | automatic caching bills prefix at `cachedInputPerM` | OpenAI cache read = 5% of input → $7,600 saved per 1M × 1k prefix tokens |
| 4 | explicit caching charges write premium (1.25×) with 1 write / 10 requests | Anthropic cache-write math, recomputed independently in the test |
| 5 | no published cache rate → 0 saving | Mistral Small 4 (`cacheMechanic: "none"`) |
| 6 | zero prefix share → 0 saving | Guard |
| 7 | batch 50% on batchable requests | OpenAI batch factor |
| 8 | no batch discount on Together's unlisted models → 0 | `batchFactor: 1` honored |
| 9 | must-frontier only offers frontier-tier models | Quality bar filter |
| 10 | cheapest accepts small models and sorts ascending by cost | Options ranking |
| 11 | classification promotes small → mid | Task-relaxation rule (`tierFor`) |
| 12 | **No double counting: Σ lever savings === current − optimised, and each step equals previous residual − this residual** | **The brief's required no-double-count proof**, across 4 fixture lines |
| 13 | **Caching is priced on the effective (post-downgrade) model, not the replaced one** | The specific interaction the brief calls out ("caching savings on a model you've just recommended replacing are not real savings") |
| 14 | Routing only fires when a cheaper relaxed-bar model exists; chat share = 30% | Routing lever + stated default |
| 15 | Committed capacity is exactly 20% off the pre-committed residual | Meterline discount, applied last |
| 16 | Already-optimal line → zero downgrade, `alreadyOptimal: true` | Honest-zero path |
| 17 | Current model below stated quality bar is flagged, no unsafe "downgrade" | `belowQualityBar` guard |
| 18 | Report aggregation: totals, lever totals sum to monthly savings, annual = 12 × monthly, band = high for > $1,000/mo | `analyzeWorkload` |
| 19 | Efficient line (< $50/mo) → band `efficient`, honest "lean" copy, no invented savings | Brief: "say so honestly. Don't invent savings." |

## `tests/intake.test.ts` — 14 tests · validating LLM output

| # | Test | What it covers |
|---|---|---|
| 1 | parses clean JSON | `extractJsonObject` happy path |
| 2 | strips ```json fences | Models fence JSON even when told not to |
| 3 | pulls JSON out of surrounding prose | "Sure! {…} — let me know…" |
| 4 | non-JSON text → null (empty, prose, broken braces) | No-throw contract |
| 5 | accepts a valid full response | `parseIntakeResponse` happy path |
| 6 | **rejects a model id not in the catalog** (`gpt-4o-mini`) | Structured-output enum enforced in code |
| 7 | rejects a task type outside the enum (`translation`) | Same |
| 8 | rejects an empty `lines` array | Nothing to analyze |
| 9 | rejects a response missing a required field | `requestsPerMonth` omitted |
| 10 | rejects negative and non-integer request counts | Integer bounds |
| 11 | non-JSON model output → structured error, no throw | Fallback path the UI depends on |
| 12 | coerces `"40,000"` → `40000` | `normalizeIntake` |
| 13 | converts share `70` → `0.7` | Percentage slip |
| 14 | leaves valid `0.7` untouched | No double conversion |

## `tests/schema-and-models.test.ts` — 14 tests · catalog + data integrity

- 6 providers covered; every provider returns models; all prices positive; batch factor ∈ (0, 1]; **every cache-read price is strictly below list input** (a cache "discount" can never be a premium — mirrors the real-world rule that a mispriced cache rate would be caught in CI).
- Every model has an `https://` source URL and a `YYYY-MM-DD` check date.
- `MODEL_TIERS` covers every model in the catalog, each with a source URL; `tierFor` returns a valid tier for every model × task combination (20 × 6 = 120 combos).
- `qualifies` spot checks: must-frontier rejects a small model for chat; cheapest accepts every tier.
- `workloadSchema`: accepts a default line; rejects unknown model id, shares > 1, and zero lines.
- **Pricing freshness:** every model's `priceCheckedAt` equals `PRICING_CHECKED_AT` — docs and engine can't silently drift.

## `tests/server-guards.test.ts` — 5 tests

Covers the $5 maximum, missing store, failed or successful budget RPC, invalid reservation, and shared rate-limiter outage using mocked responses. These do not test Postgres concurrency.

## `tests/email.test.ts` — 4 tests

Checks that missing credentials use the no-send fallback, mocked Resend success and failure are reported correctly, and the HTML savings line is escaped. These are mocked tests, not proof of delivery.

## Not covered by automated tests (honest list)

- **UI flows / React components** — verified manually with Playwright screenshots in `docs/screenshots/` and the flows in `BUILD_LOG.md`. Adding @testing-library/react + a couple of form tests (inferred-tag removal on edit, localStorage rehydration) is the first thing I'd add with more time.
- **API route handlers** — exercised by curl in `BUILD_LOG.md` (create → lead → render → OG, 400s, 404, 429, budget cap, garbage-LLM fallback); a supertest-style suite against the route handlers with the LLM client mocked would make those permanent.
- **Supabase/Resend integration** — a sample report was saved in Supabase and the user reported receiving a test email at the Resend account address. Brevo accepted a production test to the user’s other Gmail inbox, and the user confirmed receipt. Independent-recipient delivery and provider billing remain unverified. A limited real-database concurrency spot check is recorded below.

## CI

`.github/workflows/ci.yml` runs on every push to `main` (and PRs): `npm ci` → `npm run lint` → `npm run typecheck` → `npm run test` → `npm run build`. All four pass locally before the last commit (see Day 1 entry in `BUILD_LOG.md`).

## Additional pricing regression tests

`tests/engine.test.ts` tests OpenAI and Haiku long-context boundaries and verifies batch is calculated separately for routed model segments after caching.

## Live shared-guard concurrency spot check

Six parallel database management API calls used one unique synthetic rate-limit subject and a limit of 3. Three were allowed and three denied; the synthetic rate-limit row was removed afterward. This tests one concurrent burst against the production database function, not distributed client-IP trust or all app instances.

Six parallel database calls each attempted a $0.001 budget reservation with a temporary test cap of $1.4816 after observing the live reserved total at $1.4786. Three were allowed and three denied; the resulting live reservation was $1.4816. No LLM calls were made, so the test consumed $0.003 of the UTC day's *reservation capacity*, not provider charges; reservations intentionally are not refunded. This is one contention test, not proof of provider billing limits or behavior during an outage.

## Spoofed-header spot check

Two production report submissions with distinct forged forwarding and real-IP headers returned validation errors as expected. Neither forged IP produced a corresponding hashed rate-limit subject in the production database. This supports, but does not prove in all deployment configurations, Vercel’s documented header-overwrite behavior: https://vercel.com/docs/headers/request-headers.

A clean checkout CI failure was traced to using Next-generated `LayoutProps` before Next generated types. The layout now uses an explicit React children type; lint, typecheck, 62 tests and a build passed locally after removing `.next`. Remote GitHub Actions still needs verification after the fix.

## Review gate and outage checks

- `tests/server-guards.test.ts`: simulates a reservation database outage and confirms that no LLM-provider request follows. This is a mocked outage test, not a production database shutdown or billing guarantee.
- Browser spot-check against a local production build: a mocked successful AI extraction showed no cost estimate and disabled report creation until the user confirmed review; after confirmation the estimate appeared. Reload required confirmation again. Manual form confirmation was also visible. This is a spot check, not a complete browser test suite.
