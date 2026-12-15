# METRICS.md

## North Star: **Qualified savings reports per week** — reports showing ≥ $1,000/month in savings that were *viewed to the bottom* and either saved (email) or shared (public link opened by someone else).

Why this and not signups or DAU: Downshift is a lead-gen tool people use a few times a year — the whole point of the brief. The metric that matters to Meterline is not "people using the tool" but "reports that could become pipeline": a report is the product, and only a *qualified, reviewed, saved/shared* report has a buyer behind it. Views-to-the-bottom keeps the definition from being gamed by our own visits; the > $1,000 band matches the Meterline callout threshold, so the North Star moves in the same direction as calls booked. A DAU metric on a 3-times-a-year tool would reward notifications and tricks — exactly the wrong behaviour for a trust asset.

## Three input metrics that drive it

1. **Visit → report generated** (target ≥ 20%). If people read the landing page and don't finish a report, nothing else matters. Instrument: `/analyze` mount → `POST /api/reports` success, per referrer.
2. **Report → share or save** (target ≥ 25% combined; email ≥ 15%, public-link open ≥ 10%). This is the trust-and-value signal: a report worth saving is a report worth acting on. Instrument: `POST /api/leads` success + `/r/[id]` hits from a distinct visitor within 48h.
3. **Intake success rate** (target ≥ 90%; fallback rate ≤ 10%). The AI step is the one place users can lose confidence — a fallback is fine (the manual form works), but a *high* fallback rate means the prompt or the model is failing people at the hardest moment (token counting).

Weekly review = 15 minutes: those three numbers, plus the North Star, plus which referrer drove them.

## What I'd instrument first

1. **Events on the three funnels** (anonymous, no PII): `landing_view`, `analyze_view`, `intake_submit` / `intake_fallback_reason`, `report_created`, `report_viewed_100pct`, `lead_saved`, `share_link_opened`. Six events, one table.
2. **Referrer → conversion** (so GTM effort gets judged by qualified reports, not visits).
3. **LLM spend ledger** (already built: `/api/intake` GET status) + fallback reasons; alert at 80% of the $5/day cap.
4. **Savings distribution** of generated reports — median savings, share of reports above $1k — because if the median report saves 8%, the recommendation engine is too conservative and the promises are hollow; if it's > 90%, it's not believable.

## The number that would make me change direction

**Median reported savings below 20% of current spend, or share of reports with *no actionable change* above 50%.** Then the "most teams overpay" thesis isn't true for the people arriving (probably they're already on cheap/right models, or the quality tiers block the downgrades) — and the tool becomes a toy. The response would be to re-target the GTM at the > $1k-savings segment explicitly (pricing is already where the big overpayers are) or refocus on teams still on legacy frontier models with obvious cache/batch levers.

Second tripwire: **Visit → report under 10% for three straight weeks** — the promise on the landing page isn't landing, and copy/UX deserves the week, not more distribution.

Secondary stop-loss: if **email → high-savings-qualified < 10%** after 500 emails, the email capture is collecting the wrong people (tourists) and should ask for spend band *first* to qualify before the report.
