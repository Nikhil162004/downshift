# UNIT_ECONOMICS.md

All numbers are planning assumptions for a fictional company; the point is that every step shows its work.

## What a converted customer is worth to Meterline

Meterline sells committed-use LLM capacity at a discount and runs the routing gateway. The lead Downshift exists to generate is a team whose report shows > $1,000/month savings — i.e. roughly $25k–$150k/year of LLM spend before optimisation.

| Assumption | Value | Why |
|---|---|---|
| Qualified lead's monthly LLM spend | **$3,000** | midpoint of the > $1k-savings band after 50–70% optimisation |
| Share routed through Meterline committed capacity | **60%** | customer keeps some direct-billing flexibility; Meterline's gateway handles the rest |
| Meterline revenue per $1 of capacity sold | **12%** | sells at 20% below list; conservatively assumes ~8 pts of cost/margin given committed-capacity utilisation risk + gateway compute |
| Gross margin on that revenue | **70%** | infrastructure + payment costs |
| Churn | **2.5%/month** | committed contracts, sticky once routed |
| Lifetime (avg) | **~33 months** (1/0.03 conservative blended with renewals) | |

**Annual gross profit per converted customer** = $3,000 × 12 × 60% × 12% × 70% ≈ **$1,814/yr** → ≈ **$5,000 gross profit over a ~33-month life**. A conservative planning number for "one converted customer" is **$4,000–$5,000**.

## CAC per channel in the GTM plan

| Channel | Cost assumption | Cost per 1,000 visits | Visits→email | Email→call | Call→customer | **CAC** |
|---|---|---|---|---|---|---|
| Show HN + Reddit + HN comments | ~6 hrs of founder time (say $50/hr opportunity cost) = $300 | $300 | 15% | 15% | 20% | **≈ $670** |
| Newsletters (TLDR AI, Ben's Bites — free blurb) | ~$100 editing time | ~$0 | 15% | 15% | 20% | **≈ $220** |
| X thread + DMs | 4 hrs founder time = $200 | $200 | 15% | 15% | 20% | **≈ $450** |
| Discord clinics + teardown posts | 6 hrs founder time = $300 | $50 | 15% | 15% | 20% | **≈ $660** |
| Gateway-invoice loop (existing customers) | $0 — templated into existing billing | **$0** | n/a (already paying) | 8%→ expand | n/a | **≈ $0 incremental** |

Blended month-1 CAC estimate: **$300–$700 per converted customer** — vs $4,000–$5,000 lifetime gross profit. That's a 6–15× margin, which is the honest reason this lead-gen tool is worth building.

## Conversion rates needed to be profitable

Funnel: **report → email saved → call booked → paying customer.**

| Step | Necessary rate | Year-1 sketch |
|---|---|---|
| Visit → report generated | **20%** | 10,000 visits → 2,000 reports |
| Report → email saved | **15%** | 300 emails |
| Email → call booked (high-savings only, ~20% of emails) | 300 emails → 60 high-savings → **20% of those** → 12 calls | 12 calls |
| Call → paying | **20%** | 2.4 customers year-1 from this loop alone |

Break-even on the tool's build cost (est. 6 days of work ≈ $2,400) needs **1 customer** at lifetime GP of $4,000+. Break-even on ongoing hosting (~$40/mo Vercel + Supabase + Resend + ~$150/mo LLM cap worst case ≈ $200/mo) needs **~1.3 customers/year equating to $200/mo GP** → about **0.1 customers/month**. In other words: profitability needs conversion no worse than **~1 in 1,500 visits → customer** (0.07%), a bar the funnel above clears by ~3×.

Even the zero-conversion floor is fine: with the $5/day LLM cap the total marginal cost is ≤ $150/mo + $40 infra, so the tool can run for a year on < $2,500 — one converted customer pays for it through 2028.

## What would have to be true for $1M ARR in 18 months

$1M ARR at $1,814/yr GP per customer isn't ARR (that's gross profit); do the revenue math properly:

- Revenue per committed customer ≈ $3,000 × 12 × 60% × 12% × 12 = **$2,592/yr** → call it **$2.6k ARR per customer**.
- **$1M ARR ⇒ ~385 active committed customers** by month 18.

Backwards through the funnel (steady state at month 18, meaning month-18 run-rate not cumulative):

| Step | Rate | Need per month (steady state) |
|---|---|---|
| New customers/month to reach 385 by m18 with 2.5% churn | ~32 net adds/mo in the final quarter | **32** |
| Calls → customer | 20% | 160 calls/mo |
| High-savings emails → call | 20% | 800 high-savings emails/mo |
| Emails → high-savings share (20%) | — | 4,000 emails/mo |
| Reports → email | 15% | 26,700 reports/mo |
| Visits → report | 20% | **~133,000 visits/month (≈4,400/day)** |

So $1M ARR requires roughly **4–5k visits/day sustained** plus a sales motion that closes 20% of calls — which is 1–2 SDR/AE hours a day by month 12+. Three things must be true:

1. **The gateway-invoice loop works** — a meaningful share (≥ 40%) of new customers come from existing Meterline invoices and referrals, because paid acquisition at $300–$700 CAC against $2.6k ARR/customer (12–24 month payback) doesn't scale on its own.
2. **Savings-per-report stays real**: if providers keep cutting prices (they did all 2026), reports must keep finding ≥ $1k/mo of savings on mid-size stacks, or the high-savings segment shrinks and conversion with it.
3. **The tool gets a second act** — recurring price-drop alerts ("tell me when prices drop for my stack") keep the email list warm, so a report isn't a one-time spike but an always-on reason to talk to Meterline. Without that, 18-month growth is a series of launch spikes, not a compounding loop — and no one gets to $1M ARR on spikes.
