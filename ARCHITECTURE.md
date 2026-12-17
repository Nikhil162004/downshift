# ARCHITECTURE.md

## System diagram

```mermaid
flowchart TB
    subgraph Browser["Browser (no secrets, no API keys)"]
        LP["/ landing"] --> AN["/analyze — plain-English box + structured line editor"]
        AN -->|"localStorage draft (persists across reload)"| AN
        AN -->|"POST /api/intake"| IN
        AN -->|"POST /api/reports"| RP
        RV["/r/[id] — report page"] -->|"POST /api/leads"| LD
        RV --> OG["/r/[id]/opengraph-image (dynamic PNG)"]
    end

    subgraph Server["Next.js server (App Router, Node runtime)"]
        IN["/api/intake"] --> RL["rate limiter (10/hr/IP)"]
        RL --> BUD["spend-cap ledger ($5/day, fail-closed)"]
        BUD --> LLM["LLM client → gpt-6-luna (JSON mode, 20s timeout, max 1400 out tokens)"]
        LLM --> VAL["extract JSON → normalize → zod schema validation"]
        VAL -->|"ok"| AN
        VAL -->|"fail: timeout / non-JSON / schema / cap / 429"| FB["fallback: manual form stays usable"]
        RP["/api/reports"] --> WSCHEMA["workloadSchema (zod)"]
        WSCHEMA --> ENG["lib/engine.ts — deterministic cost waterfall"]
        WSCHEMA --> STORE[("report store: Supabase → file → memory")]
        LD["/api/leads"] --> LSCHEMA["lead schema (zod) + rate limit 5/hr/IP"] --> STORE
        LD --> EMAIL["Resend transactional email (best-effort)"]
        RV --> ENG
        RV --> STORE
    end

    subgraph Data["Postgres / Supabase (or JSON files / memory in dev)"]
        T1["reports (id, lines, source, created_at) — public-safe, NO PII"]
        T2["leads (email, company, role, spend_band, report_id) — never read by the public page"]
    end

    ENG -->|"reports page reads ONLY lines"| T1
    STORE --- T1
    STORE --- T2
```

## Data flow: plain English → final report

1. **Input.** User types a description on `/analyze` (max 2,000 chars) or fills the form directly. A draft (`lines`, `description`, `inferred`) is written to `localStorage` on every change and rehydrated on load, so a reload never loses work.
2. **LLM extraction (the only AI step).** `POST /api/intake` → rate limit (10/hr/IP) → spend-cap pre-check → call an OpenAI-compatible `chat/completions` endpoint (`response_format: json_object`, `temperature: 0`, `max_completion_tokens: 1400`, 20 s AbortController timeout) → record actual token cost from the response `usage` → `extractJsonObject` (tolerates fences/prose) → `normalizeIntake` (coerces `"40,000"`, `70`→`0.7`) → zod `intakeResponseSchema`.
3. **Human review.** The extracted lines populate the editor; fields the model flagged in `inferredFields` carry an amber "inferred" tag that disappears the moment the user edits that field. *No cost is computed from unreviewed AI values* — only the preview panel on the same page reacts, live, to what the user is looking at.
4. **Validate + persist.** "See my full report" → `POST /api/reports` → `workloadSchema.safeParse` (zod, 1–12 lines, integer bounds, shares 0–1) → `analyzeWorkload()` runs server-side once (can't store a report the engine can't compute) → `newReportId()` (10 chars, ambiguity-free alphabet) → store `{id, lines, source}` only. **No email or company is accepted on this endpoint.**
5. **Report render.** `/r/[id]` is a server component: fetch lines → `analyzeWorkload(lines)` → render. Same math everywhere: the live preview, the report page, the OG image and the lead email all call the same pure functions.
6. **Share loop.** `generateMetadata` reads the stored lines and builds per-report OG/Twitter tags pointing at `/r/[id]/opengraph-image`, a Satori-rendered 1200×630 PNG showing the savings figure (and never PII — the stored report has none).
7. **Lead capture (after results, never before).** `POST /api/leads` → zod → rate limit (5/hr/IP) → save lead to `leads` (separate table) → best-effort Resend email with the report link. The response returns `{reportId, url, emailSent}` so the user isn't blocked by email failures.

## Why this stack

- **Next.js 16 (App Router) + TypeScript strict.** One deployment target does everything the brief needs: server components for the report page (fast first paint, SEO + OG tags), route handlers for the three APIs (where the LLM key lives), and dynamic metadata + `ImageResponse` for OG images. TypeScript because the engine is numeric logic over a fixed model catalog — `ModelId` as a union type means a typo in a model id is a compile error, not a wrong price.
- **No component library, Tailwind v4 only.** The report page is the shareable artifact; a custom design (serif display + warm paper + dark "savings card") is the point. shadcn/MUI would have made it look like every other dashboard.
- **zod in exactly two places** (workload schema, LLM output schema) — validation at the boundaries, no validation theatre in the middle. The engine trusts its inputs.
- **No state library.** Form state is `useState` + a `localStorage` effect. A global store would add ceremony for a two-page flow.
- **vitest, node environment.** The graded logic is pure functions — no DOM needed; suites run in ~1s.

## The cost engine in one paragraph (full reasoning in `lib/engine.ts`)

A line's cost is `requests × (inputTokens × inputPrice + outputTokens × outputPrice) / 1M`. Five levers are then applied **as a waterfall** — each prices only the residual the previous one left, so no dollar is saved twice:

1. **Downgrade** — swap the whole line to the cheapest model that clears the user's quality bar for that task (`lib/tiers.ts`); if none is cheaper, nothing is applied.
2. **Routing** — a per-task share of "easy" requests (chat 30%, classification 60%…) moves to the cheapest *relaxed-bar* small model; the rest stays on the post-downgrade model.
3. **Prompt caching** — repeated-prefix input tokens billed at the *effective* model's cache-read rate (write premium at 1.25× for explicit-caching providers, 1 write per 10 requests). Runs on the replaced model only if the downgrade didn't apply.
4. **Batch / off-peak** — the batchable share of the residual at the model's `batchFactor` (0.5 where a discount exists, 1.0 where it doesn't — e.g. Together's unlisted models).
5. **Committed capacity** — Meterline's flat 20% off what remains, last.

The invariant `Σ lever savings === current − optimised` is asserted in the tests, as is "caching is priced on the effective model, not the replaced one."

## How LLM cost and latency are bounded

**Production caveat:** The following are prototype controls, not a guaranteed hard cap. The file ledger has a check/write race and does not share state between serverless instances. The IP limiter is process-local. A shared atomic per-visitor budget and rate limiter must be implemented and concurrency-tested before using a live LLM key in production.

| Bound | Mechanism |
|---|---|
| Daily $ cap | `lib/server/llm-budget.ts` — worst-case cost pre-checked before the call; actual usage recorded after; default $5/day (`LLM_DAILY_CAP_USD`); refuses with a friendly message when hit; **fails closed** if the ledger can't be persisted |
| Per-IP abuse | Fixed-window limiter (`lib/server/rate-limit.ts`): intake 10/hr, leads 5/hr, report creation 30/hr; `retry-after` header returned |
| Input size | 2,000-char cap server-side (rejected with 400 before any LLM call) |
| Output size | `max_completion_tokens: 1400` |
| Latency | 20 s AbortController timeout; UI shows a spinner and falls back on timeout |
| Model choice | `gpt-6-luna` ($0.10/$0.50 per 1M) — ≈$0.0003/call; ~16,000 calls could fit under the cap |
| Blast radius | Any LLM failure keeps the manual form fully functional; the calculator is 100% deterministic and never depends on the LLM |

## What I'd change to handle 10,000 reports a day

10k/day ≈ 7 requests a minute at peak 3× — the compute is trivial (the engine is microseconds). The real work is state and abuse:

1. **Store → Postgres (Neon/Supabase) pointed at `supabase/schema.sql`; lead/report writes through a connection pool.** The file/memory drivers become dev-only.
2. **Rate limiting → Upstash Redis (sliding window) keyed on IP + a device cookie**, because in-memory limiters don't share state across serverless instances. Same interface, one file to swap.
3. **Spend ledger → Redis `INCRBYFLOAT` with a hard `EXPIRE` at UTC midnight**, atomic check-and-reserve before the call (the file ledger races under concurrency). Raise the cap only after LLM spend is a monitored metric.
4. **Cache the extraction**: hash the normalized description → look up previous LLM response in Redis (5% of HN traffic pastes the same example). Cuts calls and makes repeat inputs instant.
5. **Report rendering**: `/r/[id]` becomes `revalidate`-cached (or CDN-cached via `Cache-Control: s-maxage`) keyed by id — reports are immutable; OG images cached at the edge the same way. One compute per report, ever.
6. **Postgres indexes** on `leads(report_id)` (already in schema); partition leads by month when they pass ~1M rows; move emails to Resend's batch API if volume grows.
7. **Observability**: structured logs per API call (no PII in logs), spend per day, intake success/fallback ratio, p95 latency of the LLM call. Alert on spend > 80% of cap.
8. **Static assets + landing page** are already static; add `prefetch` on the analyze CTA and keep the JS bundle for `/analyze` under ~100 KB (it's one client component today).

What does **not** change: the engine. It's pure functions over a bundled catalog — horizontally scalable by construction and tested in CI.
